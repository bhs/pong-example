'use strict';

/**
 * lib/trait-reader.js — the one place a Trait's value is worked out.
 *
 * Every dispatch asks here, by the Trait's name, its variable, its options and
 * its default. The first of these that names one of the options wins:
 *   1. the order file, when ORDER_FILE_ENV names one: a JSON file in flagd's
 *      flag-definition format,
 *        {"flags": {"<name>": {"state": "ENABLED", "variants": {...}, "defaultVariant": "<option>"}}}
 *      (the flag counts when its state is ENABLED and defaultVariant is an option);
 *   2. the Trait's own environment variable;
 *   3. the default written in the code.
 *
 * A Trait that takes effect at each use re-reads the order file when its
 * modification time changed (looked at most once a second); a process_start
 * Trait reads it once. A missing, unreadable or malformed file never fails a
 * call: the last values read are kept (none, at first) and it is logged once.
 *
 * dispatch() also keeps track of which dispatch is open; one entered inside
 * another it does not name as its parent is an error under the project's own
 * tests (jest) and is logged elsewhere.
 */

const fs = require('fs');

const ORDER_FILE_ENV = 'FLAGD_OFFLINE_FLAG_SOURCE_PATH';
const CHECK_INTERVAL_MS = 1000;

const files = new Map();   // path -> { flags, mtimeMs, checkedAt, failed, reads }

function loadFile(path, takesEffect, now) {
  let entry = files.get(path);
  if (!entry) {
    entry = { flags: {}, mtimeMs: null, checkedAt: -Infinity, failed: false, reads: 0 };
    files.set(path, entry);
  }
  if (takesEffect === 'process_start' ? entry.reads > 0 : now - entry.checkedAt < CHECK_INTERVAL_MS) return entry;
  entry.checkedAt = now;
  try {
    const mtimeMs = fs.statSync(path).mtimeMs;
    if (mtimeMs !== entry.mtimeMs || entry.reads === 0) {
      const parsed = JSON.parse(fs.readFileSync(path, 'utf8'));
      entry.flags = (parsed && typeof parsed.flags === 'object' && parsed.flags) || {};
      entry.mtimeMs = mtimeMs;
      entry.failed = false;
    }
  } catch (err) {
    if (!entry.failed) console.error(`trait order file ${path} could not be read: ${err.message}`);
    entry.failed = true;
  }
  entry.reads += 1;
  return entry;
}

/**
 * The value of a Trait.
 * trait: { name, env, default, options: [values], takesEffect: 'each_use' | 'process_start' }
 * environ: the environment to read (process.env unless a test passes its own).
 */
function readTrait(trait, environ = process.env) {
  const options = trait.options;
  const path = environ[ORDER_FILE_ENV];
  if (path) {
    const entry = loadFile(path, trait.takesEffect || 'each_use', Date.now());
    const flag = entry.flags[trait.name];
    if (flag && flag.state === 'ENABLED' && options.indexOf(flag.defaultVariant) !== -1) {
      return flag.defaultVariant;
    }
  }
  const own = String(environ[trait.env] || '').trim().toLowerCase();
  if (options.indexOf(own) !== -1) return own;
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

module.exports = { ORDER_FILE_ENV, readTrait, dispatch };
