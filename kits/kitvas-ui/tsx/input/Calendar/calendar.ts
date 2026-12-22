// Dates are `YYYY-MM-DD` and months `YYYY-MM`, parsed and built as UTC so no time zone moves a day.

const DAY = 86_400_000;

const dateOf = (date: string): number => {
  const [year = 0, month = 1, day = 1] = date.split('-').map(Number);
  return Date.UTC(year, month - 1, day);
};

const text = (time: number): string => new Date(time).toISOString().slice(0, 10);

/** The weekday, 0 for Monday to 6 for Sunday. */
const weekday = (date: string): number => (new Date(dateOf(date)).getUTCDay() + 6) % 7;

export const addDays = (date: string, days: number): string => text(dateOf(date) + days * DAY);

export const monthOf = (date: string): string => date.slice(0, 7);

/** The month `by` months from `month`. */
export function shiftMonth(month: string, by: number): string {
  const [year = 0, number = 1] = month.split('-').map(Number);
  const index = year * 12 + number - 1 + by;
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, '0')}`;
}

/** The same day `by` months on, or the last day of that month when it is shorter. */
function addMonths(date: string, by: number): string {
  const month = shiftMonth(monthOf(date), by);
  const last = Number(addDays(`${shiftMonth(month, 1)}-01`, -1).slice(8));
  return `${month}-${String(Math.min(Number(date.slice(8)), last)).padStart(2, '0')}`;
}

/** Six weeks of seven days, Monday first, that hold `month`. */
export function monthGrid(month: string): string[][] {
  const first = `${month}-01`;
  const start = addDays(first, -weekday(first));
  return Array.from({ length: 6 }, (_, week) =>
    Array.from({ length: 7 }, (_, day) => addDays(start, week * 7 + day)),
  );
}

/** Where a key takes the focus from `date`, or nothing for a key the grid does not use. */
export function moveDate(date: string, key: string): string | undefined {
  switch (key) {
    case 'ArrowLeft':
      return addDays(date, -1);
    case 'ArrowRight':
      return addDays(date, 1);
    case 'ArrowUp':
      return addDays(date, -7);
    case 'ArrowDown':
      return addDays(date, 7);
    case 'Home':
      return addDays(date, -weekday(date));
    case 'End':
      return addDays(date, 6 - weekday(date));
    case 'PageUp':
      return addMonths(date, -1);
    case 'PageDown':
      return addMonths(date, 1);
    default:
      return undefined;
  }
}

const dayNames = new Intl.DateTimeFormat('en-US', {
  weekday: 'long',
  year: 'numeric',
  month: 'long',
  day: 'numeric',
  timeZone: 'UTC',
});

const monthNames = new Intl.DateTimeFormat('en-US', {
  year: 'numeric',
  month: 'long',
  timeZone: 'UTC',
});

/** "Friday, December 18, 2026". */
export const dateName = (date: string): string => dayNames.format(dateOf(date));

/** "December 2026". */
export const monthName = (month: string): string => monthNames.format(dateOf(`${month}-01`));
