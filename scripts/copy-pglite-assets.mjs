import { copyFile, access } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

// Nitro bundles PGlite into _libs, but PGlite loads these files relative to its
// bundled module at runtime. Keep them alongside it in the deployable output.
const require = createRequire(import.meta.url);
const sourceDir = dirname(require.resolve("@electric-sql/pglite"));
const targetDir = join(process.cwd(), ".output", "server", "_libs");
const bundle = join(targetDir, "electric-sql__pglite.mjs");
const assets = ["pglite.data", "pglite.wasm", "initdb.wasm"];

await access(bundle); // Fail the build if Nitro's output layout has changed.
for (const asset of assets) {
  await copyFile(join(sourceDir, asset), join(targetDir, asset));
  console.log(`[pglite] copied ${asset}`);
}
