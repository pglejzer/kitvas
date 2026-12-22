// What the agents can call, and how each call reads: the tools' words and schemas for the model, the
// studio's route each one uses, the studio's answer as short text the model can act on, and the tools
// each role has.

import type { ToolCall, ToolSpec } from './engine.ts';

export type Tool = {
  spec: Omit<ToolSpec, 'isDeferred'>;
  /** The route under `/api/v1/requests/{id}` for a call of this part; with a body it is a POST. */
  route: (e: ToolCall, part: number) => { path: string; body?: object };
  say: (data: unknown) => string;
  /** The message is answered by this call: the agent's last words are not posted. */
  closes: boolean;
};

type KitList = {
  components: { name: string; category: string; description: string }[];
  icons: string[];
  tokens: { name: string; value: string }[];
};

type Changed = {
  applied: boolean;
  reason: string | null;
  findings: { rule: string; message: string; element: string | null; width: number | null }[];
};

export type SplitAnswer = { accepted: boolean; reason: string | null };

/** Whose call it is, in the query; the lead's and that of an agent alone needs no word. */
export const partQuery = (part: number, sign = '?'): string =>
  part === 0 ? '' : `${sign}part=${part}`;

const text = (description: string) => ({ type: 'string', description });

const object = (properties: Record<string, object>, required = Object.keys(properties)) => ({
  type: 'object',
  properties,
  required,
  additionalProperties: false,
});

const listOf = (items: object, description: string) => ({ type: 'array', items, description });

const target = {
  anyOf: [
    object({ draft: text('The slug of a draft.'), state: text('A state of it.') }, ['draft']),
    { type: 'null' },
  ],
  description: 'The screen it leads to; null takes the link away.',
};

const element = text('The id of an element, as in the outline.');

const variantChange = {
  anyOf: [
    object({
      kind: { const: 'style' },
      id: element,
      property: text('A CSS property, such as padding, gap, color, font-size, border-radius.'),
      value: {
        anyOf: [
          object({ token: text('A kit token, such as --kit-space-16.') }),
          object({ raw: text('A keyword, such as flex or center; never a colour or a size.') }),
        ],
      },
    }),
    object({
      kind: { const: 'prop' },
      id: element,
      name: text("A prop of the component's kit entry."),
      value: {
        anyOf: [
          object({ kind: { const: 'string' }, value: { type: 'string' } }),
          object({ kind: { const: 'number' }, value: { type: 'number' } }),
          object({ kind: { const: 'boolean' }, value: { type: 'boolean' } }),
        ],
      },
    }),
    object({ kind: { const: 'text' }, id: element, value: text("The element's new text.") }),
    object({
      kind: { const: 'utility' },
      id: element,
      value: { type: ['string', 'null'], description: 'The new class; null removes `before`.' },
      before: { type: ['string', 'null'], description: 'The class it replaces; null adds one.' },
    }),
  ],
};

function sayKit(data: unknown): string {
  if ('component' in (data as object)) return JSON.stringify(data);
  const { components, icons, tokens } = data as KitList;
  return [
    'Components:',
    ...components.map((each) => `- ${each.name} (${each.category}): ${each.description}`),
    `Icons: ${icons.join(', ')}`,
    'Tokens:',
    ...tokens.map(({ name, value }) => `- ${name}: ${value}`),
  ].join('\n');
}

function sayChange(data: unknown): string {
  const { applied, reason, findings } = data as Changed;
  if (!applied) return `Not applied, nothing of it is on the page: ${reason}`;
  if (findings.length === 0) return 'On the page, with no findings.';
  return [
    'On the page, with findings to fix:',
    ...findings.map(({ rule, message, element: id, width }) =>
      [
        `- ${rule}: ${message}`,
        ...(id === null ? [] : [`element ${id}`]),
        ...(width === null ? [] : [`at ${width} px`]),
      ].join(', '),
    ),
  ].join('\n');
}

/** `alone`: a message without a team. `closer`: the lead again, once every hand ended. */
export type Role = 'alone' | 'lead' | 'hand' | 'closer';

export const ROLES: Record<Role, readonly string[]> = {
  alone: ['kit', 'change', 'variants', 'cannot'],
  lead: ['split', 'cannot'],
  hand: ['kit', 'change', 'tell'],
  closer: ['kit', 'change', 'cannot'],
};

export const TOOLS: Tool[] = [
  {
    spec: {
      name: 'kit',
      description:
        'Reads the kit. With `name`: that component whole, with its props and examples. Without: the names of all components, icons and tokens.',
      inputSchema: object({ name: text('The name of a component.') }, []),
    },
    route: ({ name }, part) => ({
      path:
        typeof name === 'string'
          ? `/kit?name=${encodeURIComponent(name)}${partQuery(part, '&')}`
          : `/kit${partQuery(part)}`,
    }),
    say: sayKit,
    closes: false,
  },
  {
    spec: {
      name: 'change',
      description:
        'Changes the page. The studio applies everything in one call or nothing of it, then answers whether it is on the page and what is wrong there.',
      inputSchema: object(
        {
          files: listOf(
            object({
              file: text('The name of a source, as given in the message.'),
              hunks: listOf(
                object({
                  find: text(
                    'Text that stands exactly once in the file as it is now, copied exactly.',
                  ),
                  replace: text('What stands there after the change.'),
                }),
                'The places that change.',
              ),
            }),
            'The source files that change.',
          ),
          links: listOf(object({ element, to: target }), 'The screen one element leads to.'),
          routes: listOf(
            object({
              flow: text('The id of the flow.'),
              path: text('The address, such as /orders or /orders/:id.'),
              to: target,
            }),
            'The screen an address in an href leads to.',
          ),
          order: listOf(
            object({
              section: text(
                'A section by its name in small letters with hyphens: price-table for sections/PriceTable.',
              ),
              after: {
                type: ['string', 'null'],
                description: 'The section it comes after, named the same way.',
              },
            }),
            'The order of the sections: puts a section after another, or first with null.',
          ),
        },
        [],
      ),
    },
    route: ({ files, links, routes, order }, part) => ({
      path: `/change${partQuery(part)}`,
      body: { files, links, routes, order },
    }),
    say: sayChange,
    closes: false,
  },
  {
    spec: {
      name: 'split',
      description: 'Shares the work out to one to four agents that work at once.',
      inputSchema: object({
        parts: listOf(
          object({
            title: text(
              'At most 32 characters: what the part is, as a person would name it, in the language of the person.',
            ),
            elements: listOf(element, 'The elements of the part, each in one part only.'),
            task: text('What to do there, at most 600 characters.'),
          }),
          'The parts, one for each agent.',
        ),
      }),
    },
    route: ({ parts }) => ({ path: '/split', body: { parts } }),
    say: (data) => {
      const { accepted, reason } = data as SplitAnswer;
      return accepted ? 'The work is shared out: end here.' : `Not shared out: ${reason}`;
    },
    closes: false,
  },
  {
    spec: {
      name: 'tell',
      description: 'Tells the other agents of the message something they need to fit with you.',
      inputSchema: object({ note: text('One short note, at most 300 characters.') }),
    },
    route: ({ note }, part) => ({ path: '/activity', body: { items: [{ part, note }] } }),
    say: () => 'The others read it with their next step.',
    closes: false,
  },
  {
    spec: {
      name: 'variants',
      description:
        'Shows the person one to three looks to pick from, without changing the page. Only when they ask to see several. It answers the message.',
      inputSchema: object({
        variants: listOf(
          object({
            label: text('What is different in it, at most 60 characters.'),
            changes: listOf(variantChange, 'All its changes, at most 40.'),
          }),
          'The looks, each complete on its own.',
        ),
      }),
    },
    route: ({ variants }) => ({ path: '/answer', body: { variants } }),
    say: () => 'The person sees the looks and picks one. The message is answered: end here.',
    closes: true,
  },
  {
    spec: {
      name: 'cannot',
      description:
        'Tells the person that the change cannot be made and why. It answers the message.',
      inputSchema: object({
        reason: text('One short sentence in the language of the person, with what to do instead.'),
      }),
    },
    route: ({ reason }) => ({ path: '/fail', body: { reason } }),
    say: () => 'The person sees the reason. The message is answered: end here.',
    closes: true,
  },
];
