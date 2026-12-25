import assert from 'node:assert/strict';
import { test } from 'node:test';
import { type ComponentOptions, h, nextTick, ref } from 'vue';
import { appContext } from '../../../../client/vue/instance/app.ts';
import { type Instance, start, type Values } from '../../../../client/vue/instance/instance.ts';
import { optionsOf } from '../../../../client/vue/instance/options.ts';

const part = (options: object): ComponentOptions => options as ComponentOptions;
const run = (type: ComponentOptions, parent: Instance | null = null): Instance =>
  start(type, h(type), {}, parent, () => {});
const self = (inst: Instance): Values => inst.proxy as unknown as Values;

test('extends, then mixins, then the component are merged, later wins', () => {
  const log: string[] = [];
  const Base = part({
    shelf: 'low',
    props: ['base-width'],
    emits: ['open'],
    data: () => ({ one: 'base', two: 'base' }),
    methods: { say: () => 'base', keep: () => 'kept' },
    created: () => log.push('base'),
  });
  const Extra = part({
    props: { tone: String },
    emits: { close: null },
    data: () => ({ two: 'mixin' }),
    created: () => log.push('mixin'),
  });
  const Everywhere = part({ created: () => log.push('app') });
  const Own = part({
    extends: Base,
    mixins: [Extra, Extra],
    methods: { say: () => 'own' },
    created: () => log.push('own'),
  });
  appContext.mixins.push(Everywhere);
  try {
    const { props, emits, merged } = optionsOf(Own);
    assert.deepEqual(Object.keys(props), ['baseWidth', 'tone']);
    assert.deepEqual([...emits], ['open', 'close']);
    assert.equal((merged as unknown as Values).shelf, 'low');

    const inst = run(Own);
    assert.deepEqual(log, ['app', 'base', 'mixin', 'own']);
    assert.equal(self(inst).one, 'base');
    assert.equal(self(inst).two, 'mixin');
    assert.equal((self(inst).say as () => string)(), 'own');
    assert.equal((self(inst).keep as () => string)(), 'kept');
    assert.equal((self(inst).$options as Values).shelf, 'low');
  } finally {
    appContext.mixins.pop();
  }
});

test('created sees data, computed values and methods; the lifecycle options are kept', () => {
  const seen: unknown[] = [];
  const Own = part({
    data: () => ({ count: 2 }),
    methods: {
      twice(this: Values) {
        return (this.count as number) * 2;
      },
    },
    computed: {
      next(this: Values) {
        return (this.count as number) + 1;
      },
      half: {
        get(this: Values) {
          return (this.count as number) / 2;
        },
        set(this: Values, value: number) {
          this.count = value * 2;
        },
      },
    },
    beforeCreate(this: Values) {
      seen.push(this.count);
    },
    created(this: Values) {
      seen.push(this.count, this.next, (this.twice as () => number)());
    },
    mounted(this: Values) {
      seen.push('mounted', this.count);
    },
  });
  const inst = run(Own);
  assert.deepEqual(seen, [undefined, 2, 3, 4]);
  self(inst).half = 5;
  assert.equal(self(inst).count, 10);
  assert.equal(self(inst).next, 11);
  for (const hook of inst.hooks.m) hook();
  assert.deepEqual(seen.slice(4), ['mounted', 10]);
});

test('every form of inject reads what a parent provides', () => {
  const shared = ref('first');
  const mark = Symbol('mark');
  const Above = part({
    data: () => ({ name: 'above' }),
    provide(this: Values) {
      return { plain: this.name, shared, [mark]: 'marked' };
    },
  });
  const above = run(Above);
  const listed = run(part({ inject: ['plain', 'shared'] }), above);
  assert.equal(self(listed).plain, 'above');
  self(listed).shared = 'second';
  assert.equal(shared.value, 'second');

  const named = run(
    part({
      inject: {
        renamed: 'plain',
        symbol: { from: mark },
        missing: { default: 'none' },
        built: { from: 'nothing', default: () => 'made' },
        kept: { from: 'plain', default: 'unused' },
      },
    }),
    above,
  );
  assert.deepEqual(
    ['renamed', 'symbol', 'missing', 'built', 'kept'].map((key) => self(named)[key]),
    ['above', 'marked', 'none', 'made', 'above'],
  );
});

test('every form of watch hears its key', async () => {
  const log: string[] = [];
  const Own = part({
    data: () => ({ a: 0, b: 0, deep: { n: 0 }, list: { x: 0 } }),
    methods: {
      heard: (value: number) => log.push(`method ${value}`),
    },
    watch: {
      a: 'heard',
      b(this: Values, value: number) {
        log.push(`function ${value} ${this.a as number}`);
      },
      'deep.n': [
        { handler: 'heard', immediate: true },
        { handler: (value: number) => log.push(`object ${value}`) },
      ],
      list: { deep: true, handler: () => log.push('inside') },
    },
  });
  const inst = run(Own);
  assert.deepEqual(log.splice(0), ['method 0']);
  self(inst).a = 1;
  self(inst).b = 2;
  (self(inst).deep as { n: number }).n = 3;
  (self(inst).list as { x: number }).x = 4;
  await nextTick();
  assert.deepEqual(log.sort(), ['function 2 1', 'inside', 'method 1', 'method 3', 'object 3']);
});

test('this has the state and the $ names, takes writes, and expose narrows a ref', async () => {
  const log: unknown[] = [];
  const Own = part({
    props: { tone: { type: String, default: 'warm' } },
    setup: () => ({ own: ref(1) }),
    data: () => ({ count: 0 }),
    expose: ['count'],
  });
  const inst = run(Own);
  const proxy = self(inst);
  for (const name of ['own', 'count', 'tone', '$props', '$emit', '$options']) {
    assert.ok(name in proxy, name);
  }
  assert.ok(!('other' in proxy));
  assert.equal(proxy.toString, undefined);
  assert.equal(Reflect.get(inst.proxy, Symbol.unscopables), undefined);
  assert.equal((proxy.$data as Values).count, 0);
  assert.equal(proxy.$parent, null);

  const watchCount = proxy.$watch as (key: string, run: (value: number) => void) => () => void;
  watchCount('count', (value) => log.push(value));
  proxy.own = 2;
  proxy.count = 3;
  proxy.later = 'kept';
  await nextTick();
  assert.equal(inst.setupState.own, 2);
  assert.equal(inst.data.count, 3);
  assert.equal(inst.ctx.later, 'kept');
  assert.deepEqual(log, [3]);

  assert.equal(inst.exposed?.count, 3);
  assert.equal(inst.exposed?.tone, undefined);
});
