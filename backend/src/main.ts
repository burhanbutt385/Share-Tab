import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { AppConfig } from "./config/AppConfig.js";
import { createContainer } from "./container.js";

/** Load local .env files (repo root or backend dir) using Node 24's built-in loader without overwriting explicit env vars */
function loadLocalEnv(): void {
  const candidates = [
    resolve(import.meta.dirname, "../.env.local"),
    resolve(import.meta.dirname, "../.env"),
    resolve(import.meta.dirname, "../../.env.local"),
    resolve(import.meta.dirname, "../../.env"),
  ];
  for (const filePath of candidates) {
    if (existsSync(filePath)) {
      process.loadEnvFile(filePath);
    }
  }
}

async function start(): Promise<void> {
  loadLocalEnv();
  const config = AppConfig.getInstance();
  const container = await createContainer();

  // Run initial cycle check on startup in local timezone for reminders and shared subscriptions
  const today = container.cycleCalculator.todayLocalIso();
  await container.services.sharedBilling.processDueSubscriptions(today);
  await container.services.reminders.generateUpcomingReminders(today);

  container.app.listen(config.port, () => {
    console.log(
      `[ShareTab] API running on http://localhost:${config.port} (storage=${container.storageMode})`,
    );
  });
}

start().catch((err) => {
  console.error("[ShareTab] Fatal startup error:", err);
  process.exit(1);
});
