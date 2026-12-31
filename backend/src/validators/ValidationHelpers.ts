import { ValidationError, type CurrencyCode } from "../models/index.js";

const VALID_CURRENCIES = new Set<CurrencyCode>(["USD", "PKR", "EUR", "GBP"]);
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function assertNonEmpty(value: string | undefined | null, field: string): string {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new ValidationError(`${field} is required`);
  }
  return value.trim();
}

export function assertPositiveInt(value: unknown, field: string): number {
  if (typeof value !== "number" || !Number.isInteger(value) || value <= 0) {
    throw new ValidationError(`${field} must be a positive integer (minor currency units)`);
  }
  return value;
}

export function assertNonNegativeInt(value: unknown, field: string): number {
  if (typeof value !== "number" || !Number.isInteger(value) || value < 0) {
    throw new ValidationError(`${field} must be a non-negative integer`);
  }
  return value;
}

export function assertIsoDate(value: unknown, field: string): string {
  if (typeof value !== "string" || !ISO_DATE_RE.test(value)) {
    throw new ValidationError(`${field} must be a valid YYYY-MM-DD date`);
  }
  const parsed = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) {
    throw new ValidationError(`${field} is not a real calendar date`);
  }
  return value;
}

export function assertCurrency(value: unknown): CurrencyCode {
  if (typeof value !== "string" || !VALID_CURRENCIES.has(value as CurrencyCode)) {
    throw new ValidationError("currency must be one of USD, PKR, EUR, GBP");
  }
  return value as CurrencyCode;
}

export function assertValidEmail(value: unknown): string {
  const email = assertNonEmpty(typeof value === "string" ? value : "", "email").toLowerCase();
  if (!EMAIL_RE.test(email)) {
    throw new ValidationError("email must be a valid email address");
  }
  return email;
}
