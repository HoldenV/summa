import { Buffer } from "node:buffer";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const severityOrder = {
  info: 0,
  low: 1,
  moderate: 2,
  high: 3,
  critical: 4,
};

const currentDir = dirname(fileURLToPath(import.meta.url));
const packageJsonPath = resolve(currentDir, "../package.json");
const packageJson = JSON.parse(readFileSync(packageJsonPath, "utf8"));
const directDependencies = new Set([
  ...Object.keys(packageJson.dependencies ?? {}),
  ...Object.keys(packageJson.devDependencies ?? {}),
]);

const minimumSeverity = process.env.AUDIT_LEVEL?.toLowerCase() ?? "moderate";
const minimumSeverityRank = severityOrder[minimumSeverity] ?? severityOrder.moderate;

function isAtOrAboveMinimumSeverity(severity) {
  const rank = severityOrder[String(severity).toLowerCase()];
  return typeof rank === "number" && rank >= minimumSeverityRank;
}

function toText(value) {
  if (typeof value === "string") {
    return value;
  }

  if (value == null) {
    return "";
  }

  return Buffer.isBuffer(value) ? value.toString("utf8") : String(value);
}

function parseAuditJsonOutput(rawOutput) {
  const output = rawOutput.trim();
  if (!output) {
    throw new Error("Empty output");
  }

  try {
    return JSON.parse(output);
  } catch {
    const start = output.indexOf("{");
    const end = output.lastIndexOf("}");

    if (start >= 0 && end > start) {
      return JSON.parse(output.slice(start, end + 1));
    }

    throw new Error("No JSON payload found in output");
  }
}

function readAuditFixDryRunReport() {
  try {
    const output = execFileSync(
      "npm",
      ["audit", "fix", "--dry-run", "--json", "--loglevel=error"],
      {
        encoding: "utf8",
        stdio: ["ignore", "pipe", "pipe"],
        maxBuffer: 20 * 1024 * 1024,
      },
    );

    return parseAuditJsonOutput(output);
  } catch (error) {
    const stdout =
      error && typeof error === "object" && "stdout" in error ? toText(error.stdout) : "";
    const stderr =
      error && typeof error === "object" && "stderr" in error ? toText(error.stderr) : "";
    const candidates = [stdout, stderr, `${stdout}\n${stderr}`].filter((value) => value.trim());

    for (const candidate of candidates) {
      try {
        return parseAuditJsonOutput(candidate);
      } catch {
        // Continue trying other output streams.
      }
    }

    if (candidates.length === 0) {
      const message = error instanceof Error ? error.message : String(error);
      console.error(`[audit] Failed to run npm audit fix --dry-run: ${message}`);
      process.exit(2);
    }

    const message = error instanceof Error ? error.message : String(error);
    console.error(`[audit] Could not parse npm audit fix --dry-run JSON output: ${message}`);
    process.exit(2);
  }
}

function isFixableByPlainAuditFix(fixAvailable) {
  if (fixAvailable === true) {
    return true;
  }

  if (!fixAvailable || typeof fixAvailable !== "object") {
    return false;
  }

  return fixAvailable.isSemVerMajor === false;
}

const report = readAuditFixDryRunReport();
const vulnerabilities = report?.audit?.vulnerabilities ?? report?.vulnerabilities ?? {};

const directFixableVulnerabilities = [];

for (const [packageName, vulnerability] of Object.entries(vulnerabilities)) {
  const severity = vulnerability?.severity;
  if (!isAtOrAboveMinimumSeverity(severity)) {
    continue;
  }

  const isDirectDependency =
    vulnerability?.isDirect === true || directDependencies.has(String(packageName));

  if (!isDirectDependency) {
    continue;
  }

  if (!isFixableByPlainAuditFix(vulnerability?.fixAvailable)) {
    continue;
  }

  directFixableVulnerabilities.push({
    packageName,
    severity,
    fixAvailable: vulnerability.fixAvailable,
  });
}

if (directFixableVulnerabilities.length === 0) {
  console.log(
    "[audit] No moderate+ direct dependency vulnerabilities are fixable with plain npm audit fix.",
  );
  process.exit(0);
}

console.error(
  `[audit] Found ${directFixableVulnerabilities.length} moderate+ direct dependency vulnerabilities fixable with plain npm audit fix:`,
);

for (const vulnerability of directFixableVulnerabilities) {
  const fixLabel =
    vulnerability.fixAvailable && typeof vulnerability.fixAvailable === "object"
      ? `${vulnerability.fixAvailable.name ?? vulnerability.packageName}@${vulnerability.fixAvailable.version ?? "latest"}`
      : "available";

  console.error(`- ${vulnerability.packageName} (${vulnerability.severity}) -> ${fixLabel}`);
}

console.error("[audit] Run npm audit fix and commit the lockfile update.");
process.exit(1);
