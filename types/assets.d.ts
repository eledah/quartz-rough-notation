declare module "*.css?raw" {
  const css: string;
  export default css;
}

declare module "*.inline.ts?raw" {
  const script: string;
  export default script;
}

// The plugin and the browser library have the same package name. TS sees the real
// client types via the development alias; esbuild maps the corresponding runtime import.
declare module "rough-notation" {
  export * from "rough-notation-browser";
}
