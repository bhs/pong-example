'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const { ORDER_FILE_ENV, readTrait, dispatch } = require('../lib/trait-reader');

const trait = (extra) => Object.assign({
  name: 'reader-test-trait', env: 'READER_TEST_TRAIT', default: 'a', options: ['a', 'b', 'c'], takesEffect: 'each_use',
}, extra);

function orderFile(dir, flags) {
  const file = path.join(dir, 'flags.json');
  fs.writeFileSync(file, JSON.stringify({ flags }));
  return file;
}
const flag = (variant, state = 'ENABLED') => ({
  'reader-test-trait': { state, variants: { a: 'a', b: 'b', c: 'c' }, defaultVariant: variant },
});

describe('trait reader', () => {
  let dir;
  beforeEach(() => { dir = fs.mkdtempSync(path.join(os.tmpdir(), 'trait-')); });

  test('falls back to the default, then the variable, then the order file', () => {
    expect(readTrait(trait(), {})).toBe('a');
    expect(readTrait(trait(), { READER_TEST_TRAIT: 'b' })).toBe('b');
    expect(readTrait(trait(), { READER_TEST_TRAIT: 'zzz' })).toBe('a');
    const file = orderFile(dir, flag('c'));
    expect(readTrait(trait(), { READER_TEST_TRAIT: 'b', [ORDER_FILE_ENV]: file })).toBe('c');
  });

  test('a disabled flag or an unknown variant says nothing', () => {
    const off = orderFile(dir, flag('c', 'DISABLED'));
    expect(readTrait(trait(), { READER_TEST_TRAIT: 'b', [ORDER_FILE_ENV]: off })).toBe('b');
    const unknown = orderFile(dir, flag('zzz'));
    expect(readTrait(trait(), { READER_TEST_TRAIT: 'b', [ORDER_FILE_ENV]: unknown })).toBe('b');
  });

  test('a missing or malformed file never fails a call', () => {
    const spy = jest.spyOn(console, 'error').mockImplementation(() => {});
    expect(readTrait(trait(), { [ORDER_FILE_ENV]: path.join(dir, 'nope.json') })).toBe('a');
    const bad = path.join(dir, 'bad.json');
    fs.writeFileSync(bad, '{not json');
    expect(readTrait(trait(), { READER_TEST_TRAIT: 'b', [ORDER_FILE_ENV]: bad })).toBe('b');
    spy.mockRestore();
  });

  test('an each_use trait re-reads a changed file', () => {
    const realNow = Date.now;
    let now = 1e12;
    Date.now = () => now;
    try {
      const file = orderFile(dir, flag('b'));
      const env = { [ORDER_FILE_ENV]: file };
      expect(readTrait(trait(), env)).toBe('b');
      fs.writeFileSync(file, JSON.stringify({ flags: flag('c') }));
      fs.utimesSync(file, new Date(now + 5000), new Date(now + 5000));
      now += 1500;
      expect(readTrait(trait(), env)).toBe('c');
    } finally {
      Date.now = realNow;
    }
  });

  test('an undeclared nested dispatch is an error under the tests', () => {
    const inner = trait({ name: 'inner' });
    expect(() => dispatch(trait(), {}, () => dispatch(inner, {}, () => 1))).toThrow(/inner/);
    expect(dispatch(trait(), {}, () => dispatch(inner, {}, () => 1, 'reader-test-trait'))).toBe(1);
    expect(dispatch(trait(), {}, (v) => v)).toBe('a');
  });
});
