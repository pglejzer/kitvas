import {
  createElementBlock,
  createElementVNode,
  defineComponent,
  mergeProps,
  openBlock,
  renderSlot,
  unref,
  useAttrs,
} from 'vue';

export const TinyNote = /*@__PURE__*/ defineComponent({
  name: 'TinyNote',
  inheritAttrs: false,
  setup() {
    const attrs = useAttrs();
    return (_ctx) => (
      openBlock(),
      createElementBlock('div', { class: 'tw-note' }, [
        createElementVNode(
          'p',
          mergeProps({ class: 'tw-note__body' }, unref(attrs)),
          [renderSlot(_ctx.$slots, 'default')],
          16,
        ),
      ])
    );
  },
});
