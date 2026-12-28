import { createElementBlock, createElementVNode, defineComponent, openBlock, toDisplayString } from 'vue';

const stepped = { props: { step: { type: Number, default: 1 } } };

const counted = {
  props: { label: { type: String, default: 'Count' } },
  data() {
    return { changes: 0 };
  },
};

export const TinyCounter = /*@__PURE__*/ defineComponent({
  name: 'TinyCounter',
  extends: stepped,
  mixins: [counted],
  emits: ['change'],
  data() {
    return { count: 0 };
  },
  computed: {
    text() {
      return `${this.label}: ${this.count}`;
    },
  },
  watch: {
    count(next) {
      this.changes += 1;
      this.$emit('change', next);
    },
  },
  methods: {
    add() {
      this.count += this.step;
    },
  },
  render(_ctx) {
    return (
      openBlock(),
      createElementBlock('div', { class: 'tw-counter' }, [
        createElementVNode('output', null, toDisplayString(_ctx.text), 1),
        createElementVNode('span', null, toDisplayString(_ctx.changes), 1),
        createElementVNode('button', { type: 'button', onClick: _ctx.add }, 'Add', 8, ['onClick']),
      ])
    );
  },
});
