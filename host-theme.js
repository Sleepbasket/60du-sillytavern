// Keep a small selector bridge alive while the extension is enabled. The
// native theme name remains untouched; only the visible selector has an extra
// option for the extension's CSS and JavaScript theme.
// Browser app chrome reads this metadata instead of the page's CSS variables.
export function initBrowserTheme() {
  const saved = new Map();
  const ownWrites = new Map();
  let color = '';
  let alive = true;
  function sync() {
    if (!alive || !color) return;
    let tags = [...document.head.querySelectorAll('meta[name="theme-color"]')];
    if (!tags.length) {
      const tag = document.createElement('meta');
      tag.name = 'theme-color';
      saved.set(tag, { created: true });
      document.head.append(tag);
      tags = [tag];
    }
    for (const tag of tags) {
      if (!saved.has(tag)) saved.set(tag, { content: tag.getAttribute('content') });
      if (tag.getAttribute('content') !== color) {
        ownWrites.set(tag, (ownWrites.get(tag) || 0) + 1);
        tag.setAttribute('content', color);
      }
    }
  }
  const observer = new MutationObserver(records => {
    for (const record of records) if (record.type === 'attributes' && record.attributeName === 'content') {
      const count = ownWrites.get(record.target) || 0;
      if (count) ownWrites.set(record.target, count - 1);
    }
    sync();
  });
  observer.observe(document.head, { childList: true, subtree: true, attributes: true, attributeFilter: ['name', 'content'] });
  return {
    update(night) { color = night ? '#242522' : '#F8F7F1'; sync(); },
    cleanup() {
      alive = false;
      // A jQuery-only native switch can update the chrome before our handler
      // runs. Preserve that pending native write, even if its color matches ours.
      const pending = new Map();
      for (const record of observer.takeRecords()) if (record.type === 'attributes' && record.attributeName === 'content')
        pending.set(record.target, (pending.get(record.target) || 0) + 1);
      observer.disconnect();
      for (const [tag, original] of saved) {
        if ((pending.get(tag) || 0) > (ownWrites.get(tag) || 0) || tag.getAttribute('content') !== color) continue;
        if (original.created) tag.remove();
        else if (original.content == null) tag.removeAttribute('content');
        else tag.setAttribute('content', original.content);
      }
      saved.clear();
      ownWrites.clear();
    }
  };
}

export function initHostTheme({ isActive, onSelect }) {
  const optionValue = '__manbei_shoutie_extension__';
  const actionIds = [
    'ui_preset_import_button', 'ui_preset_export_button',
    'ui-preset-delete-button', 'ui-preset-update-button',
    'ui-preset-save-button'
  ];
  const suppressedStyles = new Map();
  const actionAria = new Map();
  let select = null;
  let lastNativeTheme = '';
  let customCssInput = null;
  let originalInputDisabled = false;
  let alive = true;

  function suppressCustomCss() {
    const style = document.getElementById('custom-style');
    if (!style) return;
    if (!suppressedStyles.has(style)) suppressedStyles.set(style, style.getAttribute('media'));
    if (style.getAttribute('media') !== 'not all') style.setAttribute('media', 'not all');
  }
  function restoreCustomCss() {
    for (const [style, media] of suppressedStyles) {
      if (media == null) style.removeAttribute('media');
      else style.setAttribute('media', media);
    }
    suppressedStyles.clear();
  }
  function setActionState(owned) {
    const input = document.getElementById('customCSS');
    if (input && input !== customCssInput) {
      customCssInput = input;
      originalInputDisabled = input.disabled;
    }
    if (customCssInput) customCssInput.disabled = owned || originalInputDisabled;
    for (const id of actionIds) {
      const action = document.getElementById(id);
      if (!action) continue;
      if (owned) {
        if (!actionAria.has(action)) actionAria.set(action, action.getAttribute('aria-disabled'));
        action.setAttribute('aria-disabled', 'true');
      } else if (actionAria.has(action)) {
        const old = actionAria.get(action);
        if (old == null) action.removeAttribute('aria-disabled');
        else action.setAttribute('aria-disabled', old);
        actionAria.delete(action);
      }
    }
  }
  function guardNativeActions(event) {
    if (!alive || !isActive()) return;
    const target = event.target;
    if (!(target instanceof Element)) return;
    if (!target.closest(actionIds.map(id => '#' + id).join(','))) return;
    event.preventDefault();
    event.stopImmediatePropagation();
  }
  function onThemeChange(event) {
    const target = event.target;
    if (!alive || !(target instanceof HTMLSelectElement) || target.id !== 'themes' ||
        target !== document.getElementById('themes')) return;
    const chosen = target.value;
    if (!chosen) return;
    bindSelect(true);
    if (chosen === optionValue) {
      // The native handler only knows saved JSON themes. Keep its actual theme
      // name intact while showing the extension's option in the selector.
      event.stopImmediatePropagation();
      // A jQuery-only change may have reached the host first. Its normal theme
      // list does not contain our extension option; retain the real saved name.
      const ctx = globalThis.SillyTavern?.getContext?.();
      if (ctx?.powerUserSettings?.theme === optionValue && lastNativeTheme) {
        ctx.powerUserSettings.theme = lastNativeTheme;
        ctx.saveSettingsDebounced?.();
      }
      if (!isActive()) onSelect(true);
      sync();
      return;
    }
    if (chosen) lastNativeTheme = chosen;
    if (isActive()) onSelect(false);
    restoreCustomCss();
    setActionState(false);
    // Let SillyTavern's own change handler apply and save the chosen theme.
  }
  function onJqueryThemeChange(event) {
    // Native events are already handled on window capture. Select2 and other
    // theme pickers can emit a jQuery-only change with no native event.
    if (!event.originalEvent) onThemeChange(event);
  }
  function unbindSelect() {
    if (select && typeof globalThis.$ === 'function')
      globalThis.$(select).off('change.mistThemeBridge', onJqueryThemeChange);
  }
  function refreshSelectDisplay() {
    if (!select || typeof globalThis.$ !== 'function') return;
    const wrapped = globalThis.$(select);
    if (wrapped.data('select2') || select.classList.contains('select2-hidden-accessible'))
      wrapped.trigger('change.select2');
  }
  function bindSelect(keepValue = false) {
    const next = document.getElementById('themes');
    if (!next || !next.options.length) return;
    if (next !== select) {
      unbindSelect();
      select = next;
      const saved = globalThis.SillyTavern?.getContext?.()?.powerUserSettings?.theme;
      if (saved && saved !== optionValue) lastNativeTheme = saved;
      else if (next.value && next.value !== optionValue) lastNativeTheme = next.value;
      if (!lastNativeTheme) lastNativeTheme = [...next.options].find(option => option.value && option.value !== optionValue)?.value || '';
      if (typeof globalThis.$ === 'function')
        globalThis.$(next).on('change.mistThemeBridge', onJqueryThemeChange);
    }
    if (!select.querySelector('option[value="' + optionValue + '"]')) {
      select.append(new Option('60度', optionValue));
    }
    // Do not unlock a select while another extension is fetching its theme.
    if (!keepValue && isActive() && select.value !== optionValue) {
      select.value = optionValue;
      refreshSelectDisplay();
    }
  }
  function sync() {
    if (!alive) return;
    bindSelect();
    if (isActive()) suppressCustomCss();
    else restoreCustomCss();
    setActionState(isActive());
  }

  document.addEventListener('click', guardNativeActions, true);
  // Window capture runs before document-level lazy loaders. Only the extension
  // option is consumed; native choices continue to the host/other extensions.
  window.addEventListener('change', onThemeChange, true);
  const headObserver = new MutationObserver(sync);
  headObserver.observe(document.head, { childList: true, subtree: true });
  const retry = setInterval(sync, 1200);
  sync();

  return () => {
    alive = false;
    headObserver.disconnect();
    clearInterval(retry);
    document.removeEventListener('click', guardNativeActions, true);
    window.removeEventListener('change', onThemeChange, true);
    restoreCustomCss();
    setActionState(false);
    unbindSelect();
    if (select) {
      if (select.value === optionValue) {
        const fallback = [...select.options].find(option => option.value === lastNativeTheme)
          || [...select.options].find(option => option.value !== optionValue);
        if (fallback) select.value = fallback.value;
      }
      select.querySelector('option[value="' + optionValue + '"]')?.remove();
      refreshSelectDisplay();
    }
  };
}
