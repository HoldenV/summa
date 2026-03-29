import { readdir, rm } from "node:fs/promises";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

async function findNodeModules(dirPath) {
  const entries = await readdir(dirPath, { withFileTypes: true });
  const found = [];

  for (const entry of entries) {
    if (!entry.isDirectory()) {
      continue;
    }

    if (entry.name === ".git") {
      continue;
    }

    const nextPath = path.join(dirPath, entry.name);
    if (entry.name === "node_modules") {
      found.push(nextPath);
      continue;
    }

    found.push(...(await findNodeModules(nextPath)));
  }

  return found;
}

async function removeAllNodeModules() {
  console.log(`[clean:install] Searching for node_modules under: ${rootDir}`);
  const nodeModulesDirs = await findNodeModules(rootDir);

  if (nodeModulesDirs.length === 0) {
    console.log("[clean:install] No node_modules directories found.");
    return;
  }

  console.log(`[clean:install] Removing ${nodeModulesDirs.length} node_modules directories...`);
  await Promise.all(
    nodeModulesDirs.map((dirPath) => rm(dirPath, { recursive: true, force: true })),
  );
}

async function removeNativeDirectories() {
  const dirs = ["ios", "android"];
  const dirsToRemove = [];

  for (const dir of dirs) {
    const dirPath = path.join(rootDir, dir);
    try {
      await readdir(dirPath);
      // Directory exists
      dirsToRemove.push(dirPath);
    } catch {
      // Directory doesn't exist, skip
    }
  }

  if (dirsToRemove.length === 0) {
    console.log("[clean:install] No ios/android directories found to remove.");
    return;
  }

  console.log(`[clean:install] Removing ${dirsToRemove.join(", ")} directories...`);
  await Promise.all(dirsToRemove.map((dirPath) => rm(dirPath, { recursive: true, force: true })));
}

function runNvmUseAndNpmCi() {
  const shellScript = `
set -euo pipefail

if [[ -z "\${NVM_DIR:-}" ]]; then
  export NVM_DIR="$HOME/.nvm"
fi

if [[ ! -s "$NVM_DIR/nvm.sh" ]]; then
  echo "[clean:install] nvm not found at $NVM_DIR/nvm.sh" >&2
  echo "[clean:install] Install nvm or set NVM_DIR before running this script." >&2
  exit 1
fi

. "$NVM_DIR/nvm.sh"

echo "[clean:install] Running nvm install & nvm use"
nvm install

echo "[clean:install] Running npm ci"
npm ci
`;

  const result = spawnSync("bash", ["-lc", shellScript], {
    cwd: rootDir,
    stdio: "inherit",
  });

  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
}

try {
  await removeAllNodeModules();
  await removeNativeDirectories();
  runNvmUseAndNpmCi();
  console.log("[clean:install] Done");
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`[clean:install] Failed: ${message}`);
  process.exit(1);
}
