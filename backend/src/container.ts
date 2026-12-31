import type { Express } from "express";
import { AppConfig, type StorageMode } from "./config/AppConfig.js";
import { DatabaseConnection } from "./config/DatabaseConnection.js";
import { PostgresConnection, type IPgExecutor } from "./config/PostgresConnection.js";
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
  ITransactionRunner,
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
  InMemoryTransactionRunner,
  InMemoryUserRepository,
} from "./repositories/memory/index.js";
import {
  PostgresCategoryRepository,
  PostgresExpenseRepository,
  PostgresGroupRepository,
  PostgresNotificationRepository,
  PostgresReminderRepository,
  PostgresSettlementRepository,
  PostgresSubscriptionRepository,
  PostgresTransactionRunner,
  PostgresUserRepository,
} from "./repositories/postgres/index.js";
import {
  SqliteCategoryRepository,
  SqliteExpenseRepository,
  SqliteGroupRepository,
  SqliteNotificationRepository,
  SqliteReminderRepository,
  SqliteSettlementRepository,
  SqliteSubscriptionRepository,
  SqliteTransactionRunner,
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
  txRunner: ITransactionRunner;
}

export interface AppContainer {
  app: Express;
  storageMode: StorageMode;
  repositories: RepositoryBundle;
  eventAuditObserver: EventAuditObserver | null;
  cycleCalculator: BillingCycleCalculator;
  authHelper: PasswordTokenHelper;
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
  databaseUrl?: string;
  pgExecutor?: IPgExecutor;
  tokenSecret?: string;
  tokenTtlMs?: number;
  enableDemoSeed?: boolean;
  enableAuditObserver?: boolean;
  allowedOrigins?: string[];
  authRateLimitMax?: number;
  isProduction?: boolean;
}

/**
 * Guidelines Build Order Step 5 — Composition Root.
 * The ONLY file that knows which concrete Repository adapter (memory / sqlite / postgres) is active.
 */
export async function createContainer(options: ContainerOptions = {}): Promise<AppContainer> {
  const config = AppConfig.getInstance();
  const storageMode = options.storageMode ?? config.storageMode;
  const dbPath = options.dbPath ?? config.dbPath;
  const databaseUrl = options.databaseUrl ?? config.databaseUrl;
  const tokenSecret = options.tokenSecret ?? config.tokenSecret;
  const tokenTtlMs = options.tokenTtlMs ?? config.tokenTtlMs;
  const isProduction = options.isProduction ?? config.isProduction;
  const enableDemoSeed = options.enableDemoSeed ?? config.enableDemoSeed;
  const allowedOrigins = options.allowedOrigins ?? config.allowedOrigins;
  const authRateLimitMax = options.authRateLimitMax ?? 20;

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
      txRunner: new InMemoryTransactionRunner(),
    };
  } else if (storageMode === "postgres") {
    let pgDb: IPgExecutor;
    if (options.pgExecutor) {
      pgDb = options.pgExecutor;
    } else {
      if (!databaseUrl) {
        throw new Error("DATABASE_URL is required when storageMode is postgres");
      }
      const conn = PostgresConnection.getInstance(databaseUrl);
      await conn.initSchema();
      pgDb = conn;
    }
    repositories = {
      users: new PostgresUserRepository(pgDb),
      categories: new PostgresCategoryRepository(pgDb),
      groups: new PostgresGroupRepository(pgDb),
      subscriptions: new PostgresSubscriptionRepository(pgDb),
      expenses: new PostgresExpenseRepository(pgDb),
      settlements: new PostgresSettlementRepository(pgDb),
      reminders: new PostgresReminderRepository(pgDb),
      notifications: new PostgresNotificationRepository(pgDb),
      txRunner: new PostgresTransactionRunner(pgDb),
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
      txRunner: new SqliteTransactionRunner(db),
    };
  }

  // 2. Wire Observer pattern (EventBus + concrete Observers)
  const eventBus = new DomainEventBus();
  eventBus.subscribe(new RenewalReminderObserver(repositories.notifications));
  eventBus.subscribe(new BalanceChangeObserver(repositories.notifications));
  let eventAuditObserver: EventAuditObserver | null = null;
  if (options.enableAuditObserver) {
    eventAuditObserver = new EventAuditObserver();
    eventBus.subscribe(eventAuditObserver);
  }

  // 3. Instantiate Factories, Validators & Domain Calculators
  const splitStrategyFactory = new SplitStrategyFactory();
  const subscriptionFactory = new SubscriptionFactory();
  const cycleCalculator = new BillingCycleCalculator();
  const debtSimplifier = new DebtSimplifier();
  const authHelper = new PasswordTokenHelper(tokenSecret, tokenTtlMs);

  const userValidator = new UserValidator();
  const groupValidator = new GroupValidator();
  const subscriptionValidator = new SubscriptionValidator();
  const expenseValidator = new ExpenseValidator();
  const settlementValidator = new SettlementValidator();

  // 4. Construct Services via Constructor Dependency Injection
  const userService = new UserService(repositories.users, userValidator, authHelper);
  const categoryService = new CategoryService(repositories.categories);
  await categoryService.seedDefaults();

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
    repositories.txRunner,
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
  const allowCustomAsOfDate = !isProduction;
  const app = createApp(
    {
      auth: new AuthController(userService, demoSeedService, cycleCalculator, {
        isProduction,
        tokenTtlMs,
      }),
      subscriptions: new SubscriptionController(
        subscriptionService,
        sharedBillingService,
        categoryService,
        cycleCalculator,
        allowCustomAsOfDate,
      ),
      groups: new GroupController(groupService, userService),
      expenses: new ExpenseController(expenseService),
      settlements: new SettlementController(settlementService),
      reports: new ReportController(
        reportService,
        reminderService,
        notificationService,
        cycleCalculator,
        allowCustomAsOfDate,
      ),
    },
    userService,
    {
      storageMode,
      enableDemoSeed,
      allowedOrigins,
      authRateLimitMax,
    },
  );

  return {
    app,
    storageMode,
    repositories,
    eventAuditObserver,
    cycleCalculator,
    authHelper,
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
