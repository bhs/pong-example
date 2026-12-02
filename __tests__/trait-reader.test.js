'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const { readTrait, dispatch, ORDER_FILE_ENV, MARK_HEADER_ENV } = require('../lib/trait-reader');

const TRAIT = { name: 'reader-test-trait', env: 'READER_TEST_TRAIT', default: 'a', options: ['a', 'b', 'c'] };

function orderFile(file, variant, state = 'ENABLED') {
  fs.writeFileSync(file, JSON.stringify({
    flags: { [TRAIT.name]: { state, variants: { a: 'a', b: 'b', c: 'c' }, defaultVariant: variant } },
  }));
}

describe('trait reader', () => {
  let dir;
  let clock;
  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'trait-reader-'));
    clock = 1000000;
    jest.spyOn(Date, 'now').mockImplementation(() => clock);
  });
  afterEach(() => jest.restoreAllMocks());

  test('falls back to the default, then the environment variable', () => {
    expect(readTrait(TRAIT, {})).toBe('a');
    expect(readTrait(TRAIT, { READER_TEST_TRAIT: ' B ' })).toBe('b');
    expect(readTrait(TRAIT, { READER_TEST_TRAIT: 'nope' })).toBe('a');
  });

  test('the order file wins over the environment variable', () => {
    const file = path.join(dir, 'flags.json');
    orderFile(file, 'c');
    expect(readTrait(TRAIT, { [ORDER_FILE_ENV]: file, READER_TEST_TRAIT: 'b' })).toBe('c');
  });

  test('a disabled flag or an unknown variant says nothing', () => {
    const file = path.join(dir, 'flags.json');
    orderFile(file, 'c', 'DISABLED');
    expect(readTrait(TRAIT, { [ORDER_FILE_ENV]: file, READER_TEST_TRAIT: 'b' })).toBe('b');
    orderFile(file, 'zzz');
    fs.utimesSync(file, 7, 7);
    clock += 5000;
    expect(readTrait(TRAIT, { [ORDER_FILE_ENV]: file })).toBe('a');
  });

  test('a changed order file is read again for each_use, at most once a second', () => {
    const file = path.join(dir, 'flags.json');
    const env = { [ORDER_FILE_ENV]: file };
    orderFile(file, 'b');
    fs.utimesSync(file, 1, 1);
    expect(readTrait(TRAIT, env)).toBe('b');
    orderFile(file, 'c');
    fs.utimesSync(file, 2, 2);
    clock += 100;
    expect(readTrait(TRAIT, env)).toBe('b');
    clock += 2000;
    expect(readTrait(TRAIT, env)).toBe('c');
  });

  test('process_start reads the order file once', () => {
    const file = path.join(dir, 'flags.json');
    const env = { [ORDER_FILE_ENV]: file };
    const trait = Object.assign({}, TRAIT, { takesEffect: 'process_start' });
    orderFile(file, 'b');
    expect(readTrait(trait, env)).toBe('b');
    orderFile(file, 'c');
    fs.utimesSync(file, 5, 5);
    clock += 5000;
    expect(readTrait(trait, env)).toBe('b');
  });

  test('a missing or malformed file keeps the last values and does not throw', () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const file = path.join(dir, 'flags.json');
    const env = { [ORDER_FILE_ENV]: file };
    expect(readTrait(TRAIT, env)).toBe('a');
    orderFile(file, 'c');
    clock += 2000;
    expect(readTrait(TRAIT, env)).toBe('c');
    fs.writeFileSync(file, '{ not json');
    fs.utimesSync(file, 9, 9);
    clock += 2000;
    expect(readTrait(TRAIT, env)).toBe('c');
    clock += 2000;
    expect(readTrait(TRAIT, env)).toBe('c');
    expect(warn).toHaveBeenCalledTimes(2);
  });

  test('an undeclared nested dispatch is an error under the tests', () => {
    const inner = Object.assign({}, TRAIT, { name: 'inner' });
    expect(() => dispatch(TRAIT, {}, () => dispatch(inner, {}, () => 1))).toThrow(/inner/);
    expect(dispatch(TRAIT, {}, () => dispatch(inner, {}, () => 1, 'reader-test-trait'))).toBe(1);
    expect(dispatch(TRAIT, {}, (v) => v)).toBe('a');
  });

  test("a request's mark wins for each_request, only when the header is named", () => {
    const trait = Object.assign({}, TRAIT, { takesEffect: 'each_request' });
    const file = path.join(dir, 'flags.json');
    orderFile(file, 'c');
    const request = { headers: { 'x-marks': 'other=b, reader-test-trait=b' } };
    const env = { [ORDER_FILE_ENV]: file };
    expect(readTrait(trait, env, request)).toBe('c');
    expect(readTrait(trait, Object.assign({ [MARK_HEADER_ENV]: 'X-Marks' }, env), request)).toBe('b');
    expect(readTrait(Object.assign({}, TRAIT), Object.assign({ [MARK_HEADER_ENV]: 'X-Marks' }, env), request)).toBe('c');
  });

  test('a missing, malformed or unknown mark says nothing', () => {
    const trait = Object.assign({}, TRAIT, { takesEffect: 'each_request' });
    const env = { [MARK_HEADER_ENV]: 'x-marks' };
    expect(readTrait(trait, env, undefined)).toBe('a');
    expect(readTrait(trait, env, { headers: {} })).toBe('a');
    expect(readTrait(trait, env, { headers: { 'x-marks': 'reader-test-trait=zzz' } })).toBe('a');
    expect(readTrait(trait, env, { headers: { 'x-marks': '%%%' } })).toBe('a');
  });
});
