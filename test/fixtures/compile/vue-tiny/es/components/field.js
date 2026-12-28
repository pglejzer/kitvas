import {
  createElementBlock,
  createElementVNode,
  defineComponent,
  openBlock,
  toDisplayString,
  vModelText,
  withDirectives,
} from 'vue';

export const TinyField = /*@__PURE__*/ defineComponent({
  name: 'TinyField',
  props: {
    modelValue: { type: String, default: '' },
    label: { type: String, default: 'Label' },
  },
  emits: ['update:modelValue'],
  setup(__props, { emit }) {
    return (_ctx, _cache) => (
      openBlock(),
      createElementBlock('label', { class: 'tw-field' }, [
        createElementVNode('span', null, toDisplayString(__props.label), 1),
        withDirectives(
          createElementVNode(
            'input',
            {
              type: 'text',
              'onUpdate:modelValue':
                _cache[0] || (_cache[0] = ($event) => emit('update:modelValue', $event)),
            },
            null,
            512,
          ),
          [[vModelText, __props.modelValue]],
        ),
        createElementVNode(
          'span',
          { class: 'tw-field__echo' },
          toDisplayString(__props.modelValue),
          1,
        ),
      ])
    );
  },
});
