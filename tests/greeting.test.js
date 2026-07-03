/**
 * Property-based tests for greeting pure functions.
 *
 * **Validates: Requirements 2.2, 2.5**
 *
 * Strategy: app.js is a plain IIFE (not an ES module). We load it by reading
 * the source and evaluating it in the jsdom window so that window.__test__ is
 * populated, matching exactly how the browser would run it.
 */

import { readFileSync } from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';
import { beforeEach, describe, it, expect } from 'vitest';
import * as fc from 'fast-check';

// ── helpers ────────────────────────────────────────────────────────────────

const __filename = fileURLToPath(import.meta.url);
const __dirname  = dirname(__filename);

const APP_SRC = readFileSync(
  resolve(__dirname, '../js/app.js'),
  'utf8'
);

/**
 * Evaluate app.js in the current jsdom window, returning window.__test__.
 */
function loadApp() {
  delete window.__test__;
  // eslint-disable-next-line no-new-func
  new Function(APP_SRC)();
  return window.__test__;
}

// ── setup ──────────────────────────────────────────────────────────────────

beforeEach(() => {
  localStorage.clear();
});

// ── Property 1: Time display always matches HH:MM format ──────────────────
//
// **Validates: Requirements 1.2**
//
// For any Date object, formatTime(date) SHALL return a string of exactly five
// characters matching /^\d{2}:\d{2}$/, where the hour is zero-padded to two
// digits and the minute is zero-padded to two digits.

describe('formatTime — Property 1: Time display always matches HH:MM format', () => {

  it('Property 1: output always matches /^\\d{2}:\\d{2}$/ and reflects correct hours/minutes', () => {
    const { formatTime } = loadApp();

    // Generate arbitrary timestamps: full Unix epoch range (ms) that JS Date can represent.
    // fc.integer covers signed 32-bit; use fc.float with a wide range for milliseconds.
    // Using fc.double with large bounds gives good coverage across all 24h × 60m combinations.
    const timestampArb = fc.integer({ min: 0, max: 2 ** 32 - 1 }); // ~136 years of ms

    fc.assert(
      fc.property(
        timestampArb,
        (ts) => {
          const date = new Date(ts);
          const result = formatTime(date);

          // Must be exactly 5 characters: "HH:MM"
          expect(result).toHaveLength(5);

          // Must match the pattern \d{2}:\d{2}
          expect(result).toMatch(/^\d{2}:\d{2}$/);

          // The colon must be in position 2
          expect(result[2]).toBe(':');

          // Extract parts and verify they match the date's actual hours/minutes
          const [hStr, mStr] = result.split(':');
          const h = parseInt(hStr, 10);
          const m = parseInt(mStr, 10);

          expect(h).toBe(date.getHours());
          expect(m).toBe(date.getMinutes());

          // Zero-padding: string representation must be exactly 2 digits each
          expect(hStr).toBe(String(date.getHours()).padStart(2, '0'));
          expect(mStr).toBe(String(date.getMinutes()).padStart(2, '0'));
        }
      ),
      { numRuns: 200 }
    );
  });

});

// ── Property 4: Greeting with name appends correctly ──────────────────────
//
// **Validates: Requirements 2.2, 2.5**
//
// For any non-empty (after trim) name string `n` and any greeting string `g`,
// buildGreetingText(g, n) SHALL return `g + ", " + n.trim()`.
// For any empty or whitespace-only name, it SHALL return `g` unchanged.

describe('buildGreetingText — Property 4: Greeting with name appends correctly', () => {

  it('Property 4a: returns greeting + ", " + trimmed-name for any non-empty name', () => {
    const { buildGreetingText } = loadApp();

    // Arbitrary: any string for greeting, any string whose trimmed form is non-empty for name.
    // We generate names as non-empty strings (fc.string with minLength:1) and filter to
    // those that have at least one non-whitespace character so trim() stays non-empty.
    fc.assert(
      fc.property(
        fc.string(),                          // greeting: any string
        fc.string({ minLength: 1 }).filter(s => s.trim().length > 0), // name: non-empty after trim
        (greeting, name) => {
          const result = buildGreetingText(greeting, name);
          const expected = `${greeting}, ${name.trim()}`;
          expect(result).toBe(expected);
        }
      ),
      { numRuns: 200 }
    );
  });

  it('Property 4b: returns greeting unchanged for empty string name', () => {
    const { buildGreetingText } = loadApp();

    fc.assert(
      fc.property(
        fc.string(), // greeting: any string
        (greeting) => {
          const result = buildGreetingText(greeting, '');
          expect(result).toBe(greeting);
        }
      ),
      { numRuns: 200 }
    );
  });

  it('Property 4c: returns greeting unchanged for whitespace-only names', () => {
    const { buildGreetingText } = loadApp();

    // Generate strings containing only spaces, tabs, and newlines
    const whitespaceArb = fc.stringOf(
      fc.constantFrom(' ', '\t', '\n', '\r'),
      { minLength: 1, maxLength: 20 }
    );

    fc.assert(
      fc.property(
        fc.string(),   // greeting: any string
        whitespaceArb, // name: whitespace-only (trim() === '')
        (greeting, name) => {
          const result = buildGreetingText(greeting, name);
          expect(result).toBe(greeting);
        }
      ),
      { numRuns: 200 }
    );
  });

  it('Property 4d: result starts with greeting regardless of name', () => {
    const { buildGreetingText } = loadApp();

    fc.assert(
      fc.property(
        fc.string(), // greeting
        fc.string(), // name: any string (empty, whitespace, or real content)
        (greeting, name) => {
          const result = buildGreetingText(greeting, name);
          expect(result.startsWith(greeting)).toBe(true);
        }
      ),
      { numRuns: 200 }
    );
  });

  it('Property 4e: result never contains a trailing ", " suffix when name is blank', () => {
    const { buildGreetingText } = loadApp();

    const blankNameArb = fc.oneof(
      fc.constant(''),
      fc.stringOf(fc.constantFrom(' ', '\t', '\n'), { minLength: 1, maxLength: 10 })
    );

    fc.assert(
      fc.property(
        fc.string(),  // greeting
        blankNameArb, // name: blank
        (greeting, name) => {
          const result = buildGreetingText(greeting, name);
          // Should equal greeting exactly — no appended ", "
          expect(result).toBe(greeting);
          expect(result).not.toContain(', ');
        }
      ),
      { numRuns: 200 }
    );
  });
});
