import type { ComboboxOption } from '../options/options.ts';

type FileLike = { name: string; size: number; type: string };

/** The size of a file for a person: whole kB under a megabyte, else MB with one decimal. */
export function formatSize(bytes: number): string {
  if (bytes < 1_000_000) return `${Math.ceil(bytes / 1000)} kB`;
  return `${(bytes / 1_000_000).toFixed(1)} MB`;
}

/** A name cut in its middle to `max` signs, so the start and the extension stay. */
export function middleCut(name: string, max = 32): string {
  if (name.length <= max) return name;
  return `${name.slice(0, Math.ceil((max - 1) / 2))}\u2026${name.slice(-Math.floor((max - 1) / 2))}`;
}

/** Whether a file fits an `accept` list: extensions (`.pdf`), kinds (`image/*`) and types. */
export function matchesAccept(file: FileLike, accept: string | undefined): boolean {
  const wanted = (accept ?? '')
    .split(',')
    .map((part) => part.trim().toLowerCase())
    .filter(Boolean);
  if (wanted.length === 0) return true;
  const name = file.name.toLowerCase();
  const type = file.type.toLowerCase();
  return wanted.some((part) => {
    if (part.startsWith('.')) return name.endsWith(part);
    if (part.endsWith('/*')) return type.startsWith(part.slice(0, -1));
    return type === part;
  });
}

export type Refused = { name: string; reason: 'type' | 'size' };

/** Splits files into those that fit `accept` and `maxBytes`, and those refused with the reason. */
export function sortFiles<T extends FileLike>(
  files: T[],
  accept: string | undefined,
  maxBytes: number | undefined,
): { kept: T[]; refused: Refused[] } {
  const kept: T[] = [];
  const refused: Refused[] = [];
  for (const file of files) {
    if (!matchesAccept(file, accept)) refused.push({ name: file.name, reason: 'type' });
    else if (maxBytes !== undefined && file.size > maxBytes)
      refused.push({ name: file.name, reason: 'size' });
    else kept.push(file);
  }
  return { kept, refused };
}

/** What a one-time code keeps of typed or pasted text: its digits or its letters, at most `length`. */
export function cleanCode(text: string, kind: 'digits' | 'letters', length: number): string {
  const kept = kind === 'digits' ? text.replace(/\D/gu, '') : text.replace(/[^\p{L}]/gu, '');
  return kind === 'digits' ? kept.slice(0, length) : kept.toUpperCase().slice(0, length);
}

/** The pieces of a typed or pasted text, split at commas and line breaks. */
export function splitTags(text: string): string[] {
  return text
    .split(/[,\n]/u)
    .map((part) => part.trim())
    .filter(Boolean);
}

/** The value a text stands for: an option's value when its value or label matches, else the text. */
export function resolveTag(
  text: string,
  options: ComboboxOption[] | undefined,
  onlyOptions: boolean,
): string | null {
  const wanted = text.trim();
  if (!wanted) return null;
  const lower = wanted.toLowerCase();
  const option = options?.find(
    (candidate) => candidate.value === wanted || candidate.label.toLowerCase() === lower,
  );
  if (option) return option.value;
  return onlyOptions ? null : wanted;
}

/** `values` with the texts added: refused ones, doubles (any case) and what passes `max` are left out. */
export function addTags(
  values: string[],
  texts: string[],
  rule: { options?: ComboboxOption[] | undefined; onlyOptions: boolean; max?: number | undefined },
): string[] {
  const next = [...values];
  for (const text of texts) {
    if (rule.max !== undefined && next.length >= rule.max) break;
    const value = resolveTag(text, rule.options, rule.onlyOptions);
    if (value === null) continue;
    if (next.some((have) => have.toLowerCase() === value.toLowerCase())) continue;
    next.push(value);
  }
  return next;
}
