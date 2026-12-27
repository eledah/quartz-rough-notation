import { build } from "esbuild";
import { copyFile } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";

const library = "rough-notation-browser";

export async function buildBrowserAssets() {
  const outDir = path.resolve("dist/browser");
  const require = createRequire(path.resolve("package.json"));
  const libraryDir = path.dirname(require.resolve(`${library}/package.json`));

  await build({
    entryPoints: ["src/client/index.ts"],
    outfile: path.join(outDir, "client.js"),
    platform: "browser",
    format: "esm",
    target: "es2020",
    bundle: true,
    minify: true,
    legalComments: "eof",
    banner: { js: "/* Bundles Rough Notation (MIT); see LICENSE.rough-notation.txt. */" },
    // The Quartz plugin's own package is named rough-notation, so resolve the
    // browser library via its npm alias rather than a package self-reference.
    alias: { "rough-notation": library },
  });

  await copyFile(path.join(libraryDir, "LICENSE"), path.join(outDir, "LICENSE.rough-notation.txt"));
}
