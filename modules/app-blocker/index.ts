import { requireNativeModule } from 'expo';

/** Raw native functions (see android/.../AppBlockerModule.kt). Complex values travel as JSON. */
type NativeAppBlocker = {
  isAccessibilityEnabled(): boolean;
  openAccessibilitySettings(): void;
  getInstalledAppsAsync(): Promise<string>;
  getAppIconsAsync(pkgsJson: string): Promise<string>;
  getTargets(): string;
  setTargets(json: string): void;
  getToday(): string;
  grantMinutes(scope: string, minutes: number, countToll: boolean): void;
  getShortFormApps(): string;
  getEconomy(): string;
  takeIdle(bamboo: number): void;
  setRemoteRules(json: string): number;
  hasUsageAccess(): boolean;
  openUsageAccessSettings(): void;
  getUsageBucketsAsync(): Promise<string>;
  getUsageDaysAsync(from: number): Promise<string>;
  getInstalledAt(): number;
  openApp(pkg: string): boolean;
  goHome(): void;
};

const Native = requireNativeModule<NativeAppBlocker>('AppBlocker');

export type InstalledApp = { packageName: string; label: string };

/**
 * Daily limit in minutes per *scope*: a package ("com.instagram.android" = whole app) or a
 * Reels/Shorts scope ("com.instagram.android:short"). An app can have either or both.
 */
export type Targets = Record<string, number>;

/** Apps whose short-video feed can be limited separately: pkg → "Reels" | "Shorts". */
export type ShortFormApps = Record<string, string>;

export type TodayStats = {
  day: string;
  /** Milliseconds used today, per scope (whole-app time includes Reels time). */
  usage: Record<string, number>;
  /** Extra milliseconds earned today from tolls, per scope. */
  extra: Record<string, number>;
  /** Tolls paid today, per scope. */
  tolls: Record<string, number>;
  /** Reels/Shorts watched today, per Reels scope. */
  counts: Record<string, number>;
  /** Apps whose Reels detection looks broken (probably an app update); whole app counts instead. */
  stale: string[];
  /** How long blocking was switched off today (ms): nothing is counted during that time. */
  off: number;
};

/** One finished day, saved by the blocker at midnight (input for the Bamboo midnight bonus). */
export type DaySummary = {
  day: string;
  usage: Record<string, number>;
  extra: Record<string, number>;
  targets: Targets;
  /** How long blocking was switched off that day (ms; missing in days saved before Phase 6b). */
  off?: number;
};

export type EconomyInputs = {
  /** Clean phone time not yet collected as Bamboo (ms; stops growing at the pile cap). */
  idleMs: number;
  /** The last few finished days, oldest first. */
  days: DaySummary[];
};

/** App use over one stretch of time Android summed up (a month or a week): pkg → ms. */
export type UsageBucket = { start: number; end: number; apps: Record<string, number> };
/** Past months and weeks, oldest first (empty without Usage access). */
export type UsageBuckets = { months: UsageBucket[]; weeks: UsageBucket[] };
/** Exact app use per local day ("YYYY-MM-DD" → pkg → ms) and when the log starts (0 = no log). */
export type UsageDays = { firstEvent: number; days: Record<string, Record<string, number>> };

export const AppBlocker = {
  isAccessibilityEnabled: () => Native.isAccessibilityEnabled(),
  openAccessibilitySettings: () => Native.openAccessibilitySettings(),
  getInstalledApps: async (): Promise<InstalledApp[]> => JSON.parse(await Native.getInstalledAppsAsync()),
  /** pkg → local PNG file URI of its icon (missing for apps that aren't installed). */
  getAppIcons: async (pkgs: string[]): Promise<Record<string, string>> =>
    JSON.parse(await Native.getAppIconsAsync(JSON.stringify(pkgs))),
  getTargets: (): Targets => JSON.parse(Native.getTargets()),
  setTargets: (targets: Targets) => Native.setTargets(JSON.stringify(targets)),
  getToday: (): TodayStats => JSON.parse(Native.getToday()),
  /** Adds minutes to a scope today. countToll=false when Bamboo is fed outside a toll. */
  grantMinutes: (scope: string, minutes: number, countToll = true) => Native.grantMinutes(scope, minutes, countToll),
  getShortFormApps: (): ShortFormApps => JSON.parse(Native.getShortFormApps()),
  getEconomy: (): EconomyInputs => JSON.parse(Native.getEconomy()),
  /** The idle pile was collected: removes that many Bamboo worth of clean time. */
  takeIdle: (bamboo: number) => Native.takeIdle(Math.max(0, Math.round(bamboo))),
  /** Applies downloaded Reels/Shorts rules (replace the built-in rule per app); returns how many were accepted. */
  setRemoteRules: (rules: unknown[]) => Native.setRemoteRules(JSON.stringify(rules)),
  /** "Usage access" in Android's settings: only the Stats tab needs it, never the blocker. */
  hasUsageAccess: () => Native.hasUsageAccess(),
  openUsageAccessSettings: () => Native.openUsageAccessSettings(),
  getUsageBuckets: async (): Promise<UsageBuckets> => JSON.parse(await Native.getUsageBucketsAsync()),
  getUsageDays: async (from: number): Promise<UsageDays> => JSON.parse(await Native.getUsageDaysAsync(from)),
  getInstalledAt: () => Native.getInstalledAt(),
  openApp: (pkg: string) => Native.openApp(pkg),
  goHome: () => Native.goHome(),
};
