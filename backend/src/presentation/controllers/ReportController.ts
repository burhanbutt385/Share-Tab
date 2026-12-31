import type { Response } from "express";
import type {
  BillingCycleCalculator,
  NotificationService,
  ReminderService,
  ReportService,
} from "../../services/index.js";
import type { AuthenticatedRequest } from "../middleware/authMiddleware.js";

/** Thin Presentation Controller: handles Reports, Reminders & Notifications HTTP I/O only */
export class ReportController {
  constructor(
    private readonly reportService: ReportService,
    private readonly reminderService: ReminderService,
    private readonly notificationService: NotificationService,
    private readonly cycleCalculator: BillingCycleCalculator,
    private readonly allowCustomAsOfDate: boolean,
  ) {}

  dashboard = (req: AuthenticatedRequest, res: Response): void => {
    const asOfDate =
      typeof req.query.asOfDate === "string"
        ? req.query.asOfDate
        : this.cycleCalculator.todayLocalIso();
    const rawDays = req.query.days ? Number(req.query.days) : 30;
    const windowDays = Number.isFinite(rawDays) && rawDays >= 1 && rawDays <= 365 ? rawDays : 30;
    const report = this.reportService.getDashboardReport(req.user!.id, asOfDate, windowDays);
    res.status(200).json(report);
  };

  listReminders = (req: AuthenticatedRequest, res: Response): void => {
    res.status(200).json({ reminders: this.reminderService.listForUser(req.user!.id) });
  };

  checkReminders = (req: AuthenticatedRequest, res: Response): void => {
    const asOfDate =
      this.allowCustomAsOfDate && typeof req.body?.asOfDate === "string"
        ? req.body.asOfDate
        : this.cycleCalculator.todayLocalIso();
    // Scoped strictly to caller's own subscriptions
    const created = this.reminderService.generateUpcomingReminders(asOfDate, req.user!.id);
    res.status(200).json({ createdReminders: created, asOfDate });
  };

  acknowledgeReminder = (req: AuthenticatedRequest, res: Response): void => {
    const reminder = this.reminderService.acknowledge(req.user!.id, String(req.params.id));
    res.status(200).json({ reminder });
  };

  listNotifications = (req: AuthenticatedRequest, res: Response): void => {
    res.status(200).json({ notifications: this.notificationService.listForUser(req.user!.id) });
  };

  markNotificationRead = (req: AuthenticatedRequest, res: Response): void => {
    const notification = this.notificationService.markRead(req.user!.id, String(req.params.id));
    res.status(200).json({ notification });
  };
}
