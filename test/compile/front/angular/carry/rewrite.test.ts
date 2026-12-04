// A class of a package's script as a copy carries it: the framework's own static members left out,
// each field's first value handed to the runtime, and its constructor and hooks run one statement
// at a time, each losing what it may set when it fails. The class is invented.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  carriedClass,
  shapeOf,
} from '../../../../../src/compile/domain/front/angular/carry/rewrite.ts';
import { masked } from '../../../../../src/compile/domain/front/angular/carry/script.ts';

const CHILD = [
  'class TinyChild extends TinyParent {',
  '  _size = this._read();',
  '  static ɵfac = function() {};',
  '  constructor() {',
  '    const seed = inject(TINY_SEED);',
  '    super(seed);',
  '    this._label = seed.label;',
  '    this._grow();',
  '  }',
  '  ngOnInit() {',
  '    let start = this._size;',
  '    this._count = start * 2;',
  '  }',
  '  _grow() {',
  '    this._size += 1;',
  '    this._items.push(1);',
  '  }',
  '}',
].join('\n');

const carried = carriedClass(CHILD, [shapeOf(masked(CHILD))], true);

test("a field's first value is handed to the runtime, and the framework's own static member is left out", () => {
  assert.match(carried, /^ {2}_size = \$field\(this, "_size", \(\) => \(this\._read\(\)\)\);$/m);
  assert.doesNotMatch(carried, /ɵfac/);
});

test('a derived constructor keeps what stands up to its super call, then settles and steps the rest', () => {
  const lines = carried.split('\n').map((line) => line.trim());
  const at = lines.indexOf('super(seed);');
  assert.ok(at > 0, carried);
  assert.deepEqual(lines.slice(at - 1, at + 4), [
    'const seed = inject(TINY_SEED);',
    'super(seed);',
    '$settle(this);',
    '$step(); try { this._label = seed.label; } catch { $fail(); } finally { $done(this, ["_label"]); }',
    // What a method it calls sets is lost with it: an assignment and a list changed in place.
    '$step(); try { this._grow(); } catch { $fail(); } finally { $done(this, ["_items","_size"]); }',
  ]);
});

test("a hook's steps keep its names for the later steps, and it does not settle", () => {
  assert.match(
    carried,
    /\$step\(\); try \{ var start = this\._size; \} catch \{ \$fail\(\); \} finally \{ \$done\(this, \[\]\); \}/,
  );
  assert.match(carried, /\$done\(this, \["_count"\]\)/);
  assert.equal(carried.split('$settle(this);').length, 2, 'only the constructor settles');
  // A method that is no hook stays as written.
  assert.match(
    carried,
    /_grow\(\) \{\n {4}this\._size \+= 1;\n {4}this\._items\.push\(1\);\n {2}\}/,
  );
});
