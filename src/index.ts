import type { QuartzTransformerPlugin } from "@quartz-community/types";
import { fileURLToPath } from "node:url";
import type { Root } from "hast";
import type { VFile } from "vfile";
import bootstrap from "./bootstrap.inline.ts?raw";
import style from "./style.css?raw";
import { transformMargins, type Labels } from "./transformer";

export const RoughNotation: QuartzTransformerPlugin<Partial<Labels>> = (options = {}) => ({
  name: "RoughNotation",
  externalResources() {
    return {
      css: [{ content: style, inline: true }],
      js: [
        {
          script: bootstrap,
          contentType: "inline",
          loadTime: "afterDOMReady",
          moduleType: "module",
          spaPreserve: true,
        },
      ],
      assets: [
        { from: fileURLToPath(new URL("./browser/", import.meta.url)), to: "rough-notation" },
      ],
    };
  },
  htmlPlugins() {
    return [
      () => (tree: Root, file: VFile) => {
        transformMargins(tree, options, (message, node) => file.message(message, node));
      },
    ];
  },
});
