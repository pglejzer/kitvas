import {
  createCommentVNode,
  createElementBlock,
  createElementVNode,
  defineComponent,
  openBlock,
  renderSlot,
} from 'vue';

export const TinyCard = /*@__PURE__*/ defineComponent({
  name: 'TinyCard',
  render(_ctx) {
    return (
      openBlock(),
      createElementBlock('section', { class: 'tw-card' }, [
        _ctx.$slots.header
          ? (openBlock(),
            createElementBlock('header', { key: 0 }, [renderSlot(_ctx.$slots, 'header')]))
          : createCommentVNode('v-if', true),
        createElementVNode('div', { class: 'tw-card__body' }, [renderSlot(_ctx.$slots, 'default')]),
        _ctx.$slots.footer
          ? (openBlock(),
            createElementBlock('footer', { key: 1 }, [renderSlot(_ctx.$slots, 'footer')]))
          : createCommentVNode('v-if', true),
      ])
    );
  },
});
