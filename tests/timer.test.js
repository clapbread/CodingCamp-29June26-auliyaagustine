/**
 * Property-based tests for formatTimerDisplay
 *
 * **Validates: Requirements 3.6**
 *
 * Property 6: Timer display always matches MM:SS format
 * For any integer s in [0, 7200], formatTimerDisplay(s) SHALL return a string
 * of exactly five characters matching \d{2}:\d{2}, where the minutes component
 * equals Math.floor(s / 60) zero-padded and the seconds component equals
 * s % 60 zero-padded.
 */

import { readFileSync } from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';
import { describe, it, beforeEach } from 'vitest';
import * as fc from 'fast-check';

// ── helpers ────────────────────────────────────────────────────────────────

const __filename = fileURLToPath(import.meta.url);
const __dirname  = dirname(__filename);

const APP_SRC = readFileSync(
  resolve(__dirname, '../js/app.js'),
  'utf8'
);

function loadApp() {
  delete window.__test__;
  // eslint-disable-next-line no-new-func
  new Function(APP_SRC)();
  return window.__test__;
}

// ── setup ──────────────────────────────────────────────────────────────────

let formatTimerDisplay;

beforeEach(() => {
  ({ formatTimerDisplay } = loadApp());
});

// ── Property 6: Timer display always matches MM:SS format ──────────────────

describe('formatTimerDisplay', () => {
  it('Property 6: result is always exactly 5 characters matching MM:SS format', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 7200 }),
        (s) => {
          const result = formatTimerDisplay(s);

          // Must be exactly 5 characters
          if (result.length !== 5) return false;

          // Must match \d{2}:\d{2}
          if (!/^\d{2}:\d{2}$/.test(result)) return false;

          // Minutes component must equal Math.floor(s / 60) zero-padded to 2 digits
          const expectedMM = String(Math.floor(s / 60)).padStart(2, '0');
          const expectedSS = String(s % 60).padStart(2, '0');
          const [actualMM, actualSS] = result.split(':');

          return actualMM === expectedMM && actualSS === expectedSS;
        }
      )
    );
  });
});
