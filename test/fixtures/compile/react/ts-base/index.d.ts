import * as React from 'react';

/** What the package's components extend: it draws nothing itself. */
export declare class TsBase<P = object> extends React.Component<P> {
  protected focusFirst(): void;
}

export declare class TsPanel extends TsBase<{ title?: string }> {
  render(): React.ReactNode;
}

/** Its parent class draws. */
export declare class TsWide extends TsPanel {
  protected widen(): void;
}

export declare function TsNote(props: { text?: string }): React.ReactElement;
