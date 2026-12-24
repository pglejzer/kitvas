import {
  createBlock,
  createCommentVNode,
  createElementBlock,
  createElementVNode,
  defineComponent,
  onMounted,
  onUnmounted,
  openBlock,
  ref,
  renderSlot,
  Teleport,
} from 'vue';

/** A panel no prop opens: a page calls its `show` with the event of a click; a resize closes it. */
export const TinyFlyout = /*@__PURE__*/ defineComponent({
  name: 'TinyFlyout',
  setup(_props, { expose }) {
    const open = ref(false);
    const top = ref(0);
    expose({
      show(event) {
        top.value = event.currentTarget.getBoundingClientRect().bottom;
        open.value = true;
      },
    });
    const close = () => {
      open.value = false;
    };
    onMounted(() => window.addEventListener('resize', close));
    onUnmounted(() => window.removeEventListener('resize', close));
    return (_ctx) => (
      openBlock(),
      createBlock(Teleport, { to: 'body' }, [
        open.value
          ? (openBlock(),
            createElementBlock(
              'div',
              { key: 0, class: 'tw-flyout', style: { top: `${top.value}px` } },
              [
                renderSlot(_ctx.$slots, 'default'),
                createElementVNode('button', { type: 'button', class: 'tw-flyout__more' }, 'More'),
              ],
              4,
            ))
          : createCommentVNode('v-if', true),
      ])
    );
  },
});
