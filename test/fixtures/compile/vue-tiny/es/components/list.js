import {
  createElementBlock,
  createTextVNode,
  defineComponent,
  Fragment,
  openBlock,
  renderList,
  renderSlot,
  toDisplayString,
} from 'vue';

export const TinyList = /*@__PURE__*/ defineComponent({
  name: 'TinyList',
  props: { items: { type: Array, default: () => ['First', 'Second'] } },
  render(_ctx) {
    return (
      openBlock(),
      createElementBlock('ul', { class: 'tw-list' }, [
        (openBlock(true),
        createElementBlock(
          Fragment,
          null,
          renderList(
            _ctx.items,
            (item, index) => (
              openBlock(),
              createElementBlock('li', { key: item }, [
                renderSlot(_ctx.$slots, 'item', { item, index }, () => [
                  createTextVNode(toDisplayString(item), 1),
                ]),
              ])
            ),
          ),
          128,
        )),
      ])
    );
  },
});
