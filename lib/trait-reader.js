'use strict';

/**
 * lib/trait-reader.js — the one place a Trait's chosen option is looked up.
 *
 * A dispatch asks readTrait() for its Trait's value, by the Trait's name, its
 * environment variable, its options and its default. The first of these wins:
 *
 *   1. the order file, when ORDER_FILE_ENV names one: a JSON file in flagd's
 *      flag-definition format. The flag keyed by the Trait's name chooses when
 *      its state is ENABLED and its defaultVariant is one of the options;
 *   2. the Trait's own environment variable, when it holds one of the options;
 *   3. the default written in the dispatch.
 *
 * For a Trait that takes effect at each use, the order file's modification
 * time is looked at at most once a second and the file is read again when it
 * changed, so a changed file reaches the running program with no restart.
 * Nothing is kept above this module: callers ask every time. For a Trait that
 * takes effect at process start, the file is read once. A file that is
 * missing, unreadable or malformed never fails the caller: the last values
 * read are kept (none, at first) and the problem is logged once.
 *
 * dispatch() also keeps track of which dispatch is open; one entered inside
 * another it does not name as its parent is an error under the project's own
 * tests (jest) and is logged elsewhere.
 */

const fs = require('fs');

const ORDER_FILE_ENV = 'FLAGD_OFFLINE_FLAG_SOURCE_PATH';
const RECHECK_MS = 1000;

// path -> { mtimeMs, checkedAt, flags, warned }
const files = new Map();

function normalise(value) {
  return String(value == null ? '' : value).trim().toLowerCase();
}

function warnOnce(entry, path, err) {
  if (entry.warned) return;
  entry.warned = true;
  console.warn(`trait reader: cannot use order file ${path}: ${err && err.message ? err.message : err}`);
}

function refresh(path, eachUse) {
  let entry = files.get(path);
  if (!entry) {
    entry = { mtimeMs: null, checkedAt: null, flags: null, warned: false };
    files.set(path, entry);
  }
  const now = Date.now();
  if (entry.checkedAt !== null && (!eachUse || now - entry.checkedAt < RECHECK_MS)) return entry;
  entry.checkedAt = now;
  try {
    const mtimeMs = fs.statSync(path).mtimeMs;
    if (entry.flags !== null && mtimeMs === entry.mtimeMs) return entry;
    const parsed = JSON.parse(fs.readFileSync(path, 'utf8'));
    if (!parsed || typeof parsed !== 'object' || !parsed.flags || typeof parsed.flags !== 'object') {
      throw new Error('no "flags" object');
    }
    entry.flags = parsed.flags;
    entry.mtimeMs = mtimeMs;
    entry.warned = false;
  } catch (err) {
    warnOnce(entry, path, err);
  }
  return entry;
}

/**
 * readTrait({ name, env, default, options, takesEffect }, environment)
 *
 * name         the Trait's name (the flag's key in the order file)
 * env          the Trait's own environment variable
 * default      the option taken when nothing chooses
 * options      the option values built into the code
 * takesEffect  'each_use' (default) or 'process_start'
 */
function readTrait(trait, environment = process.env) {
  const orderFile = environment[ORDER_FILE_ENV];
  if (orderFile) {
    const entry = refresh(orderFile, trait.takesEffect !== 'process_start');
    const flag = entry.flags && entry.flags[trait.name];
    if (flag && flag.state === 'ENABLED') {
      const chosen = normalise(flag.defaultVariant);
      if (trait.options.includes(chosen)) return chosen;
    }
  }
  const fromEnv = normalise(environment[trait.env]);
  if (trait.options.includes(fromEnv)) return fromEnv;
  return trait.default;
}

const open = [];   // names of the dispatches currently running

function underTests() {
  return process.env.JEST_WORKER_ID !== undefined || process.env.NODE_ENV === 'test';
}

/**
 * Ask for the Trait's value and call run(value). `parent` names the Trait this
 * one exists only within, if any.
 */
function dispatch(trait, environ, run, parent) {
  const outer = open[open.length - 1];
  if (outer !== undefined && outer !== parent) {
    const message = `dispatch ${trait.name} entered inside ${outer} without declaring it as its parent`;
    if (underTests()) throw new Error(message);
    console.error(message);
  }
  open.push(trait.name);
  try {
    return run(readTrait(trait, environ));
  } finally {
    open.pop();
  }
}

module.exports = { readTrait, dispatch, ORDER_FILE_ENV };
