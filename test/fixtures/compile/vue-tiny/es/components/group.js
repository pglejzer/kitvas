import {
  computed,
  createElementBlock,
  defineComponent,
  inject,
  openBlock,
  provide,
  renderSlot,
  unref,
} from 'vue';

export const TinyGroup = /*@__PURE__*/ defineComponent({
  name: 'TinyGroup',
  props: { tone: { type: String, default: 'calm' } },
  setup(__props) {
    provide(
      'tiny-tone',
      computed(() => __props.tone),
    );
    return (_ctx) => (
      openBlock(),
      createElementBlock('div', { class: 'tw-group' }, [renderSlot(_ctx.$slots, 'default')])
    );
  },
});

export const TinyBadge = /*@__PURE__*/ defineComponent({
  name: 'TinyBadge',
  setup() {
    const tone = inject('tiny-tone', 'none');
    const theme = inject('tiny-theme', 'none');
    return (_ctx) => (
      openBlock(),
      createElementBlock(
        'span',
        { class: 'tw-badge', 'data-tone': unref(tone), 'data-theme': theme },
        [renderSlot(_ctx.$slots, 'default')],
        8,
        ['data-tone', 'data-theme'],
      )
    );
  },
});
