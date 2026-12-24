// What a Vue package says of its components in words: the file its manifest names under `web-types`,
// the format editors read a library's documentation from.

import type { PackageSource } from '../../source.ts';
import { isRecord } from '../angular/literal.ts';
import { summaryOf } from '../react/words.ts';
import { kitName } from './files.ts';
import { manifestOf } from './front.ts';

/** By kit name: the words of the component and those of its props, events and slots by React's name. */
export type VueWords = Record<string, { description: string; props: Record<string, string> }>;

const recordOf = (value: unknown): Record<string, unknown> => (isRecord(value) ? value : {});
const listOf = (value: unknown): Record<string, unknown>[] =>
  Array.isArray(value) ? value.filter(isRecord) : [];
const wordsOf = ({ description }: Record<string, unknown>): string =>
  typeof description === 'string' ? summaryOf({ doc: description, tags: [] }) : '';

/** `row-key` as `rowKey`, `update:modelValue` as `updateModelValue`. */
export const camel = (name: string): string =>
  name.replace(/[-:]+(.)/g, (_, letter: string) => letter.toUpperCase());

export function vueWords(source: PackageSource): VueWords {
  const named = manifestOf(source)['web-types'];
  const words: VueWords = {};
  for (const path of [named].flat()) {
    const text = typeof path === 'string' ? source.read(path.replace(/^\.\//, '')) : undefined;
    const { html } = recordOf(recordOf(JSON.parse(text ?? '{}')).contributions);
    const { tags, elements, 'vue-components': components } = recordOf(html);
    for (const one of [components, tags, elements].flatMap(listOf)) {
      const name = kitName(String(recordOf(one.source).symbol ?? one.name));
      const props: Record<string, string> = {};
      const take = (list: unknown, reactName: (name: string) => string): void => {
        for (const each of listOf(list)) {
          const said = wordsOf(each);
          if (said !== '') props[reactName(String(each.name))] ??= said;
        }
      };
      take(one.props, camel);
      take(one.attributes, camel);
      for (const events of [one.events, recordOf(one.js).events]) {
        take(events, (event) => `on${kitName(camel(event))}`);
      }
      take(one.slots, (slot) => (slot === 'default' ? 'children' : camel(slot)));
      words[name] = { description: wordsOf(one), props };
    }
  }
  return words;
}
