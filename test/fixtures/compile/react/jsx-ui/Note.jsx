/**
 * A note in a shade.
 * @param {{ shade: 'light' | 'dark', label: string }} props
 */
export function Note(props) {
  return <p data-shade={props.shade}>{props.label}</p>;
}
