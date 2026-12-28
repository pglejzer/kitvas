import {
  createElementBlock,
  createElementVNode,
  defineComponent,
  Fragment,
  openBlock,
  renderList,
  renderSlot,
  toDisplayString,
} from 'vue';

export const TinyTab = /*@__PURE__*/ defineComponent({
  name: 'TinyTab',
  props: {
    name: { type: String, default: 'tab' },
    label: { type: String, default: 'Tab' },
  },
  render(_ctx) {
    return (
      openBlock(),
      createElementBlock('div', { role: 'tabpanel' }, [renderSlot(_ctx.$slots, 'default')])
    );
  },
});

/** The tabs among what a slot gave, those of a list in it too. */
const tabsOf = (nodes) =>
  nodes.flatMap((node) => {
    if (node.type === Fragment) return tabsOf(node.children);
    return node.type === TinyTab ? [node] : [];
  });

export const TinyTabs = /*@__PURE__*/ defineComponent({
  name: 'TinyTabs',
  props: { modelValue: String },
  emits: ['update:modelValue'],
  setup(__props, { slots, emit }) {
    return () => {
      const tabs = tabsOf(slots.default?.() ?? []);
      const on = __props.modelValue ?? tabs[0]?.props.name;
      return (
        openBlock(),
        createElementBlock('div', { class: 'tw-tabs' }, [
          createElementVNode('div', { role: 'tablist' }, [
            (openBlock(true),
            createElementBlock(
              Fragment,
              null,
              renderList(
                tabs,
                (tab) => (
                  openBlock(),
                  createElementBlock(
                    'button',
                    {
                      key: tab.props.name,
                      type: 'button',
                      role: 'tab',
                      'aria-selected': tab.props.name === on,
                      onClick: () => emit('update:modelValue', tab.props.name),
                    },
                    toDisplayString(tab.props.label),
                    9,
                    ['aria-selected', 'onClick'],
                  )
                ),
              ),
              128,
            )),
          ]),
          ...tabs.filter((tab) => tab.props.name === on),
        ])
      );
    };
  },
});
