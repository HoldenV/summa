import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const currentDir = dirname(fileURLToPath(import.meta.url));
const packageJsonPath = resolve(currentDir, "../package.json");

const packageJson = JSON.parse(readFileSync(packageJsonPath, "utf8"));
const directDependencies = [
  ...Object.entries(packageJson.dependencies ?? {}),
  ...Object.entries(packageJson.devDependencies ?? {}),
]
  .filter(([, version]) => !version.startsWith("file:"))
  .map(([name]) => name);

const deprecatedPackages = [];

for (const packageName of directDependencies) {
  try {
    const output = execFileSync("npm", ["view", `${packageName}@latest`, "deprecated", "--json"], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    }).trim();

    if (!output || output === "null") {
      continue;
    }

    let message = output;

    try {
      const parsed = JSON.parse(output);
      if (typeof parsed === "string" && parsed.trim().length > 0) {
        message = parsed.trim();
      } else if (parsed === null || parsed === "") {
        continue;
      }
    } catch {
      // Keep raw output when npm returns plain text.
    }

    deprecatedPackages.push({ packageName, message });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.warn(`[deprecations] Unable to inspect ${packageName}: ${message}`);
  }
}

if (deprecatedPackages.length === 0) {
  console.log("No deprecated direct dependencies found.");
  process.exit(0);
}

console.error("Deprecated direct dependencies detected:");
for (const { packageName, message } of deprecatedPackages) {
  console.error(`- ${packageName}: ${message}`);
}

process.exit(1);
