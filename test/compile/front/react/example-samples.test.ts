// The samples an example writes for what no words fit: a style's colour, an image, a tag. Every name
// is invented.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { describeReact } from '../../../../src/compile/domain/front/react/describe.ts';
import { SRC_SAMPLE } from '../../../../src/compile/domain/front/react/values.ts';
import type { PropFacts, TypeFacts } from '../../../../src/compile/ports/types.ts';
import { exported, NPM_SOURCE, prop, readOf, typeFacts } from '../../fixtures/react-facts.ts';

const TEXT = typeFacts({ kinds: ['string'] });
const required = (name: string, type: TypeFacts) => prop(name, { optional: false, type });

/** A component `Box` with these props. */
const box = (props: PropFacts[]) =>
  describeReact(readOf([exported('Box', { signatures: [props] })]), NPM_SOURCE).components[0];
const boxCode = (props: PropFacts[]) => box(props)?.example?.code;

test('style: a prop that takes a style is the colour sample; a record of them is one entry', () => {
  const style = typeFacts({ kinds: ['object'], takesEmpty: true, takesStyle: true });
  assert.equal(boxCode([required('rules', style)]), '<Box rules={{ color: "#ccc" }} />');
  const record = (item: TypeFacts) => typeFacts({ kinds: ['object'], takesEmpty: true, item });
  assert.equal(
    boxCode([required('styles', record(style))]),
    '<Box styles={{ id: { color: "#ccc" } }} />',
  );
  // An object of its own members that takes a style too, in a union with a function.
  const series = typeFacts({ kinds: ['callable', 'object'], takesEmpty: true, takesStyle: true });
  assert.equal(
    boxCode([required('config', record(series))]),
    '<Box config={{ id: { color: "#ccc" } }} />',
  );
});

test('image: src and alt stay kit props of a component with the attributes of an image, and of no other', () => {
  const attribute = (name: string, declaredBy: string) =>
    prop(name, { type: TEXT, fromReact: true, declaredBy: [declaredBy] });
  const propsOf = (declaredBy: string) =>
    box(['alt', 'src', 'width'].map((name) => attribute(name, declaredBy)))?.props.map(
      (p) => p.name,
    );
  assert.deepEqual(propsOf('ImgHTMLAttributes'), ['alt', 'src']);
  assert.deepEqual(propsOf('ScriptHTMLAttributes'), []);
  // A required one keeps the sample.
  const src = { ...attribute('src', 'ImgHTMLAttributes'), optional: false };
  assert.equal(boxCode([src]), `<Box src="${SRC_SAMPLE}" />`);
});

test('a string that names a class, or what classes begin with, is one word a selector can hold', () => {
  const names = ['className', 'contentClass', 'prefixCls', 'iconPrefix', 'prefix'];
  assert.equal(
    boxCode(names.map((name) => required(name, TEXT))),
    '<Box className="class-name" contentClass="content-class" prefixCls="prefix-cls" iconPrefix="icon-prefix" prefix="prefix" />',
  );
});

test('a string named `tag` is the name of an element the page knows', () => {
  assert.equal(boxCode([required('tag', TEXT)]), '<Box tag="div" />');
});

test('image: a string whose name ends in Src is the sample too, in an item of a list', () => {
  const members = [required('name', TEXT), required('photoSrc', TEXT)];
  const people = typeFacts({ kinds: ['array'], item: typeFacts({ kinds: ['object'], members }) });
  assert.equal(
    boxCode([required('people', people)]),
    `<Box people={[{ name: "name", photoSrc: "${SRC_SAMPLE}" }]} />`,
  );
});

test('a function that gives back a function gives one that does nothing', () => {
  const watching = typeFacts({ kinds: ['callable'], returns: ['callable'] });
  assert.equal(boxCode([required('watch', watching)]), '<Box watch={() => () => {}} />');
});
