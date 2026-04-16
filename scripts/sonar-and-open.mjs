import "dotenv/config";
import { spawnSync } from "node:child_process";
import open from "open";

const SONAR_SETTINGS_PATH = "config/quality/sonar-project.properties";
const SONAR_HOST_URL = process.env.SONAR_HOST_URL || "http://localhost:9000";
const SONAR_TOKEN = process.env.SONAR_TOKEN;
const SONAR_PROJECT_KEY = process.env.SONAR_PROJECT_KEY || "summa-sonar";

if (!SONAR_TOKEN) {
  console.error("SONAR_TOKEN is not set in your .env file.");
  process.exit(1);
}

try {
  const result = spawnSync(
    "sonar-scanner",
    [
      `-Dproject.settings=${SONAR_SETTINGS_PATH}`,
      `-Dsonar.host.url=${SONAR_HOST_URL}`,
      `-Dsonar.token=${SONAR_TOKEN}`,
      `-Dsonar.projectKey=${SONAR_PROJECT_KEY}`,
    ],
    {
      stdio: "inherit",
      env: { ...process.env },
    },
  );

  if (result.error) {
    throw result.error;
  }

  if (result.status !== 0) {
    throw new Error(`sonar-scanner exited with status ${result.status ?? 1}`);
  }

  const dashboardUrl = `${SONAR_HOST_URL.replace(/\/$/, "")}/dashboard?id=${SONAR_PROJECT_KEY}`;
  console.log(`Opening SonarQube dashboard: ${dashboardUrl}`);
  await open(dashboardUrl);
} catch (e) {
  const message = e instanceof Error ? e.message : String(e);
  console.error("SonarQube scan failed:", message);
  process.exit(1);
}
