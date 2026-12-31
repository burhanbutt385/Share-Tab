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

  dashboard = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const asOfDate =
      typeof req.query.asOfDate === "string"
        ? req.query.asOfDate
        : this.cycleCalculator.todayLocalIso();
    const rawDays = req.query.days ? Number(req.query.days) : 30;
    const windowDays = Number.isFinite(rawDays) && rawDays >= 1 && rawDays <= 365 ? rawDays : 30;
    const report = await this.reportService.getDashboardReport(req.user!.id, asOfDate, windowDays);
    res.status(200).json(report);
  };

  listReminders = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    res.status(200).json({ reminders: await this.reminderService.listForUser(req.user!.id) });
  };

  checkReminders = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const asOfDate =
      this.allowCustomAsOfDate && typeof req.body?.asOfDate === "string"
        ? req.body.asOfDate
        : this.cycleCalculator.todayLocalIso();
    const created = await this.reminderService.generateUpcomingReminders(asOfDate, req.user!.id);
    res.status(200).json({ createdReminders: created, asOfDate });
  };

  acknowledgeReminder = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const reminder = await this.reminderService.acknowledge(req.user!.id, String(req.params.id));
    res.status(200).json({ reminder });
  };

  listNotifications = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    res
      .status(200)
      .json({ notifications: await this.notificationService.listForUser(req.user!.id) });
  };

  markNotificationRead = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const notification = await this.notificationService.markRead(
      req.user!.id,
      String(req.params.id),
    );
    res.status(200).json({ notification });
  };
}
