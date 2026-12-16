import { spawnSync } from "node:child_process";
import { realpathSync } from "node:fs";

// Terminal VS Code di Windows memakai "c:\", sedangkan Vitest membandingkan path secara
// harfiah dengan "C:\". Menyamakan ejaannya mencegah dua salinan Vitest termuat.
const cwd = realpathSync.native(process.cwd());
const { status } = spawnSync(process.execPath, ["node_modules/vitest/vitest.mjs", "run", ...process.argv.slice(2)], {
  cwd,
  stdio: "inherit",
});
process.exit(status ?? 1);
