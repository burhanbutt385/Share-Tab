import type { Express } from "express";
import { AppConfig, type StorageMode } from "./config/AppConfig.js";
import { DatabaseConnection } from "./config/DatabaseConnection.js";
import { SplitStrategyFactory, SubscriptionFactory } from "./patterns/factories/index.js";
import {
  BalanceChangeObserver,
  DomainEventBus,
  EventAuditObserver,
  RenewalReminderObserver,
} from "./patterns/observers/index.js";
import { AuthController } from "./presentation/controllers/AuthController.js";
import { ExpenseController } from "./presentation/controllers/ExpenseController.js";
import { GroupController } from "./presentation/controllers/GroupController.js";
import { ReportController } from "./presentation/controllers/ReportController.js";
import { SettlementController } from "./presentation/controllers/SettlementController.js";
import { SubscriptionController } from "./presentation/controllers/SubscriptionController.js";
import { createApp } from "./presentation/createApp.js";
import type {
  ICategoryRepository,
  IExpenseRepository,
  IGroupRepository,
  INotificationRepository,
  IReminderRepository,
  ISettlementRepository,
  ISubscriptionRepository,
  IUserRepository,
} from "./repositories/interfaces/index.js";
import {
  InMemoryCategoryRepository,
  InMemoryExpenseRepository,
  InMemoryGroupRepository,
  InMemoryNotificationRepository,
  InMemoryReminderRepository,
  InMemorySettlementRepository,
  InMemorySubscriptionRepository,
  InMemoryUserRepository,
} from "./repositories/memory/index.js";
import {
  SqliteCategoryRepository,
  SqliteExpenseRepository,
  SqliteGroupRepository,
  SqliteNotificationRepository,
  SqliteReminderRepository,
  SqliteSettlementRepository,
  SqliteSubscriptionRepository,
  SqliteUserRepository,
} from "./repositories/sqlite/index.js";
import {
  BillingCycleCalculator,
  CategoryService,
  DebtSimplifier,
  DemoSeedService,
  ExpenseSplitService,
  GroupService,
  NotificationService,
  PasswordTokenHelper,
  ReminderService,
  ReportService,
  SettlementService,
  SharedSubscriptionBillingService,
  SubscriptionService,
  UserService,
} from "./services/index.js";
import {
  ExpenseValidator,
  GroupValidator,
  SettlementValidator,
  SubscriptionValidator,
  UserValidator,
} from "./validators/index.js";

export interface RepositoryBundle {
  users: IUserRepository;
  categories: ICategoryRepository;
  groups: IGroupRepository;
  subscriptions: ISubscriptionRepository;
  expenses: IExpenseRepository;
  settlements: ISettlementRepository;
  reminders: IReminderRepository;
  notifications: INotificationRepository;
}

export interface AppContainer {
  app: Express;
  storageMode: StorageMode;
  repositories: RepositoryBundle;
  eventAuditObserver: EventAuditObserver;
  services: {
    users: UserService;
    categories: CategoryService;
    groups: GroupService;
    subscriptions: SubscriptionService;
    expenses: ExpenseSplitService;
    settlements: SettlementService;
    sharedBilling: SharedSubscriptionBillingService;
    reminders: ReminderService;
    notifications: NotificationService;
    reports: ReportService;
    demoSeed: DemoSeedService;
  };
}

export interface ContainerOptions {
  storageMode?: StorageMode;
  dbPath?: string;
  tokenSecret?: string;
}

/**
 * Guidelines Build Order Step 5 — Composition Root.
 * The ONLY file that knows which concrete Repository adapter is active.
 */
export function createContainer(options: ContainerOptions = {}): AppContainer {
  const config = AppConfig.getInstance();
  const storageMode = options.storageMode ?? config.storageMode;
  const dbPath = options.dbPath ?? config.dbPath;
  const tokenSecret = options.tokenSecret ?? config.tokenSecret;

  // 1. Select concrete Data Access adapter (switching storage only changes this block!)
  let repositories: RepositoryBundle;
  if (storageMode === "memory") {
    repositories = {
      users: new InMemoryUserRepository(),
      categories: new InMemoryCategoryRepository(),
      groups: new InMemoryGroupRepository(),
      subscriptions: new InMemorySubscriptionRepository(),
      expenses: new InMemoryExpenseRepository(),
      settlements: new InMemorySettlementRepository(),
      reminders: new InMemoryReminderRepository(),
      notifications: new InMemoryNotificationRepository(),
    };
  } else {
    const db = DatabaseConnection.getInstance(dbPath).getDb();
    repositories = {
      users: new SqliteUserRepository(db),
      categories: new SqliteCategoryRepository(db),
      groups: new SqliteGroupRepository(db),
      subscriptions: new SqliteSubscriptionRepository(db),
      expenses: new SqliteExpenseRepository(db),
      settlements: new SqliteSettlementRepository(db),
      reminders: new SqliteReminderRepository(db),
      notifications: new SqliteNotificationRepository(db),
    };
  }

  // 2. Wire Observer pattern (EventBus + concrete Observers)
  const eventBus = new DomainEventBus();
  const eventAuditObserver = new EventAuditObserver();
  eventBus.subscribe(new RenewalReminderObserver(repositories.notifications));
  eventBus.subscribe(new BalanceChangeObserver(repositories.notifications));
  eventBus.subscribe(eventAuditObserver);

  // 3. Instantiate Factories, Validators & Domain Calculators
  const splitStrategyFactory = new SplitStrategyFactory();
  const subscriptionFactory = new SubscriptionFactory();
  const cycleCalculator = new BillingCycleCalculator();
  const debtSimplifier = new DebtSimplifier();
  const authHelper = new PasswordTokenHelper(tokenSecret);

  const userValidator = new UserValidator();
  const groupValidator = new GroupValidator();
  const subscriptionValidator = new SubscriptionValidator();
  const expenseValidator = new ExpenseValidator();
  const settlementValidator = new SettlementValidator();

  // 4. Construct Services via Constructor Dependency Injection
  const userService = new UserService(repositories.users, userValidator, authHelper);
  const categoryService = new CategoryService(repositories.categories);
  categoryService.seedDefaults();

  const groupService = new GroupService(
    repositories.groups,
    repositories.users,
    repositories.expenses,
    repositories.settlements,
    groupValidator,
  );
  const subscriptionService = new SubscriptionService(
    repositories.subscriptions,
    repositories.groups,
    repositories.categories,
    subscriptionValidator,
    subscriptionFactory,
    cycleCalculator,
  );
  const expenseService = new ExpenseSplitService(
    repositories.expenses,
    repositories.groups,
    repositories.categories,
    expenseValidator,
    splitStrategyFactory,
    eventBus,
  );
  const settlementService = new SettlementService(
    repositories.settlements,
    repositories.expenses,
    repositories.groups,
    settlementValidator,
    debtSimplifier,
    eventBus,
  );
  const sharedBillingService = new SharedSubscriptionBillingService(
    repositories.subscriptions,
    repositories.groups,
    repositories.expenses,
    expenseService,
    cycleCalculator,
    eventBus,
  );
  const reminderService = new ReminderService(
    repositories.subscriptions,
    repositories.reminders,
    cycleCalculator,
    eventBus,
  );
  const notificationService = new NotificationService(repositories.notifications);
  const reportService = new ReportService(
    repositories.subscriptions,
    repositories.groups,
    repositories.expenses,
    repositories.categories,
    settlementService,
    cycleCalculator,
  );
  const demoSeedService = new DemoSeedService(
    repositories.users,
    userService,
    categoryService,
    groupService,
    subscriptionService,
    expenseService,
    reminderService,
  );

  // 5. Wire thin Presentation Layer controllers & Express app
  const app = createApp(
    {
      auth: new AuthController(userService, demoSeedService),
      subscriptions: new SubscriptionController(
        subscriptionService,
        sharedBillingService,
        categoryService,
      ),
      groups: new GroupController(groupService),
      expenses: new ExpenseController(expenseService),
      settlements: new SettlementController(settlementService),
      reports: new ReportController(reportService, reminderService, notificationService),
    },
    userService,
    storageMode,
  );

  return {
    app,
    storageMode,
    repositories,
    eventAuditObserver,
    services: {
      users: userService,
      categories: categoryService,
      groups: groupService,
      subscriptions: subscriptionService,
      expenses: expenseService,
      settlements: settlementService,
      sharedBilling: sharedBillingService,
      reminders: reminderService,
      notifications: notificationService,
      reports: reportService,
      demoSeed: demoSeedService,
    },
  };
}
