import { BillingCycle } from "../models/index.js";

/** Pure date & cycle normalization utilities for recurring billing */
export class BillingCycleCalculator {
  /** Formats current date in local machine timezone (YYYY-MM-DD) instead of UTC */
  todayLocalIso(now: Date = new Date()): string {
    return new Intl.DateTimeFormat("en-CA", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(now);
  }

  advanceDate(isoDate: string, cycle: BillingCycle): string {
    const [year, month, day] = isoDate.split("-").map(Number);

    if (cycle === BillingCycle.WEEKLY) {
      const d = new Date(Date.UTC(year, month - 1, day + 7));
      return d.toISOString().slice(0, 10);
    }

    if (cycle === BillingCycle.MONTHLY) {
      const targetYear = month === 12 ? year + 1 : year;
      const targetMonth = month === 12 ? 1 : month + 1;
      const maxDay = new Date(Date.UTC(targetYear, targetMonth, 0)).getUTCDate();
      const clampedDay = Math.min(day, maxDay);
      return new Date(Date.UTC(targetYear, targetMonth - 1, clampedDay)).toISOString().slice(0, 10);
    }

    const targetYear = year + 1;
    const maxDay = new Date(Date.UTC(targetYear, month, 0)).getUTCDate();
    const clampedDay = Math.min(day, maxDay);
    return new Date(Date.UTC(targetYear, month - 1, clampedDay)).toISOString().slice(0, 10);
  }

  daysBetween(fromIso: string, toIso: string): number {
    const a = Date.parse(`${fromIso}T00:00:00Z`);
    const b = Date.parse(`${toIso}T00:00:00Z`);
    return Math.round((b - a) / 86_400_000);
  }

  /** Normalized monthly cost in minor units (rounded to nearest integer minor unit) */
  toMonthlyMinor(amountMinor: number, cycle: BillingCycle): number {
    if (cycle === BillingCycle.WEEKLY) return Math.round((amountMinor * 52) / 12);
    if (cycle === BillingCycle.YEARLY) return Math.round(amountMinor / 12);
    return amountMinor;
  }

  /** Normalized yearly cost in minor units */
  toYearlyMinor(amountMinor: number, cycle: BillingCycle): number {
    if (cycle === BillingCycle.WEEKLY) return amountMinor * 52;
    if (cycle === BillingCycle.MONTHLY) return amountMinor * 12;
    return amountMinor;
  }
}
