/**
 * CODE-VIEWER.JS — Syntax-Highlighted Source Code Viewer (HTML | CSS | JS)
 * Zero external libraries, line numbers, Copy button, Expand/Collapse,
 * and safe empty state when source code is not public.
 */

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function highlightCode(raw, lang) {
  let code = escapeHtml(raw);
  if (lang === 'html') {
    code = code
      .replace(/(&lt;!--[\s\S]*?--&gt;)/g, '<span class="tok-com">$1</span>')
      .replace(/(&lt;\/?[a-zA-Z0-9-]+)([^&]*?)(&gt;)/g, (_, tag, attrs, close) => {
        const hiAttrs = attrs.replace(/([a-zA-Z-:]+)=(&quot;|")([^"&]*)\2/g, '<span class="tok-attr">$1</span>=<span class="tok-str">"$3"</span>');
        return `<span class="tok-tag">${tag}</span>${hiAttrs}<span class="tok-tag">${close}</span>`;
      });
    return code;
  }
  if (lang === 'css') {
    return code
      .replace(/(\/\*[\s\S]*?\*\/)/g, '<span class="tok-com">$1</span>')
      .replace(/([a-z-]+)(\s*:)/gi, '<span class="tok-prop">$1</span>$2')
      .replace(/(\d*\.?\d+)(px|em|rem|%|vh|vw|deg|s|ms)\b/g, '<span class="tok-num">$1$2</span>')
      .replace(/(#[0-9a-fA-F]{3,8})/g, '<span class="tok-str">$1</span>');
  }
  // JavaScript
  return code
    .replace(/(\/\/.*$)/gm, '<span class="tok-com">$1</span>')
    .replace(/('[^']*'|"[^"]*")/g, '<span class="tok-str">$1</span>')
    .replace(/\b(const|let|var|function|return|if|else|for|of|in|new|await|async|true|false|null)\b/g, '<span class="tok-kw">$1</span>')
    .replace(/\b(\d+\.?\d*)\b/g, '<span class="tok-num">$1</span>');
}

export function mountCodeViewer(container, item, { onToast } = {}) {
  if (!container) return;

  const isPublic = item && item.is_source_public !== false && item.source;
  const hasAnyCode =
    isPublic &&
    Boolean(
      (item.source.html && item.source.html.trim()) ||
        (item.source.css && item.source.css.trim()) ||
        (item.source.js && item.source.js.trim())
    );

  if (!hasAnyCode) {
    container.innerHTML = `
      <div class="s4-code-viewer" style="padding:2rem;text-align:center;">
        <span class="type-micro" style="color:var(--text-muted);">SOURCE CODE NOT AVAILABLE</span>
        <p class="type-body-sm" style="margin-top:0.5rem;">The administrator has not published public source code for this animation.</p>
      </div>`;
    return;
  }

  let activeTab = item.source.html ? 'html' : item.source.css ? 'css' : 'js';
  let expanded = false;

  container.innerHTML = `
    <div class="s4-code-viewer" data-viewer>
      <div class="s4-code-header">
        <div class="s4-code-tabs" role="tablist" aria-label="Source code language">
          <button type="button" class="s4-code-tab" role="tab" data-tab="html">HTML</button>
          <button type="button" class="s4-code-tab" role="tab" data-tab="css">CSS</button>
          <button type="button" class="s4-code-tab" role="tab" data-tab="js">JAVASCRIPT</button>
        </div>
        <div style="display:flex;gap:0.45rem;align-items:center;">
          <button type="button" class="glass-button btn-sm" data-expand-btn>Expand</button>
          <button type="button" class="glass-button glass-button--primary btn-sm" data-copy-btn>Copy Code</button>
        </div>
      </div>
      <div class="s4-code-body">
        <pre class="s4-code-lines" aria-hidden="true" data-lines></pre>
        <pre class="s4-code-pre" data-code></pre>
      </div>
    </div>`;

  const viewer = container.querySelector('[data-viewer]');
  const linesEl = container.querySelector('[data-lines]');
  const codeEl = container.querySelector('[data-code]');
  const expandBtn = container.querySelector('[data-expand-btn]');
  const copyBtn = container.querySelector('[data-copy-btn]');

  function render() {
    const raw = (item.source[activeTab] || '').trim();
    container.querySelectorAll('[data-tab]').forEach((btn) => {
      const on = btn.dataset.tab === activeTab;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-selected', String(on));
    });
    if (!raw) {
      linesEl.textContent = '1';
      codeEl.innerHTML = `<span class="tok-com">// No ${activeTab.toUpperCase()} code for this experiment.</span>`;
      return;
    }
    const lineCount = raw.split('\n').length;
    linesEl.innerHTML = Array.from({ length: lineCount }, (_, i) => i + 1).join('\n');
    codeEl.innerHTML = highlightCode(raw, activeTab);
  }

  container.querySelectorAll('[data-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeTab = btn.dataset.tab;
      render();
    });
  });

  expandBtn?.addEventListener('click', () => {
    expanded = !expanded;
    viewer.classList.toggle('is-expanded', expanded);
    expandBtn.textContent = expanded ? 'Collapse' : 'Expand';
  });

  copyBtn?.addEventListener('click', async () => {
    const raw = (item.source[activeTab] || '').trim();
    if (!raw) {
      onToast?.('Nothing to copy on this tab');
      return;
    }
    try {
      await navigator.clipboard.writeText(raw);
      copyBtn.textContent = 'Copied!';
      onToast?.(`Copied ${activeTab.toUpperCase()} source`);
      setTimeout(() => (copyBtn.textContent = 'Copy Code'), 1600);
    } catch {
      onToast?.('Clipboard unavailable in this browser');
    }
  });

  render();
}
