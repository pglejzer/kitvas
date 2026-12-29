// Just enough of a document for the studio's confirm dialog (`client/studio/trash/confirm.ts`).

export class FakeNode {
  className = '';
  textContent = '';
  type = '';
  id = '';
  checked = false;
  returnValue = '';
  readonly tag: string;
  readonly children: (FakeNode | string)[] = [];
  readonly listeners = new Map<string, (event: unknown) => void>();

  constructor(tag: string) {
    this.tag = tag;
  }

  append(...nodes: (FakeNode | string)[]): void {
    this.children.push(...nodes);
  }

  addEventListener(type: string, listener: (event: unknown) => void): void {
    this.listeners.set(type, listener);
  }

  fire(type: string): void {
    this.listeners.get(type)?.({ target: null });
  }

  close(value: string): void {
    this.returnValue = value;
    this.fire('close');
  }

  setAttribute(): void {}
  showModal(): void {}
  remove(): void {}
  focus(): void {}

  /** The elements under this one, this one first. */
  all(): FakeNode[] {
    return [this, ...this.children.flatMap((one) => (typeof one === 'string' ? [] : one.all()))];
  }
}

/** Puts the fake document in place; `restore` takes it away. */
export function fakeDialogPage(): { dialog(): FakeNode | undefined; restore(): void } {
  const saved = { document: globalThis.document, HTMLElement: globalThis.HTMLElement };
  const body = new FakeNode('body');
  Object.assign(globalThis, {
    document: { activeElement: null, body, createElement: (tag: string) => new FakeNode(tag) },
    HTMLElement: class {},
  });
  return {
    dialog: () => body.all().findLast((node) => node.tag === 'dialog'),
    restore: () => void Object.assign(globalThis, saved),
  };
}
