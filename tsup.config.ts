import { build, type Plugin } from "esbuild";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { defineConfig } from "tsup";
import { buildBrowserAssets } from "./src/build/browser-assets";
import { validateManifest } from "./src/build/validate-manifest";

validateManifest();

// The transformer exports CSS and a tiny script as Quartz resources. Compile the
// bootstrap separately so none of its browser code runs in the Node plugin.
const resourceLoader: Plugin = {
  name: "quartz-resources",
  setup(parentBuild) {
    parentBuild.onResolve({ filter: /\.(css|inline\.ts)\?raw$/ }, (args) => ({
      // Keep the virtual path relative and prevent tsup's CSS loader from intercepting it.
      path: path.relative(process.cwd(), path.resolve(args.resolveDir, args.path)),
      namespace: "quartz-resource",
    }));

    parentBuild.onLoad({ filter: /.*/, namespace: "quartz-resource" }, async (args) => {
      const filename = path.resolve(args.path.slice(0, -"?raw".length));
      const source = await readFile(filename, "utf8");
      let contents = source;
      if (filename.endsWith(".inline.ts")) {
        const { outputFiles } = await build({
          stdin: {
            contents: source,
            loader: "ts",
            resolveDir: path.dirname(filename),
            sourcefile: args.path,
          },
          write: false,
          bundle: true,
          minify: true,
          platform: "browser",
          format: "iife",
          target: "es2020",
        });
        const output = outputFiles[0];
        if (!output) throw new Error(`No bootstrap output for ${args.path}`);
        contents = output.text;
      }

      return { contents, loader: "text", watchFiles: [filename] };
    });

    // tsup cleans dist before compiling. Emit the lazy browser bundle alongside
    // the server build, not as a second independently cleaned tsup target.
    parentBuild.onEnd(async (result) => {
      if (result.errors.length === 0) await buildBrowserAssets();
    });
  },
};

/**
 * Singleton externals: packages that MUST be the same instance at runtime
 * across all plugins and the Quartz host. Everything else gets bundled.
 */
const SINGLETON_EXTERNALS = [
  "preact",
  "preact/hooks",
  "preact/jsx-runtime",
  "preact/compat",
  "@jackyzha0/quartz",
  "@jackyzha0/quartz/*",
  "vfile",
  "vfile/*",
  "unified",
];

export default defineConfig({
  entry: {
    index: "src/index.ts",
  },
  format: ["esm"],
  dts: true,
  tsconfig: "tsconfig.build.json",
  sourcemap: true,
  clean: true,
  treeshake: true,
  target: "es2022",
  splitting: false,
  outDir: "dist",
  platform: "node",
  noExternal: [/.*/],
  external: SINGLETON_EXTERNALS,
  banner: {
    js: 'import { createRequire } from "module"; const require = createRequire(import.meta.url);',
  },
  esbuildOptions(options) {
    options.jsx = "automatic";
    options.jsxImportSource = "preact";
    options.external = SINGLETON_EXTERNALS;
  },
  esbuildPlugins: [resourceLoader],
});
