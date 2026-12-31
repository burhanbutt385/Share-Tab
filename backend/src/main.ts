import { AppConfig } from "./config/AppConfig.js";
import { createContainer } from "./container.js";

const config = AppConfig.getInstance();
const container = createContainer();

// Run initial cycle check on startup in local timezone for reminders and shared subscriptions
const today = container.cycleCalculator.todayLocalIso();
container.services.sharedBilling.processDueSubscriptions(today);
container.services.reminders.generateUpcomingReminders(today);

container.app.listen(config.port, () => {
  console.log(
    `[SDA Tracker] API running on http://localhost:${config.port} (storage=${container.storageMode})`,
  );
});
