// Only ordinary Markdown paragraphs in the host chat are indented. Embedded
// HTML status panels, lists, code blocks and the saved message text stay intact.
export function initReading() {
  const chat = document.getElementById('chat');
  if (!chat) return { setEnabled() {}, setQuoteEnabled() {}, cleanup() {} };
  const doc = chat.ownerDocument;
  const selector = '#chat > .mes.mist-letter .mes_text > p';
  const wrappers = new Set();
  const groups = new Set();
  const pending = new Set();
  const reasoningTitles = new Map();
  let enabled = false;
  let quotesEnabled = false;
  let alive = true;
  let scheduled = false;
  // Justification is CSS-only. No layout measurement or width adjustment.
  function updateReasoningTitle(title) {
    if (!alive || !title.isConnected) return;
    const current = title.textContent;
    let record = reasoningTitles.get(title);
    if (!record) {
      record = { original: current, owned: '' };
      reasoningTitles.set(title, record);
    } else if (current !== record.owned) record.original = current;
    const rawDuration = title.getAttribute('data-duration');
    const seconds = rawDuration?.trim() ? Number(rawDuration) : NaN;
    let label = '等待出餐中…';
    if (Number.isFinite(seconds) && seconds >= 0) {
      label = '等待出餐 · ' + (seconds >= 60
        ? Math.floor(seconds / 60) + ' 分钟'
        : Math.max(1, Math.round(seconds)) + ' 秒');
    } else {
      const time = record.original.match(/(?:思考了?|Thought for)\s*(\d+(?:\.\d+)?\s*(?:分钟|秒|小时|seconds?|minutes?|hours?))/i)?.[1];
      if (time) label = '等待出餐 · ' + time;
    }
    record.owned = label;
    if (current !== label) title.textContent = label;
  }
  const reasoningObserver = new MutationObserver(records => {
    if (!alive) return;
    const titles = new Set();
    function collectTitle(node, descendants = false) {
      const element = node.nodeType === 1 ? node : node.parentElement;
      if (!element) return;
      const title = element.closest('.mes_reasoning_header_title');
      if (title) titles.add(title);
      if (descendants && node.nodeType === 1) element.querySelectorAll('.mes_reasoning_header_title').forEach(item => titles.add(item));
    }
    for (const record of records) {
      collectTitle(record.target);
      record.addedNodes.forEach(node => collectTitle(node, true));
      record.removedNodes.forEach(node => {
        if (node.nodeType !== 1 || node.isConnected) return;
        const removed = node.matches('.mes_reasoning_header_title') ? [node] : [];
        removed.push(...node.querySelectorAll('.mes_reasoning_header_title'));
        for (const title of removed) {
          const owned = reasoningTitles.get(title);
          if (owned && title.textContent === owned.owned) title.textContent = owned.original;
          reasoningTitles.delete(title);
        }
      });
    }
    titles.forEach(updateReasoningTitle);
  });
  chat.querySelectorAll('.mes_reasoning_header_title').forEach(updateReasoningTitle);
  reasoningObserver.observe(chat, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['data-duration'] });

  function prepareIndent(paragraph) {
    if (!paragraph.isConnected || !paragraph.matches(selector) ||
        paragraph.querySelector('.mist-source-indent')) return;
    const walker = doc.createTreeWalker(paragraph, doc.defaultView.NodeFilter.SHOW_TEXT);
    const leading = [];
    let node;
    while ((node = walker.nextNode())) {
      if (node.parentElement.closest('code, pre, textarea, svg')) break;
      const prefix = node.data.match(/^[\t\n\r\f \u00a0\u3000]+/)?.[0] || '';
      if (prefix) leading.push({ node, prefix });
      if (prefix.length !== node.data.length) break;
    }
    for (const { node: text, prefix } of leading) {
      const span = doc.createElement('span');
      span.className = 'mist-source-indent';
      span.setAttribute('aria-hidden', 'true');
      span.textContent = prefix;
      text.before(span);
      text.deleteData(0, prefix.length);
      wrappers.add(span);
    }
  }

  function quoteNode(node) {
    return node?.nodeType === 1 && (node.tagName === 'Q' || node.classList.contains('mist-quote-group'));
  }
  function prepareQuotes(paragraph) {
    if (!paragraph.isConnected || !paragraph.matches(selector)) return;
    for (let first = paragraph.firstChild; first; first = first.nextSibling) {
      if (!quoteNode(first)) continue;
      const run = [first];
      let cursor = first.nextSibling;
      while (cursor) {
        const gaps = [];
        while (cursor?.nodeType === 3 && !cursor.textContent.trim()) {
          gaps.push(cursor);
          cursor = cursor.nextSibling;
        }
        if (!quoteNode(cursor)) break;
        run.push(...gaps, cursor);
        cursor = cursor.nextSibling;
      }
      if (run.filter(quoteNode).length < 2) continue;
      const group = first.classList.contains('mist-quote-group') ? first : doc.createElement('span');
      if (group !== first) {
        group.className = 'mist-quote-group';
        first.before(group);
      }
      for (const node of run) {
        if (node === group) continue;
        if (node.nodeType === 1 && node.classList.contains('mist-quote-group')) {
          group.append(...node.childNodes);
          node.remove();
          groups.delete(node);
        } else group.append(node);
      }
      groups.add(group);
      first = group;
    }
  }
  function prepare(paragraph) {
    if (enabled) prepareIndent(paragraph);
    if (quotesEnabled) prepareQuotes(paragraph);
  }
  function collect(node, descendants = false) {
    const element = node.nodeType === 1 ? node : node.parentElement;
    if (!element) return;
    const paragraph = element.closest('p');
    if (paragraph?.matches(selector)) pending.add(paragraph);
    if (node.nodeType === 1 && descendants)
      element.querySelectorAll(selector).forEach(p => pending.add(p));
  }

  function forgetRemoved(node, releaseLiveRow = false) {
    if (node.nodeType !== 1 || (node.isConnected && !releaseLiveRow)) return;
    const removed = node.matches('.mist-source-indent, .mist-quote-group') ? [node] : [];
    removed.push(...node.querySelectorAll('.mist-source-indent, .mist-quote-group'));
    for (const element of removed) {
      if (wrappers.delete(element)) element.replaceWith(doc.createTextNode(element.textContent));
      if (groups.delete(element)) element.replaceWith(...element.childNodes);
    }
  }

  const observer = new MutationObserver(records => {
    if ((!enabled && !quotesEnabled) || !alive) return;
    for (const record of records) {
      if (record.type === 'attributes') {
        // A native row is inserted before the letter formatter marks it ready.
        // Observe that eligibility transition, not incidental header insertion.
        const row = record.target;
        if (row.parentElement === chat) {
          const wasReady = (record.oldValue || '').split(/\s+/).includes('mist-letter');
          const ready = row.classList.contains('mist-letter');
          if (ready && !wasReady) collect(row, true);
          else if (wasReady && !ready) forgetRemoved(row, true);
        }
        continue;
      }
      collect(record.target);
      record.addedNodes.forEach(node => collect(node, true));
      record.removedNodes.forEach(node => forgetRemoved(node));
    }
    if (scheduled || !pending.size) return;
    scheduled = true;
    queueMicrotask(() => {
      scheduled = false;
      if (alive && (enabled || quotesEnabled)) pending.forEach(prepare);
      pending.clear();
    });
  });

  function restore() {
    for (const span of wrappers) {
      const parent = span.parentNode;
      span.replaceWith(doc.createTextNode(span.textContent));
      parent?.normalize();
    }
    wrappers.clear();
  }
  function restoreQuotes() {
    for (const group of groups) {
      const parent = group.parentNode;
      group.replaceWith(...group.childNodes);
      parent?.normalize();
    }
    groups.clear();
  }
  function watch() {
    chat.querySelectorAll(selector).forEach(prepare);
    if (enabled || quotesEnabled) observer.observe(chat, { subtree: true, childList: true, characterData: true,
      attributes: true, attributeFilter: ['class'], attributeOldValue: true });
  }

  return {
    setEnabled(value) {
      if (!alive || enabled === value) return;
      observer.disconnect();
      pending.clear();
      enabled = value;
      if (!enabled) restore();
      watch();
    },
    setQuoteEnabled(value) {
      if (!alive || quotesEnabled === value) return;
      observer.disconnect();
      pending.clear();
      quotesEnabled = value;
      if (!quotesEnabled) restoreQuotes();
      watch();
    },
    cleanup() {
      alive = false; enabled = false; quotesEnabled = false;
      reasoningObserver.disconnect();
      for (const [title, record] of reasoningTitles) {
        if (title.textContent === record.owned) title.textContent = record.original;
      }
      reasoningTitles.clear();
      observer.disconnect(); pending.clear();
      restore(); restoreQuotes();
    }
  };
}
