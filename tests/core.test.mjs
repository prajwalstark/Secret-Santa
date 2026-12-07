// Unit tests for the pure draw logic embedded in index.html (<script id="santa-core">).
// Run: node --test tests/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const src = /<script id="santa-core">([\s\S]*?)<\/script>/.exec(html)?.[1];
assert.ok(src, 'santa-core script block must exist in index.html');
const ctx = vm.createContext({});
vm.runInContext(src, ctx);
const C = ctx.SantaCore;

/** Deterministic PRNG (mulberry32) so failures are reproducible. */
const seeded = (seed) => () => {
  seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const NAMES = ['Maya', 'Jonah', 'Priya', 'Sam', 'Elena', 'Theo', 'Grace', 'Omar'];
const PAIRS = [['Maya', 'Jonah'], ['Priya', 'Sam']];

test('every draw is a valid derangement that respects keep-apart pairs and no-swap', () => {
  for (let s = 1; s <= 2000; s++) {
    const d = C.solve(NAMES, PAIRS, true, seeded(s));
    assert.ok(d, `seed ${s} found no draw`);
    assert.ok(C.isValidDraw(NAMES, d, PAIRS, true), `seed ${s} produced an invalid draw`);
    assert.notEqual(d.Maya, 'Jonah'); assert.notEqual(d.Jonah, 'Maya');
  }
});

test('draws vary: every giver reaches every allowed recipient across many runs', () => {
  const seen = Object.fromEntries(NAMES.map((n) => [n, new Set()]));
  for (let s = 1; s <= 3000; s++) {
    const d = C.solve(NAMES, PAIRS, true, seeded(s));
    for (const g of NAMES) seen[g].add(d[g]);
  }
  const blocked = { Maya: 'Jonah', Jonah: 'Maya', Priya: 'Sam', Sam: 'Priya' };
  for (const g of NAMES) {
    const allowed = NAMES.filter((r) => r !== g && r !== blocked[g]);
    assert.deepEqual([...seen[g]].sort(), allowed.sort(), `${g} never drew some allowed recipient`);
  }
});

test('returns null when the rules make a draw impossible', () => {
  // A and B may only give to C, but C can receive only one gift.
  assert.equal(C.solve(['A', 'B', 'C'], [['A', 'B']], false, seeded(7)), null);
  // Two people with no-swap can never work.
  assert.equal(C.solve(['A', 'B'], [], true, seeded(7)), null);
  // Fewer than two people.
  assert.equal(C.solve(['A'], [], false, seeded(7)), null);
});

test('three people with no-swap still works (forms a 3-cycle)', () => {
  const d = C.solve(['A', 'B', 'C'], [], true, seeded(3));
  assert.ok(C.isValidDraw(['A', 'B', 'C'], d, [], true));
});

test('handles the 80-person maximum quickly', () => {
  const big = Array.from({ length: 80 }, (_, i) => 'P' + i);
  const pairs = Array.from({ length: 40 }, (_, i) => ['P' + 2 * i, 'P' + (2 * i + 1)]);
  const t0 = performance.now();
  const d = C.solve(big, pairs, true, seeded(11));
  assert.ok(C.isValidDraw(big, d, pairs, true));
  assert.ok(performance.now() - t0 < 1000, 'solve took over a second');
});

test('isValidDraw rejects self-gifts, duplicates, blocked pairs and swaps', () => {
  const n = ['A', 'B', 'C', 'D'];
  assert.equal(C.isValidDraw(n, { A: 'A', B: 'C', C: 'D', D: 'B' }, [], false), false);
  assert.equal(C.isValidDraw(n, { A: 'B', B: 'C', C: 'B', D: 'A' }, [], false), false);
  assert.equal(C.isValidDraw(n, { A: 'B', B: 'C', C: 'D', D: 'A' }, [['A', 'B']], false), false);
  assert.equal(C.isValidDraw(n, { A: 'B', B: 'A', C: 'D', D: 'C' }, [], true), false);
  assert.equal(C.isValidDraw(n, { A: 'B', B: 'A', C: 'D', D: 'C' }, [], false), true);
  assert.equal(C.isValidDraw(n, null, [], false), false);
});

test('esc neutralises every HTML-significant character', () => {
  assert.equal(C.esc(`<img src=x onerror="a('b')">&`), '&lt;img src=x onerror=&quot;a(&#39;b&#39;)&quot;&gt;&amp;');
});

test('dates parse as local calendar dates and reject impossible ones', () => {
  assert.equal(C.parseDate('2026-02-30'), null);
  assert.equal(C.parseDate('not-a-date'), null);
  const d = C.parseDate('2026-12-18');
  assert.deepEqual([d.getFullYear(), d.getMonth(), d.getDate()], [2026, 11, 18]);
  assert.equal(C.fmtDate('2026-12-18', 'en-US'), 'Fri, Dec 18');
  assert.equal(C.fmtDate('', 'en-US'), '');
});

test('defaultDate is a Friday at least 7 days ahead', () => {
  for (const day of [6, 7, 8, 9, 10, 11, 12]) {
    const now = new Date(2026, 11, day);
    const d = C.parseDate(C.defaultDate(now));
    assert.equal(d.getDay(), 5);
    const diff = Math.round((d - now) / 86400000);
    assert.ok(diff >= 7 && diff < 14, `diff ${diff} from Dec ${day}`);
  }
});

test('messageFor includes match and details, and skips empty fields', () => {
  const s = { event: 'Office gift swap', budget: '$25', date: '2026-12-18', note: '', draw: { Maya: 'Theo' } };
  assert.equal(C.messageFor(s, 'Maya', 'en-US'),
    "Hi Maya! For Office gift swap, you're buying a gift for Theo. Budget: $25. Exchange: Fri, Dec 18. Keep it secret!");
  const bare = { event: '', budget: '', date: '', note: '', draw: { Maya: 'Theo' } };
  assert.equal(C.messageFor(bare, 'Maya', 'en-US'), "Hi Maya! For our Secret Santa, you're buying a gift for Theo. Keep it secret!");
});

test('helix places tags top to bottom, widening with the cone', () => {
  const pts = C.helix(8, 500);
  assert.equal(pts.length, 8);
  for (let i = 1; i < pts.length; i++) {
    assert.ok(pts[i].y > pts[i - 1].y);
    assert.ok(pts[i].r > pts[i - 1].r);
  }
  assert.equal(C.helix(0, 500).length, 0);
  assert.ok(Number.isFinite(C.helix(1, 500)[0].a));
});

test('fixed matches are always honoured and everyone else is still drawn validly', () => {
  const fixed = { Maya: 'Theo', Grace: 'Jonah' };
  const others = new Set();
  for (let s = 1; s <= 1500; s++) {
    const d = C.solve(NAMES, PAIRS, true, seeded(s), 50000, fixed);
    assert.equal(d.Maya, 'Theo'); assert.equal(d.Grace, 'Jonah');
    assert.ok(C.isValidDraw(NAMES, d, PAIRS, true, fixed), `seed ${s} invalid`);
    others.add(d.Elena);
  }
  assert.ok(others.size > 2, 'the non-fixed givers should still vary');
});

test('a fixed match may override a keep-apart pair, and only a fully fixed swap is allowed', () => {
  const d = C.solve(NAMES, PAIRS, true, seeded(5), 50000, { Maya: 'Jonah' });
  assert.equal(d.Maya, 'Jonah');
  assert.ok(C.isValidDraw(NAMES, d, PAIRS, true, { Maya: 'Jonah' }));
  assert.notEqual(d.Jonah, 'Maya', 'a random giver must not complete a swap with a fixed one');
  const both = C.solve(NAMES, [], true, seeded(5), 50000, { Theo: 'Omar', Omar: 'Theo' });
  assert.equal(both.Theo, 'Omar'); assert.equal(both.Omar, 'Theo');
});

test('impossible or malformed fixed matches return null', () => {
  // A and B fixed to each other leaves C with nobody to give to.
  assert.equal(C.solve(['A', 'B', 'C'], [], false, seeded(1), 50000, { A: 'B', B: 'A' }), null);
  // Same recipient twice.
  assert.equal(C.solve(NAMES, [], false, seeded(1), 50000, { Maya: 'Theo', Sam: 'Theo' }), null);
  // Unknown name or self-gift.
  assert.equal(C.solve(NAMES, [], false, seeded(1), 50000, { Maya: 'Zed' }), null);
  assert.equal(C.solve(NAMES, [], false, seeded(1), 50000, { Maya: 'Maya' }), null);
});

// Objects created inside the vm context have that realm's Object.prototype, so strict
// deepEqual rejects them against test-realm literals; compare through plain JSON instead.
const plain = (v) => JSON.parse(JSON.stringify(v));

test('validateFixed cleans stale entries and reports duplicates', () => {
  assert.deepEqual(plain(C.validateFixed(NAMES, { Maya: 'Theo', Gone: 'Sam', Sam: 'Sam' })), { fixed: { Maya: 'Theo' }, error: '' });
  const dup = C.validateFixed(NAMES, { Maya: 'Theo', Sam: 'Theo' });
  assert.deepEqual(plain(dup.fixed), { Maya: 'Theo' });
  assert.match(dup.error, /Theo is chosen for both Maya and Sam/);
  assert.deepEqual(plain(C.validateFixed(NAMES, null)), { fixed: {}, error: '' });
  assert.deepEqual(plain(C.validateFixed(['constructor', 'x'], { constructor: 'x' }).fixed), { constructor: 'x' });
});
