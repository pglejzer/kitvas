import {
  createCommentVNode,
  createElementBlock,
  createElementVNode,
  defineComponent,
  normalizeClass,
  openBlock,
  renderSlot,
} from 'vue';

export const TinyButton = /*@__PURE__*/ defineComponent({
  name: 'TinyButton',
  props: {
    variant: { type: String, default: 'solid' },
    size: { type: String, default: 'medium' },
    disabled: Boolean,
  },
  emits: ['click'],
  setup(__props, { emit }) {
    return (_ctx, _cache) => (
      openBlock(),
      createElementBlock(
        'button',
        {
          type: 'button',
          class: normalizeClass([
            'tw-button',
            `tw-button--${__props.variant}`,
            `tw-button--${__props.size}`,
          ]),
          disabled: __props.disabled,
          onClick: _cache[0] || (_cache[0] = ($event) => emit('click', $event)),
        },
        [
          _ctx.$slots.icon
            ? (openBlock(),
              createElementBlock('span', { key: 0, class: 'tw-button__icon' }, [
                renderSlot(_ctx.$slots, 'icon'),
              ]))
            : createCommentVNode('v-if', true),
          createElementVNode('span', null, [renderSlot(_ctx.$slots, 'default')]),
        ],
        10,
        ['disabled'],
      )
    );
  },
});
