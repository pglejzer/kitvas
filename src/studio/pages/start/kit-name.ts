// The kits as a page names them. A kit that cannot be read is named by its id.

import { type KitStore, readKit } from '../../../kit/index.ts';
import { KitvasError } from '../../../shared/index.ts';

/** A kit as a page names it; `gone`, and named by its id, when it cannot be read. */
export type KitName = { name: string; gone: boolean };

/** The kit's name, or its id when the kit is gone from the project or is not valid. */
export function kitName(kits: KitStore, id: string): KitName {
  try {
    return { name: readKit(kits, id).kit.name, gone: false };
  } catch (error) {
    if (error instanceof KitvasError) return { name: id, gone: true };
    throw error;
  }
}

/** `kitName` for one page: each kit is read once, however often the page names it. */
export function kitNames(kits: KitStore): (id: string) => KitName {
  const known = new Map<string, KitName>();
  return (id) => {
    const name = known.get(id) ?? kitName(kits, id);
    known.set(id, name);
    return name;
  };
}

/** The words a search looks in: the kit's name and id are in it besides the card's own. */
export const kitWords = (kit: KitName, id: string): string => (kit.gone ? id : `${kit.name} ${id}`);
