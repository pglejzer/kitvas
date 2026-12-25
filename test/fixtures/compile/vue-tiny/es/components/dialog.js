import {
  createBlock,
  createCommentVNode,
  createElementBlock,
  createElementVNode,
  createVNode,
  defineComponent,
  openBlock,
  renderSlot,
  Teleport,
  Transition,
  toDisplayString,
  withCtx,
} from 'vue';

export const TinyDialog = /*@__PURE__*/ defineComponent({
  name: 'TinyDialog',
  props: {
    modelValue: Boolean,
    title: { type: String, default: 'Dialog' },
  },
  emits: ['update:modelValue'],
  setup(__props, { emit }) {
    return (_ctx, _cache) => (
      openBlock(),
      createBlock(Teleport, { to: 'body' }, [
        createVNode(Transition, { name: 'tw-fade' }, {
          default: withCtx(() => [
            __props.modelValue
              ? (openBlock(),
                createElementBlock(
                  'div',
                  { key: 0, class: 'tw-dialog', role: 'dialog', 'aria-label': __props.title },
                  [
                    createElementVNode('h2', null, toDisplayString(__props.title), 1),
                    renderSlot(_ctx.$slots, 'default'),
                    createElementVNode(
                      'button',
                      {
                        type: 'button',
                        class: 'tw-dialog__close',
                        onClick:
                          _cache[0] || (_cache[0] = () => emit('update:modelValue', false)),
                      },
                      'Close',
                    ),
                  ],
                  8,
                  ['aria-label'],
                ))
              : createCommentVNode('v-if', true),
          ]),
          _: 3,
        }),
      ])
    );
  },
});
