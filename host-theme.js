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
  const key = '__manbei_shoutie_extension__';
  const name = '60度';
  const actionIds = ['ui_preset_import_button', 'ui_preset_export_button', 'ui-preset-delete-button', 'ui-preset-update-button', 'ui-preset-save-button'];
  const suppressedStyles = new Map(), actionAria = new Map(), entries = new Map(), statusLabels = new Map();
  const managerSelector = '#theme-manager-panel, #tm-overlay, .tm-overlay';
  let control = null, lastNativeTheme = '', nativeAtActivation = '';
  let customCssInput = null, originalInputDisabled = false;
  let alive = true, uiOwned = false, syncing = false, queued = false;
  const ctx = () => globalThis.SillyTavern?.getContext?.();
  const ownValue = element => element?.tagName === 'INPUT' ? name : key;
  const isOwnValue = (value, element = control) => value === key || (element?.tagName === 'INPUT' && value === name);
  const nativeName = () => {
    const value = String(ctx()?.powerUserSettings?.theme || '');
    return value && !isOwnValue(value) ? value : '';
  };
  function isControl(element) {
    return element?.id === 'themes' && (element instanceof HTMLSelectElement || element instanceof HTMLInputElement);
  }
  function suppressCustomCss() {
    const style = document.getElementById('custom-style');
    if (!style) return;
    if (!suppressedStyles.has(style)) suppressedStyles.set(style, style.getAttribute('media'));
    if (style.getAttribute('media') !== 'not all') style.setAttribute('media', 'not all');
  }
  function restoreCustomCss() {
    for (const [style, media] of suppressedStyles) {
      if (media == null) style.removeAttribute('media'); else style.setAttribute('media', media);
    }
    suppressedStyles.clear();
  }
  function setActionState(owned) {
    const input = document.getElementById('customCSS');
    if (input && input !== customCssInput) { customCssInput = input; originalInputDisabled = input.disabled; }
    if (customCssInput) customCssInput.disabled = owned || originalInputDisabled;
    for (const id of actionIds) {
      const action = document.getElementById(id);
      if (!action) continue;
      if (owned) {
        if (!actionAria.has(action)) actionAria.set(action, action.getAttribute('aria-disabled'));
        if (action.getAttribute('aria-disabled') !== 'true') action.setAttribute('aria-disabled', 'true');
      } else if (actionAria.has(action)) {
        const old = actionAria.get(action);
        if (old == null) action.removeAttribute('aria-disabled'); else action.setAttribute('aria-disabled', old);
        actionAria.delete(action);
      }
    }
  }
  function refreshDisplay() {
    if (!control || typeof globalThis.$ !== 'function') return;
    const wrapped = globalThis.$(control);
    if (wrapped.data('select2') || control.classList.contains('select2-hidden-accessible')) wrapped.trigger('change.select2');
  }
  function unbindControl() {
    if (control && typeof globalThis.$ === 'function') globalThis.$(control).off('.mistThemeBridge', onJqueryChange);
  }
  function addOption() {
    const list = control?.tagName === 'SELECT' ? control : control?.list;
    if (!list || [...list.options].some(option => option.value === ownValue(control))) return;
    const option = new Option(name, ownValue(control)); option.dataset.mistThemeOption = 'true'; list.append(option);
  }
  function setOwnValue() {
    if (!control) return;
    addOption();
    control.value = ownValue(control); uiOwned = true; refreshDisplay();
  }
  function restoreControl() {
    if (!control || !isOwnValue(control.value)) return;
    if (control.tagName === 'SELECT') {
      const options = [...control.options].filter(option => !isOwnValue(option.value));
      control.value = options.find(option => option.value === lastNativeTheme)?.value || options[0]?.value || '';
    } else control.value = lastNativeTheme;
    refreshDisplay();
  }
  function bindControl(keepValue = false) {
    const next = document.getElementById('themes');
    if (!isControl(next)) return;
    if (next !== control) {
      unbindControl(); control = next; uiOwned = false;
      const saved = nativeName();
      if (saved) lastNativeTheme = saved;
      else if (next.value && !isOwnValue(next.value)) lastNativeTheme = next.value;
      if (!lastNativeTheme && next.options) lastNativeTheme = [...next.options].find(option => option.value && !isOwnValue(option.value))?.value || '';
      if (typeof globalThis.$ === 'function') globalThis.$(next).on('change.mistThemeBridge input.mistThemeBridge', onJqueryChange);
      if (isActive() && !keepValue) { nativeAtActivation = saved || lastNativeTheme; setOwnValue(); }
    }
    addOption();
  }
  function publish(source) {
    window.dispatchEvent(new CustomEvent('60du:theme-state', { detail: { active: isActive(), key, name, nativeTheme: lastNativeTheme, source } }));
  }
  function choose(selected, source, chosen = '') {
    if (!alive) return false;
    bindControl(true);
    if (chosen && !isOwnValue(chosen)) lastNativeTheme = chosen;
    if (selected) {
      const context = ctx();
      if (isOwnValue(context?.powerUserSettings?.theme) && lastNativeTheme) {
        context.powerUserSettings.theme = lastNativeTheme; context.saveSettingsDebounced?.();
      }
      nativeAtActivation = nativeName() || lastNativeTheme;
      if (!isActive()) onSelect(true, { source });
      setOwnValue(); suppressCustomCss(); setActionState(true);
    } else {
      if (isActive()) onSelect(false, { source });
      uiOwned = false; nativeAtActivation = '';
      restoreCustomCss(); setActionState(false); restoreControl();
    }
    syncEntries(); publish(source); return isActive();
  }
  function onThemeChange(event) {
    const target = event.target;
    if (!alive) return;
    // Selecting RedBird's own look is also an appearance switch. Let it take over.
    if (event.type === 'change' && target?.id === 'rbt_look_switch' && target.checked && isActive()) {
      choose(false, 'redbird-look'); return;
    }
    if (!isControl(target) || target !== document.getElementById('themes') || !target.value) return;
    // A datalist may be editable: wait for a committed choice while typing.
    if (event.type === 'input' && !target.readOnly && target.type !== 'hidden' && target === document.activeElement) return;
    bindControl(true);
    if (isOwnValue(target.value, target)) {
      event.stopImmediatePropagation(); choose(true, 'theme-control');
    } else choose(false, 'theme-control', target.value);
  }
  function onJqueryChange(event) { if (!event.originalEvent) onThemeChange(event); }
  function guardNativeActions(event) {
    if (alive && isActive() && event.target instanceof Element && event.target.closest(actionIds.map(id => '#' + id).join(','))) {
      event.preventDefault(); event.stopImmediatePropagation();
    }
  }
  const entryStyle = document.createElement('style'); entryStyle.id = 'mist-theme-bridge-style';
  entryStyle.textContent = '.mist-theme-entry{display:inline-flex!important;align-items:center;flex:0 0 auto;gap:5px;margin:3px 5px;padding:4px 9px;border:0!important;border-radius:3px;background:rgba(127,117,99,.12)!important;color:inherit!important;font:inherit;font-size:12px;line-height:1.5;cursor:pointer}.mist-theme-entry[aria-pressed="true"]{background:rgba(156,129,93,.23)!important}.mist-theme-entry:focus-visible{outline:1px solid currentColor;outline-offset:2px}';
  function syncEntries() {
    if (!entryStyle.isConnected) document.head.append(entryStyle);
    const headers = [...document.querySelectorAll('#theme-manager-header, #theme-manager-panel > header, #tm-overlay .tm-head, .tm-overlay .tm-head')];
    const nativeHost = document.getElementById('UI-presets-block') || control?.parentElement;
    const hosts = new Set(headers);
    if (!document.getElementById('theme-manager-panel') && nativeHost) hosts.add(nativeHost);
    for (const [host, button] of entries) if (!host.isConnected || !hosts.has(host) || !button.isConnected) { button.remove(); entries.delete(host); }
    for (const host of hosts) {
      let button = entries.get(host);
      if (!button) {
        button = document.createElement('button'); button.type = 'button'; button.className = 'mist-theme-entry'; button.textContent = name;
        button.addEventListener('click', event => { event.preventDefault(); event.stopPropagation(); choose(true, 'manager-entry'); });
        host.append(button); entries.set(host, button);
      }
      const pressed = String(isActive());
      if (button.getAttribute('aria-pressed') !== pressed) button.setAttribute('aria-pressed', pressed);
      button.title = isActive() ? '正在使用60度主题' : '切换到60度主题';
    }
    // Managers can show the selector's internal key in their current-theme label.
    // Only adjust that display text; their inventory and native state stay intact.
    for (const label of document.querySelectorAll('#tm-bottom-status .tm-status-text')) {
      if (isActive()) {
        if (label.textContent !== name) { statusLabels.set(label, label.textContent); label.textContent = name; }
      } else if (statusLabels.has(label)) {
        if (label.textContent === name) label.textContent = lastNativeTheme || statusLabels.get(label);
        statusLabels.delete(label);
      }
    }
  }
  function sync() {
    if (!alive || syncing) return;
    syncing = true;
    try {
      const saved = nativeName();
      // Do not snap the control back: managers can apply a theme without events.
      if (isActive() && control?.isConnected && uiOwned && control.value && !isOwnValue(control.value) &&
          !(control instanceof HTMLInputElement && !control.readOnly && control === document.activeElement)) {
        choose(false, 'external-control', control.value);
      } else if (isActive() && saved && nativeAtActivation && saved !== nativeAtActivation) {
        choose(false, 'external-theme', saved);
      }
      bindControl();
      if (!isActive() && saved) lastNativeTheme = saved;
      if (isActive()) suppressCustomCss(); else restoreCustomCss();
      setActionState(isActive()); syncEntries();
    } finally { syncing = false; }
  }
  function scheduleSync() {
    if (!alive || queued) return;
    queued = true; queueMicrotask(() => { queued = false; sync(); });
  }
  const previousApi = window.SixtyDegreesTheme;
  const api = { key, name, get active() { return isActive(); }, get nativeTheme() { return lastNativeTheme; },
    activate: () => choose(true, 'api'), deactivate: () => choose(false, 'api') };
  window.SixtyDegreesTheme = api;
  function onRequest(event) { if (typeof event.detail?.active === 'boolean') choose(event.detail.active, 'request'); }
  document.addEventListener('click', guardNativeActions, true);
  window.addEventListener('change', onThemeChange, true); window.addEventListener('input', onThemeChange, true);
  window.addEventListener('60du:theme-request', onRequest);
  const headObserver = new MutationObserver(scheduleSync); headObserver.observe(document.head, { childList: true, subtree: true });
  const rootObserver = new MutationObserver(scheduleSync); rootObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['style'] });
  const uiObserver = new MutationObserver(records => {
    for (const record of records) {
      const target = record.target instanceof Element ? record.target : record.target.parentElement;
      if (target?.closest('#chat')) continue;
      if (target?.closest(managerSelector) || target === control?.parentElement ||
          [...record.addedNodes, ...record.removedNodes].some(node => node instanceof Element &&
            (node.matches('#themes, ' + managerSelector) || node.querySelector('#themes, ' + managerSelector)))) { scheduleSync(); break; }
    }
  });
  uiObserver.observe(document.body, { childList: true, subtree: true });
  const retry = setInterval(sync, 500);
  sync();
  return () => {
    alive = false; clearInterval(retry); headObserver.disconnect(); rootObserver.disconnect(); uiObserver.disconnect();
    document.removeEventListener('click', guardNativeActions, true);
    window.removeEventListener('change', onThemeChange, true); window.removeEventListener('input', onThemeChange, true);
    window.removeEventListener('60du:theme-request', onRequest); unbindControl();
    restoreCustomCss(); setActionState(false); restoreControl();
    const list = control?.tagName === 'SELECT' ? control : control?.list;
    list?.querySelectorAll('option[data-mist-theme-option="true"]').forEach(option => option.remove());
    // Earlier releases used the same sentinel without a data marker.
    list?.querySelector('option[value="' + key + '"]')?.remove(); refreshDisplay();
    for (const label of statusLabels.keys()) if (label.isConnected && label.textContent === name) label.textContent = lastNativeTheme || statusLabels.get(label);
    statusLabels.clear();
    for (const button of entries.values()) button.remove(); entries.clear(); entryStyle.remove();
    if (window.SixtyDegreesTheme === api) {
      if (previousApi === undefined) delete window.SixtyDegreesTheme; else window.SixtyDegreesTheme = previousApi;
    }
  };
}
