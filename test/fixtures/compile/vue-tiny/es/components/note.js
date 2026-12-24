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

/** The component's own sheet, which only its code puts in the page. */
function writeSheet() {
  if (document.getElementById('tw-note') !== null) return;
  const sheet = document.createElement('style');
  sheet.id = 'tw-note';
  sheet.textContent = '.tw-note{border-left:3px solid #334;padding:4px 8px}';
  document.head.append(sheet);
}

export const TinyNote = /*@__PURE__*/ defineComponent({
  name: 'TinyNote',
  inheritAttrs: false,
  setup() {
    writeSheet();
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
