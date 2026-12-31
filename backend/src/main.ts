import { AppConfig } from "./config/AppConfig.js";
import { createContainer } from "./container.js";

async function start(): Promise<void> {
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
