import {
  createElementBlock,
  createElementVNode,
  defineComponent,
  openBlock,
  renderSlot,
  toDisplayString,
  vModelCheckbox,
  withDirectives,
} from 'vue';

export const TinyCheck = /*@__PURE__*/ defineComponent({
  name: 'TinyCheck',
  props: { modelValue: Boolean },
  emits: ['update:modelValue'],
  setup(__props, { emit }) {
    return (_ctx, _cache) => (
      openBlock(),
      createElementBlock('label', { class: 'tw-check' }, [
        withDirectives(
          createElementVNode(
            'input',
            {
              type: 'checkbox',
              'onUpdate:modelValue':
                _cache[0] || (_cache[0] = ($event) => emit('update:modelValue', $event)),
            },
            null,
            512,
          ),
          [[vModelCheckbox, __props.modelValue]],
        ),
        renderSlot(_ctx.$slots, 'default'),
        createElementVNode(
          'span',
          { class: 'tw-check__state' },
          toDisplayString(__props.modelValue ? 'on' : 'off'),
          1,
        ),
        // The classes of an icon font the package leaves to the application.
        createElementVNode('i', { class: 'glyph glyph-mark', 'aria-hidden': 'true' }),
      ])
    );
  },
});
