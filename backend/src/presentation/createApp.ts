import { existsSync } from "node:fs";
import { join, resolve } from "node:path";
import cors from "cors";
import express, { type Express } from "express";
import type { StorageMode } from "../config/AppConfig.js";
import type { UserService } from "../services/index.js";
import type { AuthController } from "./controllers/AuthController.js";
import type { ExpenseController } from "./controllers/ExpenseController.js";
import type { GroupController } from "./controllers/GroupController.js";
import type { ReportController } from "./controllers/ReportController.js";
import type { SettlementController } from "./controllers/SettlementController.js";
import type { SubscriptionController } from "./controllers/SubscriptionController.js";
import { createAuthMiddleware } from "./middleware/authMiddleware.js";
import { errorMiddleware } from "./middleware/errorMiddleware.js";

export interface AppControllers {
  auth: AuthController;
  subscriptions: SubscriptionController;
  groups: GroupController;
  expenses: ExpenseController;
  settlements: SettlementController;
  reports: ReportController;
}

export function createApp(
  controllers: AppControllers,
  userService: UserService,
  storageMode: StorageMode,
): Express {
  const app = express();
  app.use(cors());
  app.use(express.json());

  const requireAuth = createAuthMiddleware(userService);

  app.get("/api/health", (_req, res) => {
    res.status(200).json({ status: "ok", storageMode });
  });

  // Public auth & demo seed routes
  app.post("/api/auth/register", controllers.auth.register);
  app.post("/api/auth/login", controllers.auth.login);
  app.post("/api/demo/seed", controllers.auth.seedDemo);

  // Authenticated routes
  app.get("/api/auth/me", requireAuth, controllers.auth.me);
  app.get("/api/users", requireAuth, controllers.auth.listUsers);

  app.get("/api/categories", requireAuth, controllers.subscriptions.listCategories);
  app.post("/api/categories", requireAuth, controllers.subscriptions.createCategory);

  app.get("/api/subscriptions", requireAuth, controllers.subscriptions.list);
  app.post("/api/subscriptions", requireAuth, controllers.subscriptions.create);
  app.put("/api/subscriptions/:id", requireAuth, controllers.subscriptions.update);
  app.delete("/api/subscriptions/:id", requireAuth, controllers.subscriptions.remove);
  app.post("/api/subscriptions/process-due", requireAuth, controllers.subscriptions.processDue);

  app.get("/api/groups", requireAuth, controllers.groups.list);
  app.post("/api/groups", requireAuth, controllers.groups.create);
  app.get("/api/groups/:id", requireAuth, controllers.groups.getById);
  app.post("/api/groups/:id/members", requireAuth, controllers.groups.addMember);
  app.delete("/api/groups/:id/members/:userId", requireAuth, controllers.groups.removeMember);

  app.get("/api/groups/:groupId/expenses", requireAuth, controllers.expenses.listForGroup);
  app.post("/api/groups/:groupId/expenses", requireAuth, controllers.expenses.create);
  app.delete("/api/expenses/:id", requireAuth, controllers.expenses.remove);

  app.get("/api/groups/:groupId/balances", requireAuth, controllers.settlements.getBalances);
  app.get("/api/groups/:groupId/settlements", requireAuth, controllers.settlements.list);
  app.post("/api/groups/:groupId/settlements", requireAuth, controllers.settlements.record);

  app.get("/api/reports/dashboard", requireAuth, controllers.reports.dashboard);
  app.get("/api/reminders", requireAuth, controllers.reports.listReminders);
  app.post("/api/reminders/check", requireAuth, controllers.reports.checkReminders);
  app.post("/api/reminders/:id/ack", requireAuth, controllers.reports.acknowledgeReminder);
  app.get("/api/notifications", requireAuth, controllers.reports.listNotifications);
  app.post("/api/notifications/:id/read", requireAuth, controllers.reports.markNotificationRead);

  // Serve built React frontend when available so one process serves API + UI
  const frontendDist =
    process.env.FRONTEND_DIST_DIR ?? resolve(import.meta.dirname, "../../../frontend/dist");
  const indexHtml = join(frontendDist, "index.html");
  if (existsSync(indexHtml)) {
    app.use(express.static(frontendDist));
    app.use((req, res, next) => {
      if (req.method !== "GET" || req.path.startsWith("/api")) {
        next();
        return;
      }
      res.sendFile(indexHtml);
    });
  }

  app.use(errorMiddleware);
  return app;
}
