// Shared note-collection logic for src/pages/index.mdx.
// Extracted from the .mdx page so the date-handling behavior can be regression-tested
// (test/collectNotes.test.js) — an .mdx page cannot be imported by the test runner.

const NOTE_DIRECTORIES = ['literature-notes', 'permanent-notes'];

// SAFETY DECISION: notes without a `date` frontmatter field are SKIPPED, not
// given a file-mtime fallback. File mtime in a git checkout is the clone/checkout
// time, so an mtime fallback silently mis-dates published content and floats it
// to the top of the recency sort. Skipping is fail-closed: the note is simply
// absent from the list instead of being shown with a fabricated date.
function collectNotes({ pagesDir, noteDirectories = NOTE_DIRECTORIES } = {}) {
  const fs = require('fs');
  const path = require('path');
  const matter = require('gray-matter');

  const allNotes = [];

  noteDirectories.forEach(dirName => {
    const dirPath = path.join(pagesDir, dirName);
    try {
      // .zh.mdx siblings are locale variants of their base note, not separate posts
      const files = fs.readdirSync(dirPath).filter(f => (f.endsWith('.mdx') || f.endsWith('.md')) && !/\.zh\.mdx$/.test(f));
      files.forEach(file => {
        const filePath = path.join(dirPath, file);
        const content = fs.readFileSync(filePath, 'utf8');
        const { data: frontmatter } = matter(content);
        const filename = file.replace(/\.mdx?$/, '');

        // undated notes are skipped entirely — no fabricated recency
        if (!frontmatter.date) return;

        const title = frontmatter.title || filename.replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
        const date = frontmatter.date;
        const description = frontmatter.description || '';

        allNotes.push({
          title,
          path: `/${dirName}/${filename}`,
          category: dirName.split('-').map(w => w[0].toUpperCase() + w.slice(1)).join(' '),
          date,
          description
        });
      });
    } catch {}
  });

  return allNotes.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
}

module.exports = { collectNotes, NOTE_DIRECTORIES };
