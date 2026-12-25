import type { DefineComponent, FunctionalComponent, PropType } from 'vue';

type Text = { type: StringConstructor; default: string };
type Flag = { type: BooleanConstructor; default: boolean };

/** A component with its props, the events it sends and what its slots take. */
type Widget<Props, Emits extends Record<string, (value: never) => boolean>, Slots> = DefineComponent<
  Props,
  {},
  {},
  {},
  {},
  {},
  {},
  Emits
> & { new (): { $slots: Slots } };

type Default = { default?: () => unknown };
type None = Record<never, never>;

export declare const TinyButton: Widget<
  {
    variant: { type: PropType<'solid' | 'outline' | 'plain'>; default: string };
    size: { type: PropType<'small' | 'medium' | 'large'>; default: string };
    disabled: Flag;
  },
  { click: (event: MouseEvent) => boolean },
  { default?: () => unknown; icon?: () => unknown }
>;
export declare const TinyField: Widget<
  { modelValue: Text; label: Text },
  { 'update:modelValue': (value: string) => boolean },
  None
>;
export declare const TinyCheck: Widget<
  { modelValue: Flag },
  { 'update:modelValue': (value: boolean) => boolean },
  Default
>;
export declare const TinyCard: Widget<
  None,
  None,
  { header?: () => unknown; default?: () => unknown; footer?: () => unknown }
>;
export declare const TinyTabs: Widget<
  { modelValue: { type: StringConstructor } },
  { 'update:modelValue': (value: string) => boolean },
  Default
>;
export declare const TinyTab: Widget<{ name: Text; label: Text }, None, Default>;
export declare const TinyList: Widget<
  { items: { type: PropType<string[]>; default: () => string[] } },
  None,
  { item?: (scope: { item: string; index: number }) => unknown }
>;
export declare const TinyDialog: Widget<
  { modelValue: Flag; title: Text },
  { 'update:modelValue': (value: boolean) => boolean },
  Default
>;
export declare const TinyFlyout: DefineComponent<None> & {
  new (): { $slots: Default; show: (event: Event) => void };
};
export declare const TinyMenu: Widget<{ label: Text }, None, Default>;
export declare const TinyCounter: Widget<
  { step: { type: NumberConstructor; default: number }; label: Text },
  { change: (count: number) => boolean },
  None
>;
export declare const TinyGroup: Widget<{ tone: Text }, None, Default>;
export declare const TinyBadge: Widget<None, None, Default>;
export declare const TinyDivider: FunctionalComponent<{ label?: string }>;
export declare const TinyNote: Widget<None, None, Default>;
export declare const TinySpectrum: Widget<None, None, None>;
export declare const TinyYears: Widget<None, None, None>;
export declare const TinyMeter: Widget<None, { gone: () => boolean }, None>;
