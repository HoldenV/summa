import { spawn } from "node:child_process";

const { SONAR_HOST_URL, SONAR_TOKEN, SONAR_PROJECT_KEY } = process.env;
const sonarRequired = process.env.SONAR_REQUIRED === "true";

if (!SONAR_HOST_URL || !SONAR_TOKEN) {
  if (sonarRequired) {
    console.error("Missing SonarQube configuration.");
    console.error("Set SONAR_HOST_URL and SONAR_TOKEN, then rerun npm run sonar.");
    process.exit(1);
  }

  console.log("Skipping SonarQube scan because SONAR_HOST_URL/SONAR_TOKEN are not set.");
  process.exit(0);
}

const args = [`-Dsonar.host.url=${SONAR_HOST_URL}`, `-Dsonar.token=${SONAR_TOKEN}`];

if (SONAR_PROJECT_KEY) {
  args.push(`-Dsonar.projectKey=${SONAR_PROJECT_KEY}`);
}

const scannerBin = process.platform === "win32" ? "sonar-scanner.bat" : "sonar-scanner";
const child = spawn(scannerBin, args, { stdio: "inherit" });

child.on("error", (error) => {
  console.error(`Failed to run sonar-scanner: ${error.message}`);
  process.exit(1);
});

child.on("exit", (code) => {
  process.exit(code ?? 1);
});
