import { BillingCycle, SplitType } from "../models/index.js";
import type { IUserRepository } from "../repositories/interfaces/index.js";
import type { CategoryService } from "./CategoryService.js";
import type { ExpenseSplitService } from "./ExpenseSplitService.js";
import type { GroupService } from "./GroupService.js";
import type { ReminderService } from "./ReminderService.js";
import type { SubscriptionService } from "./SubscriptionService.js";
import type { AuthResult, UserService } from "./UserService.js";

/** Seeds realistic sample data for live viva demos (idempotent if demo user already exists) */
export class DemoSeedService {
  constructor(
    private readonly userRepo: IUserRepository,
    private readonly userService: UserService,
    private readonly categoryService: CategoryService,
    private readonly groupService: GroupService,
    private readonly subscriptionService: SubscriptionService,
    private readonly expenseService: ExpenseSplitService,
    private readonly reminderService: ReminderService,
  ) {}

  seedDemo(todayIso: string): AuthResult {
    this.categoryService.seedDefaults();

    const existing = this.userRepo.findByEmail("burhan@demo.local");
    if (existing) {
      return this.userService.login({ email: "burhan@demo.local", password: "password123" });
    }

    const burhan = this.userService.register({
      name: "Burhan Butt",
      email: "burhan@demo.local",
      password: "password123",
    });
    const ali = this.userService.register({
      name: "Ali Khan",
      email: "ali@demo.local",
      password: "password123",
    });
    const sara = this.userService.register({
      name: "Sara Ahmed",
      email: "sara@demo.local",
      password: "password123",
    });

    const roommates = this.groupService.create(burhan.user.id, {
      name: "Hostel Roommates",
      currency: "USD",
      memberIds: [burhan.user.id, ali.user.id, sara.user.id],
    });

    const inTwoDays = new Date(Date.parse(`${todayIso}T00:00:00Z`) + 2 * 86_400_000)
      .toISOString()
      .slice(0, 10);
    const inTenDays = new Date(Date.parse(`${todayIso}T00:00:00Z`) + 10 * 86_400_000)
      .toISOString()
      .slice(0, 10);

    // Personal subscriptions
    this.subscriptionService.create(burhan.user.id, {
      name: "Spotify Duo",
      amountMinor: 1499,
      currency: "USD",
      billingCycle: BillingCycle.MONTHLY,
      nextDueDate: inTwoDays,
      categoryId: "cat-music",
      reminderDaysBefore: 5,
    });
    this.subscriptionService.create(burhan.user.id, {
      name: "JetBrains Student Pack",
      amountMinor: 5900,
      currency: "USD",
      billingCycle: BillingCycle.YEARLY,
      nextDueDate: inTenDays,
      categoryId: "cat-software",
      reminderDaysBefore: 7,
    });

    // Shared subscription due today (ready for auto-billing demo!)
    this.subscriptionService.create(burhan.user.id, {
      name: "Netflix Family 4K",
      amountMinor: 2299,
      currency: "USD",
      billingCycle: BillingCycle.MONTHLY,
      nextDueDate: todayIso,
      categoryId: "cat-streaming",
      reminderDaysBefore: 3,
      groupId: roommates.id,
      payerUserId: burhan.user.id,
      splitType: SplitType.EQUAL,
      splitInputs: [
        { userId: burhan.user.id },
        { userId: ali.user.id },
        { userId: sara.user.id },
      ],
    });

    // Expenses demonstrating classic A -> B -> C debt simplification:
    // Ali pays $100 for Burhan + Ali (Burhan owes Ali $50)
    this.expenseService.createExpense({
      groupId: roommates.id,
      paidByUserId: ali.user.id,
      description: "Weekly Groceries",
      amountMinor: 10000,
      currency: "USD",
      categoryId: "cat-food",
      splitType: SplitType.EQUAL,
      expenseDate: todayIso,
      splitInputs: [{ userId: burhan.user.id }, { userId: ali.user.id }],
    });
    // Sara pays $100 for Ali + Sara (Ali owes Sara $50) -> Simplified: Burhan pays Sara $50 directly!
    this.expenseService.createExpense({
      groupId: roommates.id,
      paidByUserId: sara.user.id,
      description: "Internet & WiFi Fiber",
      amountMinor: 10000,
      currency: "USD",
      categoryId: "cat-utilities",
      splitType: SplitType.EQUAL,
      expenseDate: todayIso,
      splitInputs: [{ userId: ali.user.id }, { userId: sara.user.id }],
    });

    this.reminderService.generateUpcomingReminders(todayIso);
    return burhan;
  }
}
