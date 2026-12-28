import { createElementBlock, defineComponent, h, onMounted, openBlock, ref } from 'vue';

const YEARS = Array.from({ length: 30 }, (_, at) => String(2000 + at));

/** It scrolls to its last year once it is on the page: its markup says nothing of it. */
export const TinyYears = /*@__PURE__*/ defineComponent({
  name: 'TinyYears',
  setup() {
    const list = ref(null);
    onMounted(() => {
      list.value.scrollTop = list.value.scrollHeight;
    });
    const rows = YEARS.map((year) => h('li', { key: year }, year));
    return () => (openBlock(), createElementBlock('ul', { ref: list, class: 'tw-years' }, rows, 512));
  },
});
