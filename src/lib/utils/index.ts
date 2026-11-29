/**
 * Shared utility functions for the Chanakya platform.
 * Pure TypeScript – no React imports.
 */

/**
 * Generate a prefixed unique ID.
 * Uses crypto.randomUUID when available, with a Math.random fallback.
 */
export function generateId(prefix: string = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().replace(/-/g, '')}`;
  }
  // Fallback for environments without crypto.randomUUID
  const hex = () => Math.random().toString(16).slice(2, 10);
  return `${prefix}_${hex()}${hex()}${hex()}${hex()}`;
}

/**
 * Format a number as USD currency.
 * @example formatCurrency(12500) → "$12,500.00"
 */
export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

/**
 * Format an ISO date string or Date to a human-readable date.
 * @example formatDate("2024-06-15T10:30:00Z") → "Jun 15, 2024"
 */
export function formatDate(date: string | Date): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(d);
}

/**
 * Format an ISO date string or Date to a human-readable time.
 * @example formatTime("2024-06-15T10:30:00Z") → "10:30 AM"
 */
export function formatTime(date: string | Date): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  return new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(d);
}

/**
 * Returns a time-of-day greeting.
 * @example getGreeting() → "Good morning" (if before noon)
 */
export function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

/**
 * Merge CSS class names, filtering out falsy values.
 * @example cn('btn', isActive && 'btn-active', undefined) → "btn btn-active"
 */
export function cn(...classes: (string | false | null | undefined)[]): string {
  return classes.filter(Boolean).join(' ');
}

/**
 * Clamp a number between min and max (inclusive).
 * @example clamp(150, 0, 100) → 100
 */
export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}
