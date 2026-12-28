import { createElementVNode, toDisplayString } from 'vue';

export function TinyDivider(props) {
  return createElementVNode(
    'div',
    { class: 'tw-divider', role: 'separator' },
    toDisplayString(props.label ?? 'Divider'),
    1,
  );
}
TinyDivider.props = ['label'];
