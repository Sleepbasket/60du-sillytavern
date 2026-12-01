// Keep RedBird's own navigation nodes and handlers. Only their presentation is
// folded into an island; nothing is cloned, reparented or reimplemented.
export function initRedbird() {
  const body = document.body;
  const cleanupNavigation = initRedbirdNavigation();
  let navOriginal = null;
  let alive = true, queued = false, nav = null, shellRoot = null;
  let seenLookControl = null;
  const context = () => globalThis.SillyTavern?.getContext?.();
  const themeSettings = () => context()?.extensionSettings?.manbei_shoutie;
  let restoreOriginalLook = themeSettings()?.redbirdLookSuspended === true;
  function rememberLook(value) {
    const saved = themeSettings();
    if (!saved) return;
    if (value) saved.redbirdLookSuspended = true; else delete saved.redbirdLookSuspended;
    context()?.saveSettingsDebounced?.();
  }
  const island = document.createElement('div'); island.id = 'mist-rbt-island'; island.hidden = true;
  const button = document.createElement('button'); button.type = 'button'; button.id = 'mist-rbt-toggle';
  button.setAttribute('aria-expanded', 'false'); button.setAttribute('aria-label', '展开红鸟工具');
  button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 8h11v5a5 5 0 0 1-10 0V8Zm11 1h2a3 3 0 0 1 0 6h-2M4 20h15M9 3v2m4-2v2"/></svg><span>红鸟</span><i aria-hidden="true"></i>';
  island.append(button); body.append(island);
  function bodyClass(name, value) { if (body.classList.contains(name) !== value) body.classList.toggle(name, value); }
  function setOpen(value, restoreFocus = false) {
    const open = !!value && !!nav?.isConnected && body.classList.contains('mist-redbird');
    const hadFocus = nav?.contains(document.activeElement);
    bodyClass('mist-rbt-island-open', open);
    button.setAttribute('aria-expanded', String(open));
    button.setAttribute('aria-label', open ? '收起红鸟工具' : '展开红鸟工具');
    if (!open && restoreFocus && hadFocus) button.focus();
    fit();
  }
  function fit() {
    if (!alive || !nav?.isConnected) return;
    const viewport = window.visualViewport;
    const bottom = (viewport?.offsetTop || 0) + (viewport?.height || window.innerHeight);
    const available = Math.max(80, Math.floor(bottom - nav.getBoundingClientRect().top - 12));
    const value = available + 'px';
    if (nav.style.getPropertyValue('--mist-rbt-max-height') !== value) nav.style.setProperty('--mist-rbt-max-height', value);
  }
  function syncLook() {
    const checkbox = document.getElementById('rbt_look_switch');
    if (!checkbox) { seenLookControl = null; return; }
    if (checkbox === seenLookControl) return;
    seenLookControl = checkbox;
    if (checkbox.checked) {
      // Choosing 60度 owns the appearance. Use RedBird's native setting handler,
      // which also stops its optional phone message rearrangement.
      restoreOriginalLook = true; rememberLook(true);
      checkbox.checked = false;
      checkbox.dispatchEvent(new Event('change', { bubbles: true }));
    }
  }
  function restoreNav() {
    if (!nav || !navOriginal) return;
    if (navOriginal.id == null) nav.removeAttribute('id'); else nav.id = navOriginal.id;
    if (navOriginal.height) nav.style.setProperty('--mist-rbt-max-height', navOriginal.height, navOriginal.priority);
    else nav.style.removeProperty('--mist-rbt-max-height');
    navOriginal = null;
  }
  function sync() {
    if (!alive) return;
    syncLook();
    const nextRoot = document.getElementById('rbt-shell-root');
    if (nextRoot !== shellRoot) {
      navObserver.disconnect(); shellRoot = nextRoot;
      if (shellRoot) navObserver.observe(shellRoot, { childList: true, subtree: true });
    }
    const next = body.classList.contains('rbt-shell') ? shellRoot?.querySelector('.rbt-nav') : null;
    if (next !== nav) {
      setOpen(false); restoreNav(); nav = next || null;
      if (nav) {
        navOriginal = { id: nav.getAttribute('id'), height: nav.style.getPropertyValue('--mist-rbt-max-height'), priority: nav.style.getPropertyPriority('--mist-rbt-max-height') };
        if (!nav.id) nav.id = 'mist-rbt-native-nav';
        button.setAttribute('aria-controls', nav.id);
      } else button.removeAttribute('aria-controls');
    }
    const enabled = !!nav;
    bodyClass('mist-redbird', enabled); island.hidden = !enabled;
    if (!enabled || body.classList.contains('rbt-nav-open')) setOpen(false);
    fit();
  }
  function schedule() {
    if (!alive || queued) return;
    queued = true; queueMicrotask(() => { queued = false; sync(); });
  }
  const navObserver = new MutationObserver(schedule);
  const observer = new MutationObserver(schedule);
  observer.observe(body, { childList: true, attributes: true, attributeFilter: ['class'] });
  // Extension settings are normally created before the shell. A late-loaded
  // RedBird still gets noticed without watching every streamed chat token.
  const settingsObserver = new MutationObserver(records => {
    if (records.some(record => [...record.addedNodes].some(node => node instanceof Element &&
      (node.id === 'rbt_look_switch' || node.querySelector('#rbt_look_switch'))))) schedule();
  });
  const extensions = document.getElementById('extensions_settings2') || document.getElementById('extensions_settings');
  if (extensions) settingsObserver.observe(extensions, { childList: true, subtree: true });
  function outside(event) {
    if (!(event.target instanceof Element)) return;
    if (!event.target.closest('#mist-rbt-island, .rbt-nav, .rbt-float-menu, .rbt-asheet-wrap, .rbt-menu')) setOpen(false);
  }
  function escape(event) { if (event.key === 'Escape' && !event.defaultPrevented) setOpen(false, true); }
  button.addEventListener('click', () => setOpen(!body.classList.contains('mist-rbt-island-open')));
  document.addEventListener('pointerdown', outside); document.addEventListener('keydown', escape);
  window.addEventListener('resize', fit, { passive: true });
  window.visualViewport?.addEventListener('resize', fit, { passive: true });
  sync();
  return ({ restoreLook = false } = {}) => {
    cleanupNavigation();
    alive = false; observer.disconnect(); navObserver.disconnect(); settingsObserver.disconnect();
    document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', escape);
    window.removeEventListener('resize', fit); window.visualViewport?.removeEventListener('resize', fit);
    bodyClass('mist-rbt-island-open', false); bodyClass('mist-redbird', false); island.remove();
    restoreNav(); nav = null; shellRoot = null; seenLookControl = null;
    if (restoreLook && restoreOriginalLook) {
      const checkbox = document.getElementById('rbt_look_switch');
      if (checkbox && !checkbox.checked) {
        checkbox.checked = true;
        checkbox.dispatchEvent(new Event('change', { bubbles: true }));
      } else if (!checkbox && context()?.extensionSettings?.redbird_tools) {
        // RedBird may initialize after us; its next applyLook reads this setting.
        context().extensionSettings.redbird_tools.look = true;
      }
    }
    // A native theme switch intentionally leaves RedBird's look off, so that
    // the newly chosen appearance can take over. A reload keeps this memory.
    if (restoreOriginalLook) rememberLook(false);
  };
}

// RedBird normally hides the native toolbar and pins its sheets for the
// duration of outside presses. With our toolbar restored, retire the previous
// sheet BEFORE that document-level guard runs. Native toggles still own icons,
// close hooks and pin preferences; no foreign listeners or DOM are replaced.
function initRedbirdNavigation() {
  const bar = document.getElementById('top-settings-holder');
  if (!bar) return () => {};
  let closing = false;
  let pinsAtPress = null, pressTime = -Infinity;
  const protectedSurface = [
    'dialog[open]', '.popup', '#dialogue_popup', '#shadow_popup', '#world_popup',
    '.ui-widget', '.select2-container', '.select2-dropdown', '.select2-results',
    '#toast-container', '.rbt-asheet-wrap', '.rbt-sheet', '.rbt-float-menu',
    '.rbt-menu', '.rbt-menu-portal', '.rbt-more-menu', '.rbt-imp',
    '#theme-manager-panel', '#tm-overlay', '.tm-overlay'
  ].join(',');
  function active() {
    const c = document.body.classList;
    return c.contains('mist-ui-ready') && c.contains('mist-redbird') && c.contains('rbt-shell');
  }
  function contentFor(toggle) {
    const drawer = toggle?.parentElement;
    return drawer?.parentElement === bar ? drawer.querySelector(':scope > .drawer-content') : null;
  }
  function destination(target) {
    const toggle = target.closest('.drawer-toggle');
    if (contentFor(toggle)) return contentFor(toggle);
    const opener = target.closest('.drawer-opener[data-target]');
    const drawer = opener && document.getElementById(opener.dataset.target);
    if (drawer?.parentElement === bar) return drawer.querySelector(':scope > .drawer-content');
    // Our quick entries use the same native toggles, including per-user targets.
    const shortcut = target.closest('#mist-shortcuts [data-shortcut]');
    if (shortcut) {
      const holder = document.getElementById(shortcut.dataset.mistDrawerTarget);
      if (holder?.parentElement === bar) return holder.querySelector(':scope > .drawer-content');
    }
    return null;
  }
  function closeOthers(except, newlyOpened = false) {
    closing = true;
    try {
      for (const drawer of bar.children) {
        const content = drawer.querySelector?.(':scope > .drawer-content');
        if (!content || content === except || !content.classList.contains('openDrawer')) continue;
        // A native page can also be opened by a jQuery-only RedBird menu action.
        // Its brief guard pins are not a user's stored pin preference.
        const transientPin = newlyOpened && pinsAtPress && performance.now() - pressTime < 1000 && !pinsAtPress.has(content);
        if (content.classList.contains('pinnedOpen') && !transientPin) continue;
        drawer.querySelector(':scope > .drawer-toggle')?.click();
      }
      const dock = document.querySelector('.rbt-dock');
      if (dock && getComputedStyle(dock).display !== 'none') dock.querySelector('.rbt-titlebar-x')?.click();
    } finally { closing = false; }
  }
  function press(event) {
    if (closing || !active() || (event.type === 'mousedown' && event.button !== 0)) return;
    const target = event.target instanceof Element ? event.target : event.target?.parentElement;
    if (!target) return;
    pinsAtPress = target.closest('.openDrawer') ? null : new WeakSet(bar.querySelectorAll('.drawer-content.pinnedOpen'));
    pressTime = performance.now();
    if (target.closest(protectedSurface)) return;
    const next = destination(target);
    if (!next && target.closest('.drawer-content.openDrawer, .rbt-dock, #mist-panel')) return;
    closeOthers(next);
  }
  function keyboardOrProgrammaticClick(event) {
    if (closing || !active() || !(event.target instanceof Element)) return;
    const next = destination(event.target);
    if (next) closeOthers(next);
  }
  // window capture precedes RedBird's document capture and the native html
  // outside-dismiss handler on both mouse and touch compatibility sequences.
  window.addEventListener('mousedown', press, { capture: true, passive: true });
  window.addEventListener('touchstart', press, { capture: true, passive: true });
  window.addEventListener('click', keyboardOrProgrammaticClick, true);
  const observer = new MutationObserver(records => {
    if (closing || !active()) return;
    let opened = null;
    for (const record of records) {
      const content = record.target;
      if (content.parentElement?.parentElement !== bar || !content.classList.contains('drawer-content')) continue;
      if (!/(^|\s)openDrawer(\s|$)/.test(record.oldValue || '') && content.classList.contains('openDrawer')) opened = content;
    }
    if (opened) closeOthers(opened, true);
  });
  observer.observe(bar, { subtree: true, attributes: true, attributeFilter: ['class'], attributeOldValue: true });
  return () => {
    observer.disconnect(); pinsAtPress = null;
    window.removeEventListener('mousedown', press, true);
    window.removeEventListener('touchstart', press, true);
    window.removeEventListener('click', keyboardOrProgrammaticClick, true);
  };
}
