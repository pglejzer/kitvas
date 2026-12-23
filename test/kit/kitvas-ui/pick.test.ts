import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  formatTime,
  hexToHsv,
  hsvToHex,
  inRange,
  minuteSteps,
  nextRating,
  parseColor,
  parseTime,
  partAt,
  ratingText,
  starFill,
  stepTime,
} from '../../../kits/kitvas-ui/tsx/shared/pick/pick.ts';

test('a typed time of any common shape settles to HH:MM', () => {
  assert.equal(parseTime('930'), '09:30');
  assert.equal(parseTime('9:30'), '09:30');
  assert.equal(parseTime('9.30 pm'), '21:30');
  assert.equal(parseTime('12 am'), '00:00');
  assert.equal(parseTime('12:15pm'), '12:15');
  assert.equal(parseTime('2105'), '21:05');
  assert.equal(parseTime('9'), '09:00');
});

test('a time that cannot be is refused', () => {
  assert.equal(parseTime('25:00'), null);
  assert.equal(parseTime('9:75'), null);
  assert.equal(parseTime('13 pm'), null);
  assert.equal(parseTime('noon'), null);
});

test('a time shows on a 24 or a 12 hour clock', () => {
  assert.equal(formatTime('21:05', 24), '21:05');
  assert.equal(formatTime('21:05', 12), '9:05 PM');
  assert.equal(formatTime('00:30', 12), '12:30 AM');
  assert.equal(formatTime('12:00', 12), '12:00 PM');
});

test('the caret picks the hour or the minute', () => {
  assert.equal(partAt('09:30', 1), 'hour');
  assert.equal(partAt('09:30', 2), 'hour');
  assert.equal(partAt('09:30', 4), 'minute');
  assert.equal(partAt('930', 3), 'hour');
});

test('an arrow steps a part, wraps the day and stays inside min and max', () => {
  assert.equal(stepTime('09:30', 'hour', 1, 15), '10:30');
  assert.equal(stepTime('09:30', 'minute', 1, 15), '09:45');
  assert.equal(stepTime('23:45', 'minute', 1, 15), '00:00');
  assert.equal(stepTime('00:00', 'hour', -1, 15), '23:00');
  assert.equal(stepTime('09:30', 'hour', -1, 15, '09:00', '17:00'), '09:00');
  assert.equal(stepTime('16:45', 'minute', 1, 15, '09:00', '17:00'), '17:00');
  assert.equal(stepTime('17:00', 'minute', 1, 15, '09:00', '17:00'), '17:00');
});

test('a range holds its ends and the minute column follows the step', () => {
  assert.equal(inRange(540, '09:00', '17:00'), true);
  assert.equal(inRange(539, '09:00', '17:00'), false);
  assert.equal(inRange(1020, '09:00'), true);
  assert.deepEqual(minuteSteps(15), [0, 15, 30, 45]);
  assert.equal(minuteSteps(1).length, 60);
});

test('a star fills by tenths from a value', () => {
  assert.equal(starFill(4.3, 0), 1);
  assert.equal(starFill(4.3, 4), 0.3);
  assert.equal(starFill(4.3, 3), 1);
  assert.equal(starFill(0, 0), 0);
  assert.equal(starFill(3.46, 3), 0.5);
});

test('the rating says its value out of the most', () => {
  assert.equal(ratingText(4.3, 5), '4.3 of 5');
  assert.equal(ratingText(4, 5), '4 of 5');
});

test('an arrow moves a rating between one and the most', () => {
  assert.equal(nextRating(0, 'ArrowRight', 5), 1);
  assert.equal(nextRating(0, 'ArrowLeft', 5), 1);
  assert.equal(nextRating(5, 'ArrowUp', 5), 5);
  assert.equal(nextRating(3, 'ArrowDown', 5), 2);
  assert.equal(nextRating(3, 'Enter', 5), null);
});

test('a colour typed in any common shape settles to #rrggbb', () => {
  assert.equal(parseColor('#abc'), '#aabbcc');
  assert.equal(parseColor('ABC'), '#aabbcc');
  assert.equal(parseColor('#1A2b3C'), '#1a2b3c');
  assert.equal(parseColor('1a2b3c'), '#1a2b3c');
  assert.equal(parseColor('rgb(1, 2, 3)'), '#010203');
  assert.equal(parseColor('rgb(1,2,300)'), null);
  assert.equal(parseColor('#abcd'), null);
  assert.equal(parseColor('teal'), null);
});

test('a colour goes to hue, saturation, brightness and back', () => {
  assert.deepEqual(hexToHsv('#ff0000'), [0, 100, 100]);
  assert.deepEqual(hexToHsv('#00ff00'), [120, 100, 100]);
  assert.deepEqual(hexToHsv('#0000ff'), [240, 100, 100]);
  assert.deepEqual(hexToHsv('#000000'), [0, 0, 0]);
  assert.deepEqual(hexToHsv('#ffffff'), [0, 0, 100]);
  assert.equal(hsvToHex([0, 100, 100]), '#ff0000');
  assert.equal(hsvToHex([120, 100, 100]), '#00ff00');
  assert.equal(hsvToHex([200, 0, 50]), '#808080');
  assert.deepEqual(hexToHsv('#336699'), [210, 67, 60]);
});
