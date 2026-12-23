// The pure part of the heatmap: the cells of a calendar or of a grid, their steps and their labels.
// A model is rows of cells (a cell is null where nothing stands), the labels of the columns and of
// the rows (null where a label does not fit). Dates are read and written in UTC, so the server and
// the browser agree.

export type HeatCell = { label: string; value: number };
export type HeatModel = {
  columns: (string | null)[];
  rows: (string | null)[];
  /** A name of every row and column that stays with it, labelled or not. */
  keys: { rows: string[]; columns: string[] };
  cells: (HeatCell | null)[][];
};

const DAY = 86_400_000;

const EMPTY: HeatModel = { columns: [], rows: [], keys: { rows: [], columns: [] }, cells: [] };

const text = (options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', ...options });
const monthName = text({ month: 'short' });
const weekdayName = text({ weekday: 'short' });
const dayName = text({ weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' });

/** The step of a value, from 0 (nothing) to `steps` (the highest value of the chart). */
export function stepOf(value: number, top: number, steps: number): number {
  if (value <= 0 || top <= 0) return 0;
  return Math.min(steps, Math.max(1, Math.ceil((value / top) * steps)));
}

/** The highest value of a model. */
export const topOf = (cells: (HeatCell | null)[][]): number =>
  Math.max(0, ...cells.flat().map((cell) => cell?.value ?? 0));

/** Every n-th label stays, n the smallest step that keeps a label of this length from touching the next. */
export function thin(labels: string[]): (string | null)[] {
  const step = Math.ceil(Math.max(...labels.map((label) => label.length)) / 3);
  return labels.map((label, index) => (index % step === 0 ? label : null));
}

/** Days over weeks: a column is a week, a row a weekday; the last week ends at the latest date. */
export function daysModel(data: { date: string; value: number }[], weeks = 26): HeatModel {
  if (data.length === 0) return EMPTY;
  const byDay = new Map<number, number>();
  for (const { date, value } of data) {
    const day = Math.floor(Date.parse(date) / DAY) * DAY;
    byDay.set(day, (byDay.get(day) ?? 0) + value);
  }
  const last = Math.max(...byDay.keys());
  // Monday is row 0.
  const rowOf = (day: number) => (new Date(day).getUTCDay() + 6) % 7;
  const first = last - rowOf(last) * DAY - (weeks - 1) * 7 * DAY;
  const monthOf = (week: number) => new Date(first + week * 7 * DAY).getUTCMonth();
  const columns = Array.from({ length: weeks }, (_, week) => {
    const changed =
      week === 0
        ? monthOf(0) === monthOf(1) && monthOf(0) === monthOf(2)
        : monthOf(week) !== monthOf(week - 1);
    return changed ? monthName.format(first + week * 7 * DAY) : null;
  });
  const cells = Array.from({ length: 7 }, (_, row) =>
    Array.from({ length: weeks }, (_, week) => {
      const day = first + (week * 7 + row) * DAY;
      return day > last ? null : { label: dayName.format(day), value: byDay.get(day) ?? 0 };
    }),
  );
  // 1970-01-05 was a Monday.
  const weekdays = Array.from({ length: 7 }, (_, row) => weekdayName.format((4 + row) * DAY));
  const rows = weekdays.map((name, row) => (row % 2 === 1 ? name : null));
  const starts = columns.map((_, week) => dayName.format(first + week * 7 * DAY));
  return { columns, rows, keys: { rows: weekdays, columns: starts }, cells };
}

/** Two lists: a row for each name of the first, a column for each name of the second. */
export function gridModel(rows: string[], columns: string[], values: number[][]): HeatModel {
  return {
    columns: thin(columns),
    rows,
    keys: { rows, columns },
    cells: rows.map((row, r) =>
      columns.map((column, c) => ({ label: `${row}, ${column}`, value: values[r]?.[c] ?? 0 })),
    ),
  };
}

/** The place a cell holds in a tooltip: the ends keep it inside the chart. */
export const edgeOf = (column: number, count: number): 'start' | 'end' | undefined =>
  column < 3 ? 'start' : column >= count - 3 ? 'end' : undefined;

/** The column and row after a key, or the same place when the key does not move. */
export function moveFocus(
  key: string,
  at: { row: number; column: number },
  cells: (HeatCell | null)[][],
): { row: number; column: number } {
  const step: Record<string, [number, number]> = {
    ArrowUp: [-1, 0],
    ArrowDown: [1, 0],
    ArrowLeft: [0, -1],
    ArrowRight: [0, 1],
  };
  const move = step[key];
  if (!move) return at;
  const next = { row: at.row + move[0], column: at.column + move[1] };
  return cells[next.row]?.[next.column] ? next : at;
}
