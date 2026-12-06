/**
 * Remark plugin for Gurmat Sidhant chapters:
 * 1. Marks every Markdown blockquote with `.gurbani-quote`.
 * 2. Extracts trailing Ang/Panna reference lines (`— *ਅੰਗ N*`, `— *अंग N*`,
 *    or legacy `— *ਪੰਨਾ N*` / `— *पन्ना N*`), normalizes `ਪੰਨਾ`→`ਅੰਗ` and
 *    `पन्ना`/`पृष्ठ`→`अंग`, and emits a semantic `<cite class="gurbani-quote__ref">` node.
 * 3. Marks the immediately following commentary paragraph (e.g., starting with
 *    `ਭਾਵ ਅਰਥ`, `भाव अर्थ`, `ਅਰਥ`, `अर्थ`) with `.gurbani-vyakhya`.
 */

function normalizeRefText(raw) {
  return raw
    .trim()
    .replace(/^—\s*/, '')
    .replace(/ਪੰਨਾ/g, 'ਅੰਗ')
    .replace(/पन्ना|पृष्ठ/g, 'अंग')
    .trim();
}

function isCitationText(text) {
  return /^(?:ਅੰਗ|ਪੰਨਾ|अंग|पन्ना|पृष्ठ)\s*[\d\u0A66-\u0A6F\u0966-\u096F,\-\s]+$/u.test(text.trim());
}

function getPlainText(node) {
  if (!node) return '';
  if (typeof node.value === 'string') return node.value;
  if (Array.isArray(node.children)) {
    return node.children.map(getPlainText).join('');
  }
  return '';
}

function isVyakhyaParagraph(node) {
  if (!node || node.type !== 'paragraph') return false;
  const text = getPlainText(node).trim();
  return /^(?:ਭਾਵ\s*ਅਰਥ|भाव\s*अर्थ|ਅਰਥ\s*[:\-–—]|अर्थ\s*[:\-–—])/u.test(text);
}

function extractCitationFromParagraph(paragraph) {
  if (!paragraph || paragraph.type !== 'paragraph' || !Array.isArray(paragraph.children)) {
    return null;
  }
  const children = paragraph.children;
  if (children.length === 0) return null;

  // Case A: trailing `emphasis` node like `— *ਅੰਗ 661*` preceded by text ending in `— `
  const last = children[children.length - 1];
  if (last && last.type === 'emphasis') {
    const emText = getPlainText(last).trim();
    if (isCitationText(emText)) {
      const normalized = normalizeRefText(emText);
      children.pop();
      // Trim trailing `— `, line breaks, or whitespace from previous node
      while (children.length > 0) {
        const prev = children[children.length - 1];
        if (prev.type === 'break') {
          children.pop();
          continue;
        }
        if (prev.type === 'text') {
          prev.value = prev.value.replace(/(?:\r?\n)?\s*[—–-]\s*$/u, '').replace(/\s+$/u, '');
          if (prev.value.length === 0) {
            children.pop();
            continue;
          }
        }
        break;
      }
      return normalized;
    }
  }

  // Case B: trailing plain text line like `\n— ਅੰਗ 661`
  if (last && last.type === 'text') {
    const match = last.value.match(/(?:\r?\n|\s+)[—–-]\s*((?:ਅੰਗ|ਪੰਨਾ|अंग|पन्ना|पृष्ठ)\s*[\d\u0A66-\u0A6F\u0966-\u096F,\-\s]+)\s*$/u);
    if (match) {
      const normalized = normalizeRefText(match[1]);
      last.value = last.value.slice(0, match.index).replace(/\s+$/u, '');
      if (!last.value) children.pop();
      while (children.length > 0 && children[children.length - 1].type === 'break') {
        children.pop();
      }
      return normalized;
    }
  }

  return null;
}

export default function remarkGurbani() {
  return (tree) => {
    if (!tree || !Array.isArray(tree.children)) return;

    // Strip leading H1 from chapter Markdown because chapter layout renders the page H1
    if (tree.children.length > 0 && tree.children[0].type === 'heading' && tree.children[0].depth === 1) {
      tree.children.shift();
    }

    const children = tree.children;
    for (let i = 0; i < children.length; i++) {
      const node = children[i];
      if (!node || node.type !== 'blockquote') continue;

      node.data = node.data || {};
      node.data.hProperties = {
        ...(node.data.hProperties || {}),
        className: ['gurbani-quote'],
      };

      if (Array.isArray(node.children) && node.children.length > 0) {
        const lastChild = node.children[node.children.length - 1];
        const citation = extractCitationFromParagraph(lastChild);

        // Remove empty trailing paragraph if citation was the sole content
        if (
          lastChild.type === 'paragraph' &&
          Array.isArray(lastChild.children) &&
          lastChild.children.length === 0
        ) {
          node.children.pop();
        }

        if (citation) {
          node.children.push({
            type: 'gurbaniCite',
            data: {
              hName: 'cite',
              hProperties: { className: ['gurbani-quote__ref'] },
            },
            children: [{ type: 'text', value: citation }],
          });
        }
      }

      // Check immediately following paragraph for ਭਾਵ ਅਰਥ / भाव अर्थ commentary
      const next = children[i + 1];
      if (isVyakhyaParagraph(next)) {
        next.data = next.data || {};
        next.data.hProperties = {
          ...(next.data.hProperties || {}),
          className: ['gurbani-vyakhya'],
        };
      }
    }
  };
}
