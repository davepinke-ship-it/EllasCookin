/**
 * Smart Paste, Sanitization, Auto-List Formatting, and Plain-Text Export
 */

const SECTION_HEADING_RE =
  /^(instructions|directions|steps|method|preparation|how to make it)\s*:?\s*$/i;

/**
 * Strip cook-checked classes and unsafe elements/attributes from HTML.
 */
export function sanitizeHtml(rawHtml) {
  if (!rawHtml) return '';
  const tpl = document.createElement('template');
  tpl.innerHTML = rawHtml;

  const walk = (node) => {
    const children = Array.from(node.childNodes);
    for (const child of children) {
      if (child.nodeType === Node.ELEMENT_NODE) {
        const tag = child.tagName.toLowerCase();
        if (['script', 'style', 'iframe', 'object', 'embed'].includes(tag)) {
          child.remove();
          continue;
        }
        // Strip all attributes except href/target/rel on <a>
        const attrs = Array.from(child.attributes);
        for (const attr of attrs) {
          if (tag === 'a' && (attr.name === 'href' || attr.name === 'target' || attr.name === 'rel')) {
            continue;
          }
          child.removeAttribute(attr.name);
        }
        if (tag === 'a') {
          const href = child.getAttribute('href') || '';
          if (!/^https?:\/\//i.test(href)) {
            child.removeAttribute('href');
          } else {
            child.setAttribute('target', '_blank');
            child.setAttribute('rel', 'noopener noreferrer');
          }
        }
        walk(child);
      }
    }
  };

  walk(tpl.content);
  return tpl.innerHTML.trim();
}

/**
 * Escape HTML special characters for plain text conversion.
 */
function escapeHtml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Convert inline **bold** and bare URLs into HTML.
 */
function formatInlineMarkdownAndLinks(escapedText) {
  let out = escapedText.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  out = out.replace(
    /(https?:\/\/[^\s<]+)/g,
    '<a href="$1" target="_blank" rel="noopener noreferrer">$1</a>'
  );
  return out;
}

/**
 * Unwrap hard-wrapped lines from copied web recipes while preserving
 * intentional breaks (blank lines, headings, bullets, numbered steps).
 */
function unwrapHardWrappedLines(text) {
  const rawLines = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
  const result = [];

  const isListOrHeading = (line) => {
    const trimmed = line.trim();
    if (!trimmed) return true;
    if (/^[-*•]\s+/.test(trimmed)) return true;
    if (/^(\d+[.)]|step\s+\d+:?)\s+/i.test(trimmed)) return true;
    if (SECTION_HEADING_RE.test(trimmed)) return true;
    if (/^(ingredients|notes|tips|nutrition)\s*:?\s*$/i.test(trimmed)) return true;
    return false;
  };

  for (let i = 0; i < rawLines.length; i++) {
    const line = rawLines[i].trim();
    if (!line) {
      result.push('');
      continue;
    }

    if (
      result.length > 0 &&
      result[result.length - 1] !== '' &&
      !isListOrHeading(line) &&
      !isListOrHeading(result[result.length - 1])
    ) {
      const prev = result[result.length - 1];
      // If previous line did not end with sentence punctuation and is reasonably long, unwrap
      if (!/[.!?:]$/.test(prev) || prev.length > 45) {
        result[result.length - 1] = `${prev} ${line}`;
        continue;
      }
    }
    result.push(line);
  }

  return result;
}

/**
 * Smart paste formatter: converts plain text (or HTML fallback to text)
 * into clean structured HTML with <ul>, <ol>, <strong>, and clickable links.
 */
export function formatPastedTextToHtml(plainText) {
  const lines = unwrapHardWrappedLines(plainText);
  const blocks = [];
  let currentListType = null; // 'ul' | 'ol' | null
  let listItems = [];
  let inInstructionSection = false;

  const flushList = () => {
    if (currentListType && listItems.length > 0) {
      const itemsHtml = listItems
        .map((item) => `<li>${formatInlineMarkdownAndLinks(escapeHtml(item))}</li>`)
        .join('');
      blocks.push(`<${currentListType}>${itemsHtml}</${currentListType}>`);
    }
    currentListType = null;
    listItems = [];
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      flushList();
      continue;
    }

    if (SECTION_HEADING_RE.test(line)) {
      flushList();
      inInstructionSection = true;
      blocks.push(`<p><strong>${escapeHtml(line)}</strong></p>`);
      continue;
    }

    if (/^(ingredients|notes|tips|nutrition)\s*:?\s*$/i.test(line)) {
      flushList();
      inInstructionSection = false;
      blocks.push(`<p><strong>${escapeHtml(line)}</strong></p>`);
      continue;
    }

    const bulletMatch = line.match(/^[-*•]\s+(.*)$/);
    if (bulletMatch) {
      if (currentListType !== 'ul') {
        flushList();
        currentListType = 'ul';
      }
      listItems.push(bulletMatch[1].trim());
      continue;
    }

    const numberedMatch = line.match(/^(?:\d+[.)]|step\s+\d+:?)\s+(.*)$/i);
    if (numberedMatch) {
      if (currentListType !== 'ol') {
        flushList();
        currentListType = 'ol';
      }
      listItems.push(numberedMatch[1].trim());
      continue;
    }

    // Plain paragraphs under instruction headings become <ul><li> so they are tappable in Cooking Mode
    if (inInstructionSection) {
      if (currentListType !== 'ul') {
        flushList();
        currentListType = 'ul';
      }
      listItems.push(line);
      continue;
    }

    flushList();
    blocks.push(`<p>${formatInlineMarkdownAndLinks(escapeHtml(line))}</p>`);
  }

  flushList();
  return blocks.join('');
}

/**
 * Handle paste event inside a recipe body contenteditable element.
 */
export function handleSmartPaste(e) {
  e.preventDefault();
  const clipboard = e.clipboardData || window.clipboardData;
  if (!clipboard) return;

  const plainText = clipboard.getData('text/plain');
  if (!plainText) return;

  const html = formatPastedTextToHtml(plainText);
  if (html) {
    document.execCommand('insertHTML', false, html);
  }
}

/**
 * Live list shortcut: typing '- ', '* ', '• ', or '1. ' + Space at the start of a line
 * converts the current block into a bulleted or numbered list.
 */
export function handleLiveListShortcut(e) {
  if (e.key !== ' ') return;

  const sel = window.getSelection();
  if (!sel || !sel.rangeCount || !sel.isCollapsed) return;

  const range = sel.getRangeAt(0);
  const node = range.startContainer;
  if (node.nodeType !== Node.TEXT_NODE) return;

  const textBefore = node.textContent.slice(0, range.startOffset);
  const isBullet = /^[-*•]$/.test(textBefore.trim()) && textBefore === textBefore.trimStart();
  const isNumbered = /^1\.$/.test(textBefore.trim()) && textBefore === textBefore.trimStart();

  if (!isBullet && !isNumbered) return;

  // Don't double-nest if already inside an <li>
  const parentLi = node.parentElement?.closest('li');
  if (parentLi) return;

  e.preventDefault();
  // Remove the typed prefix
  const deleteRange = document.createRange();
  deleteRange.setStart(node, 0);
  deleteRange.setEnd(node, range.startOffset);
  deleteRange.deleteContents();

  document.execCommand(isBullet ? 'insertUnorderedList' : 'insertOrderedList', false, null);
}

/**
 * Toggle bullet list on the current selection in an editor element,
 * stripping redundant leading '- ', '* ', or '• '.
 */
export function toggleBulletListOnSelection(editorEl) {
  if (!editorEl) return;
  editorEl.focus();
  document.execCommand('insertUnorderedList', false, null);

  // Strip redundant leading bullet characters from <li> items
  const items = editorEl.querySelectorAll('li');
  items.forEach((li) => {
    const first = li.firstChild;
    if (first && first.nodeType === Node.TEXT_NODE) {
      first.textContent = first.textContent.replace(/^\s*[-*•]\s+/, '');
    }
  });
}

/**
 * Convert recipe HTML body into clean plain text (without title),
 * turning <ul>/<li> into '- ' and <ol>/<li> into '1. '.
 */
export function htmlToPlainText(html) {
  if (!html) return '';
  const tpl = document.createElement('template');
  tpl.innerHTML = html;

  const lines = [];

  const processNode = (node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      const txt = node.textContent.replace(/\s+/g, ' ');
      if (txt.trim()) lines.push(txt.trim());
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;

    const tag = node.tagName.toLowerCase();
    if (tag === 'ul') {
      Array.from(node.children).forEach((li) => {
        if (li.tagName.toLowerCase() === 'li') {
          const text = li.textContent.replace(/\s+/g, ' ').trim();
          if (text) lines.push(`- ${text}`);
        }
      });
      lines.push('');
    } else if (tag === 'ol') {
      let idx = 1;
      Array.from(node.children).forEach((li) => {
        if (li.tagName.toLowerCase() === 'li') {
          const text = li.textContent.replace(/\s+/g, ' ').trim();
          if (text) {
            lines.push(`${idx}. ${text}`);
            idx++;
          }
        }
      });
      lines.push('');
    } else if (tag === 'p' || tag === 'div' || tag === 'h1' || tag === 'h2' || tag === 'h3') {
      const text = node.textContent.replace(/\s+/g, ' ').trim();
      if (text) {
        lines.push(text);
      }
    } else if (tag === 'br') {
      lines.push('');
    } else {
      Array.from(node.childNodes).forEach(processNode);
    }
  };

  Array.from(tpl.content.childNodes).forEach(processNode);

  return lines
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}
