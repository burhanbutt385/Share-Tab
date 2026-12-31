import { AppConfig } from "./config/AppConfig.js";
import { createContainer } from "./container.js";

const config = AppConfig.getInstance();
const container = createContainer();

// Run initial cycle check on startup for reminders and shared subscriptions
const today = new Date().toISOString().slice(0, 10);
container.services.sharedBilling.processDueSubscriptions(today);
container.services.reminders.generateUpcomingReminders(today);

container.app.listen(config.port, () => {
  console.log(
    `[SDA Tracker] API running on http://localhost:${config.port} (storage=${container.storageMode})`,
  );
});
