// Regression tests for src/lib/collectNotes.js date handling.
// Run: npm test  (node --test)
//
// The behavior under test: notes WITHOUT a `date` frontmatter field must be
// SKIPPED, never given a file-mtime fallback. The old fallback used file mtime,
// which in a git checkout is the clone/checkout time — it silently mis-dated
// published content and floated it to the top of the recency sort.

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

const { collectNotes } = require('../src/lib/collectNotes');

function makeFixture(files) {
  const pagesDir = fs.mkdtempSync(path.join(os.tmpdir(), 'collect-notes-'));
  for (const [rel, body] of Object.entries(files)) {
    const abs = path.join(pagesDir, rel);
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs, body);
  }
  return pagesDir;
}

const NOTE = (frontmatter = '') => `---\ntitle: T${frontmatter ? '\n' + frontmatter : ''}\n---\n\nbody\n`;

test('includes notes that have explicit date frontmatter', () => {
  const pagesDir = makeFixture({
    'literature-notes/dated.mdx': NOTE('date: "2026-01-01"')
  });
  const notes = collectNotes({ pagesDir, noteDirectories: ['literature-notes'] });
  assert.strictEqual(notes.length, 1);
  assert.strictEqual(notes[0].date, '2026-01-01');
  assert.strictEqual(notes[0].path, '/literature-notes/dated');
});

test('REGRESSION: undated notes are skipped, never given a file-mtime date', () => {
  const pagesDir = makeFixture({
    'literature-notes/undated.mdx': NOTE() // no date field
  });
  const notes = collectNotes({ pagesDir, noteDirectories: ['literature-notes'] });
  // Under the removed mtime fallback this note would appear with its
  // checkout-time mdate. It must be absent instead.
  assert.strictEqual(notes.length, 0);
});

test('skips undated notes but keeps dated siblings, sorted newest first', () => {
  const pagesDir = makeFixture({
    'literature-notes/old.mdx': NOTE('date: "2025-01-01"'),
    'literature-notes/new.mdx': NOTE('date: "2026-06-15"'),
    'literature-notes/undated.mdx': NOTE()
  });
  const notes = collectNotes({ pagesDir, noteDirectories: ['literature-notes'] });
  assert.deepStrictEqual(notes.map(n => n.path), [
    '/literature-notes/new',
    '/literature-notes/old'
  ]);
});

test('.zh.mdx locale siblings are not listed as separate posts', () => {
  const pagesDir = makeFixture({
    'permanent-notes/a.mdx': NOTE('date: "2026-02-02"'),
    'permanent-notes/a.zh.mdx': NOTE('date: "2026-02-02"')
  });
  const notes = collectNotes({ pagesDir, noteDirectories: ['permanent-notes'] });
  assert.strictEqual(notes.length, 1);
  assert.strictEqual(notes[0].path, '/permanent-notes/a');
});

test('missing note directories are tolerated (empty result, no throw)', () => {
  const pagesDir = fs.mkdtempSync(path.join(os.tmpdir(), 'collect-notes-empty-'));
  const notes = collectNotes({ pagesDir, noteDirectories: ['does-not-exist'] });
  assert.strictEqual(notes.length, 0);
});
