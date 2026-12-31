import { BillingCycle, SplitType } from "../models/index.js";
import type { IUserRepository } from "../repositories/interfaces/index.js";
import type { CategoryService } from "./CategoryService.js";
import type { ExpenseSplitService } from "./ExpenseSplitService.js";
import type { GroupService } from "./GroupService.js";
import type { ReminderService } from "./ReminderService.js";
import type { SubscriptionService } from "./SubscriptionService.js";
import type { AuthResult, UserService } from "./UserService.js";

/** Seeds realistic sample data for live viva demos (only enabled when AppConfig.enableDemoSeed is true) */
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

  async seedDemo(todayIso: string): Promise<AuthResult> {
    await this.categoryService.seedDefaults();

    const existing = await this.userRepo.findByEmail("burhan@demo.local");
    if (existing) {
      return this.userService.login({ email: "burhan@demo.local", password: "password123" });
    }

    const burhan = await this.userService.register({
      name: "Burhan Butt",
      email: "burhan@demo.local",
      password: "password123",
    });
    const ali = await this.userService.register({
      name: "Ali Khan",
      email: "ali@demo.local",
      password: "password123",
    });
    const sara = await this.userService.register({
      name: "Sara Ahmed",
      email: "sara@demo.local",
      password: "password123",
    });

    const roommates = await this.groupService.create(burhan.user.id, {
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

    await this.subscriptionService.create(burhan.user.id, {
      name: "Spotify Duo",
      amountMinor: 1499,
      currency: "USD",
      billingCycle: BillingCycle.MONTHLY,
      nextDueDate: inTwoDays,
      categoryId: "cat-music",
      reminderDaysBefore: 5,
    });
    await this.subscriptionService.create(burhan.user.id, {
      name: "JetBrains Student Pack",
      amountMinor: 5900,
      currency: "USD",
      billingCycle: BillingCycle.YEARLY,
      nextDueDate: inTenDays,
      categoryId: "cat-software",
      reminderDaysBefore: 7,
    });

    await this.subscriptionService.create(burhan.user.id, {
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

    await this.expenseService.createExpense(
      {
        groupId: roommates.id,
        paidByUserId: ali.user.id,
        description: "Weekly Groceries",
        amountMinor: 10000,
        currency: "USD",
        categoryId: "cat-food",
        splitType: SplitType.EQUAL,
        expenseDate: todayIso,
        splitInputs: [{ userId: burhan.user.id }, { userId: ali.user.id }],
      },
      ali.user.id,
    );
    await this.expenseService.createExpense(
      {
        groupId: roommates.id,
        paidByUserId: sara.user.id,
        description: "Internet & WiFi Fiber",
        amountMinor: 10000,
        currency: "USD",
        categoryId: "cat-utilities",
        splitType: SplitType.EQUAL,
        expenseDate: todayIso,
        splitInputs: [{ userId: ali.user.id }, { userId: sara.user.id }],
      },
      sara.user.id,
    );

    await this.reminderService.generateUpcomingReminders(todayIso, burhan.user.id);
    return burhan;
  }
}
