// Keep the theme header separate from TLE's native rail. Only theme-owned
// controls move; TLE's drawers, listeners, workspaces and preferences stay put.
export function initTLE({ setToolbarHost = () => {}, collapseToolbar = () => {}, expandToolbar = () => {}, closeSettings = () => {} } = {}) {
  const doc = document, body = doc.body;
  const style = doc.createElement('link'); style.rel = 'stylesheet'; style.id = 'mist-tle-link';
  style.href = new URL('./tle.css?v=0.9.1', import.meta.url).href; doc.head.append(style);
  const header = doc.createElement('div'); header.id = 'mist-tle-topbar';
  const dock = doc.createElement('div'); dock.id = 'mist-tle-tools';
  const trigger = doc.createElement('button'); trigger.type = 'button'; trigger.id = 'mist-tle-toggle';
  trigger.setAttribute('aria-controls', 'top-settings-holder');
  trigger.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>';
  dock.append(trigger);
  const media = window.matchMedia('(max-width: 1000px)');
  let alive = true, engine = null, holder = null, frame = 0, attached = false;
  let home = null, homeWanted = true, homeControl = null, homeNote = null;
  let panelClose = null, dockedMobileOpen = false, railWasOpen = false;
  let wasFloating = null;
  const subscriptions = [];
  const currentCore = () => window.__TAVERN_LAYOUT_ENGINE_V02__;
  const isOpen = node => node?.classList.contains('openDrawer');
  function flag(name, value) { if (body.classList.contains(name) !== value) body.classList.toggle(name, value); }
  function restoreControl() {
    if (homeControl?.node.isConnected) {
      const { node, checked, disabled, title } = homeControl;
      node.checked = checked; node.disabled = disabled;
      if (title === null) node.removeAttribute('title'); else node.setAttribute('title', title);
    }
    homeNote?.remove(); homeNote = null; homeControl = null;
  }
  function releaseHome(restore) {
    const previous = home; home = null;
    if (restore && previous && window.FreesiaGalleryHome === previous && engine === currentCore() && !engine?.state?.destroyed) previous.setEnabled(homeWanted);
    restoreControl();
  }
  function suspendHome() {
    const control = doc.querySelector('#tle-control-panel [data-tle-setting="record-preview-enabled"]');
    if (control !== homeControl?.node) {
      restoreControl();
      homeWanted = control ? control.checked : true;
      if (control) {
        homeControl = { node: control, checked: control.checked, disabled: control.disabled, title: control.getAttribute('title') };
        control.checked = false; control.disabled = true;
        control.title = '使用60度茶包首页；退出60度后恢复原选择';
        homeNote = doc.createElement('small'); homeNote.className = 'mist-tle-home-note';
        homeNote.textContent = '当前使用60度茶包首页，退出60度后恢复原选择。';
        control.closest('label')?.after(homeNote);
      }
    }
    const next = window.FreesiaGalleryHome;
    if (next && typeof next.setEnabled === 'function' && (next !== home || doc.getElementById('freesia-gallery-home-style'))) {
      home = next; next.setEnabled(false);
    }
  }

  function closeNativePanels(includePinned = false) {
    for (const drawer of holder?.children || []) {
      const content = drawer.querySelector?.(':scope > .drawer-content');
      if (isOpen(content) && (includePinned || !content.classList.contains('pinnedOpen'))) drawer.querySelector(':scope > .drawer-toggle')?.click();
    }
  }
  function closeRail() {
    const hamburger = doc.getElementById('tle-mobile-hamburger');
    if (body.dataset.tleOverlay === 'open' && hamburger) hamburger.click();
    dockedMobileOpen = false;
  }
  function toggleNavigation(event) {
    event.preventDefault(); event.stopPropagation();
    if (!engine || engine.state?.destroyed) return;
    closeSettings();
    const hamburger = doc.getElementById('tle-mobile-hamburger');
    if (media.matches || body.hasAttribute('data-tle-overlay')) {
      collapseToolbar();
      if (body.hasAttribute('data-tle-overlay') && hamburger) hamburger.click();
      else { dockedMobileOpen = !dockedMobileOpen; if (dockedMobileOpen) closeNativePanels(); }
    } else {
      doc.querySelector('#tle-nav-entry > button')?.click();
    }
    schedule();
  }
  function removeHooks(restore) {
    subscriptions.splice(0).forEach(off => { try { off?.(); } catch {} });
    releaseHome(restore); panelClose?.remove(); panelClose = null;
  }
  function detach(restore) {
    removeHooks(restore); paneObserver.disconnect(); holderObserver.disconnect();
    if (attached) { setToolbarHost(null); attached = false; }
    dock.remove(); header.remove(); holder = null; engine = null;
    dockedMobileOpen = railWasOpen = false;
    wasFloating = null;
    for (const name of ['mist-tle', 'mist-tle-floating', 'mist-tle-nav-open', 'mist-tle-nav-closed', 'mist-tle-sheet-open']) flag(name, false);
  }
  function watchPanels() {
    paneObserver.disconnect();
    for (const panel of doc.querySelectorAll('#top-settings-holder > .drawer > .drawer-content, #tle-control-panel')) paneObserver.observe(panel, { attributes: true, attributeFilter: ['class', 'hidden'] });
  }
  function sync() {
    if (!alive) return;
    const next = currentCore(), bar = doc.getElementById('top-settings-holder');
    const enabled = next && next.ready !== false && next.state?.destroyed !== true && doc.getElementById('tle-nav-entry') && doc.getElementById('tle-core-style') && bar;
    if (!enabled) { detach(false); return; }
    if (next !== engine) {
      removeHooks(false); engine = next;
      for (const type of ['module:started', 'module:stopped', 'module:failed']) {
        const off = engine.modules?.events?.on?.(type, payload => { if ((payload?.id || payload?.moduleId) === 'gallery.home') schedule(); });
        if (typeof off === 'function') subscriptions.push(off);
      }
    }
    if (bar !== holder) {
      holderObserver.disconnect(); holder = bar;
      holderObserver.observe(bar, { childList: true });
      watchPanels();
    }
    if (!attached) {
      body.append(header); flag('mist-tle', true); setToolbarHost(header); attached = true;
    }
    if (dock.parentElement !== header) header.insertBefore(dock, header.querySelector('#mist-pacman'));
    suspendHome();
    const floating = media.matches || body.hasAttribute('data-tle-overlay');
    if (!floating && wasFloating === true) expandToolbar();
    if (floating && wasFloating === false) collapseToolbar();
    wasFloating = floating;
    const railOpen = floating ? (body.hasAttribute('data-tle-overlay') ? body.dataset.tleOverlay === 'open' : dockedMobileOpen) : true;
    flag('mist-tle-floating', floating); flag('mist-tle-nav-open', railOpen); flag('mist-tle-nav-closed', !railOpen);
    const sheetOpen = Boolean(doc.querySelector('#top-settings-holder > .drawer > .drawer-content.openDrawer, #tle-control-panel.openDrawer'));
    flag('mist-tle-sheet-open', sheetOpen);
    if (trigger.getAttribute('aria-expanded') !== String(railOpen)) trigger.setAttribute('aria-expanded', String(railOpen));
    const label = floating ? (railOpen ? '收起TLE导航' : '展开TLE导航') : 'TLE设置（侧栏常驻）';
    if (trigger.getAttribute('aria-label') !== label) { trigger.setAttribute('aria-label', label); trigger.title = label; }
    railWasOpen = railOpen;
    const panel = doc.getElementById('tle-control-panel');
    if (panel && !panelClose?.isConnected) {
      panelClose = doc.createElement('button'); panelClose.type = 'button'; panelClose.className = 'mist-tle-panel-close'; panelClose.textContent = '×'; panelClose.setAttribute('aria-label', '关闭TLE设置');
      panelClose.addEventListener('click', () => { if (isOpen(panel)) doc.querySelector('#tle-nav-entry > button')?.click(); trigger.focus({ preventScroll: true }); });
      panel.prepend(panelClose); watchPanels();
    }
  }
  function schedule() { if (alive && !frame) frame = requestAnimationFrame(() => { frame = 0; sync(); }); }
  const paneObserver = new MutationObserver(schedule);
  const holderObserver = new MutationObserver(() => { watchPanels(); schedule(); });
  const bodyObserver = new MutationObserver(records => {
    if (media.matches && railWasOpen && records.some(r => r.attributeName === 'data-tle-docked') && body.hasAttribute('data-tle-docked')) dockedMobileOpen = true;
    schedule();
  });
  bodyObserver.observe(body, { attributes: true, attributeFilter: ['data-tle-nav', 'data-tle-overlay', 'data-tle-docked', 'class'] });
  const watched = '#top-settings-holder, #tle-control-panel, #tle-nav-entry, #tle-core-style, #freesia-gallery-home-style';
  const structural = records => { if (records.some(record => [...record.addedNodes, ...record.removedNodes].some(node => node.nodeType === 1 && (node.matches(watched) || node.querySelector(watched))))) schedule(); };
  const pageObserver = new MutationObserver(structural); pageObserver.observe(body, { childList: true });
  const headObserver = new MutationObserver(structural); headObserver.observe(doc.head, { childList: true });
  // TLE closes every drawer found in a snapshot when returning to chat. Retire
  // native sheets first so a stale toggle cannot reopen a different panel.
  function onClick(event) {
    if (!engine || !(event.target instanceof Element)) return;
    const target = event.target;
    // Run before TLE's document capture handler treats this external entry as
    // an outside click; otherwise an open rail closes and immediately reopens.
    if (target.closest('#mist-tle-toggle')) { toggleNavigation(event); return; }
    if (target.closest('#tle-chat-shortcut')) { closeSettings(); closeNativePanels(true); dockedMobileOpen = false; }
    if (media.matches && dockedMobileOpen && target.closest('#top-settings-holder > .drawer > .drawer-toggle, .tle-drawer-label, #tle-nav-entry')) dockedMobileOpen = false;
    if (dockedMobileOpen && !target.closest('#top-settings-holder, #mist-tle-tools, [data-tle-quick-panel], #tle-global-search-panel')) dockedMobileOpen = false;
    schedule();
  }
  function onKey(event) {
    if (engine && event.key === 'Escape' && dockedMobileOpen) { dockedMobileOpen = false; schedule(); }
  }
  function onResize() { if (!media.matches) dockedMobileOpen = false; schedule(); }
  window.addEventListener('click', onClick, true);
  window.addEventListener('keydown', onKey, true);
  window.addEventListener('resize', onResize, { passive: true });
  media.addEventListener?.('change', onResize);
  sync();
  return () => {
    alive = false; if (frame) cancelAnimationFrame(frame);
    bodyObserver.disconnect(); pageObserver.disconnect(); headObserver.disconnect();
    closeRail(); detach(true); style.remove();
    window.removeEventListener('click', onClick, true); window.removeEventListener('keydown', onKey, true);
    window.removeEventListener('resize', onResize); media.removeEventListener?.('change', onResize);
  };
}
