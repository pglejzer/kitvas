import {
  createElementBlock,
  defineComponent,
  onMounted,
  onUnmounted,
  openBlock,
  ref,
  toDisplayString,
} from 'vue';

export const TinyMeter = /*@__PURE__*/ defineComponent({
  name: 'TinyMeter',
  emits: ['gone'],
  setup(__props, { emit }) {
    const box = ref(null);
    const width = ref(0);
    onMounted(() => {
      width.value = box.value.offsetWidth;
    });
    onUnmounted(() => emit('gone'));
    return () => (
      openBlock(),
      createElementBlock(
        'div',
        { ref_key: 'box', ref: box, class: 'tw-meter' },
        `${toDisplayString(width.value)}px`,
        513,
      )
    );
  },
});
