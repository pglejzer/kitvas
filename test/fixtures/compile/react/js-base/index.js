import { Component, createElement } from 'react';

/** What the package's components extend: it draws nothing itself. */
export class JsBase extends Component {
  focusFirst() {
    this.first?.focus();
  }
}

export class JsPanel extends JsBase {
  render() {
    return createElement('section', null, this.props.title);
  }
}

/** Its parent class draws. */
export class JsWide extends JsPanel {
  widen() {
    this.wide = true;
  }
}

export function JsNote(props) {
  return createElement('p', null, props.text);
}
