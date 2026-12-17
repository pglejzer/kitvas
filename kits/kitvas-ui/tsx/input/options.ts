export type ComboboxOption = { value: string; label: string; detail?: string };

const plain = (text: string): string => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** The options whose label or detail holds the query, ignoring case and accents. */
export function matchOptions(options: ComboboxOption[], query: string): ComboboxOption[] {
  const wanted = plain(query.trim());
  return options.filter((option) =>
    plain(`${option.label} ${option.detail ?? ''}`).includes(wanted),
  );
}
