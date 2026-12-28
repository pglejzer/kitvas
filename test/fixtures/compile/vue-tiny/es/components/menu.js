import {
  createElementBlock,
  createElementVNode,
  defineComponent,
  openBlock,
  ref,
  renderSlot,
  toDisplayString,
  vShow,
  withDirectives,
} from 'vue';

export const TinyMenu = /*@__PURE__*/ defineComponent({
  name: 'TinyMenu',
  props: { label: { type: String, default: 'Menu' } },
  setup(__props) {
    const open = ref(false);
    return (_ctx, _cache) => (
      openBlock(),
      createElementBlock('div', { class: 'tw-menu' }, [
        createElementVNode(
          'button',
          {
            type: 'button',
            'aria-expanded': open.value,
            onClick: _cache[0] || (_cache[0] = () => (open.value = !open.value)),
          },
          toDisplayString(__props.label),
          9,
          ['aria-expanded'],
        ),
        withDirectives(
          createElementVNode('ul', null, [renderSlot(_ctx.$slots, 'default')], 512),
          [[vShow, open.value]],
        ),
      ])
    );
  },
});
