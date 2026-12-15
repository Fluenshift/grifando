import { defineConfig } from "tsdown";

// The server for the container, the capture hook the Learner's agents run on each prompt
// (docs/adr/0057), which imports nothing but Node's own modules so that it starts fast, and the
// `grifando` command that runs the server as the Learner's user service (docs/adr/0058).
// Workspace packages ship TypeScript sources, so they are bundled.
// Every npm package they import stays external and is a dependency of this package too, so
// that Node finds it beside the bundle: a package that would be bundled fails the build.
export default defineConfig({
  entry: {
    grifando: "src/cli/grifando.ts",
    "grifando-hook": "src/hook/grifando-hook.ts",
    index: "src/index.ts",
  },
  format: "esm",
  platform: "node",
  target: "node26",
  deps: { alwaysBundle: [/^@grifando\//u], onlyBundle: [] },
});
