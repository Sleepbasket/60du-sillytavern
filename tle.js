// Keep the theme's navigation and home while delegating TLE actions to TLE.
// No TLE source, storage values, host handlers or module methods are replaced.
export function initTLE() {
  const doc = document, body = doc.body;
  const style = doc.createElement('link'); style.rel = 'stylesheet'; style.id = 'mist-tle-link';
  style.href = new URL('./tle.css?v=0.9.0', import.meta.url).href; doc.head.append(style);
  const dock = doc.createElement('div'); dock.id = 'mist-tle-tools'; dock.hidden = true;
  const trigger = doc.createElement('button'); trigger.type = 'button'; trigger.id = 'mist-tle-toggle';
  trigger.title = 'TLE 工具'; trigger.setAttribute('aria-label', '展开TLE工具'); trigger.setAttribute('aria-expanded', 'false'); trigger.setAttribute('aria-controls', 'mist-tle-menu');
  trigger.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>';
  dock.append(trigger);
  const menu = doc.createElement('div'); menu.id = 'mist-tle-menu'; menu.hidden = true; menu.setAttribute('aria-label', 'TLE 工具');
  const targets = {
    engine: ['TLE 设置', '#tle-nav-entry > button'],
    organizer: ['整理侠', '#tle-organizer-entry > .drawer-toggle'],
    search: ['全局搜索', '#tle-workspace-search'],
    persona: ['切换身份', '#tle-workspace-greeting-toggle'],
    info: ['信息快切', null],
    session: ['会话侠', '#tle-chat-tools-toggle'],
    diagnostic: ['诊断', '#tle-diagnostic-float']
  };
  for (const [action, [name]] of Object.entries(targets)) {
    const button = doc.createElement('button'); button.type = 'button'; button.dataset.mistTleAction = action; button.textContent = name; menu.append(button);
  }
  body.append(menu);
  let alive = true, engine = null, holder = null, frame = 0, moving = false;
  let home = null, homeWanted = true, homeControl = null, homeNote = null;
  let panelClose = null, infoClose = null;
  const subscriptions = [];
  const currentCore = () => window.__TAVERN_LAYOUT_ENGINE_V02__;
  const isOpen = node => node?.classList.contains('openDrawer');
  const ownedButton = selector => doc.querySelector(selector);
  function flag(name, value) { if (body.classList.contains(name) !== value) body.classList.toggle(name, value); }
  function closeMenu(focus = false) {
    menu.hidden = true; trigger.setAttribute('aria-expanded', 'false');
    if (focus && trigger.isConnected && !dock.hidden) trigger.focus({ preventScroll: true });
  }
  function closeInfo() { flag('mist-tle-info-open', false); }
  function fitMenu() {
    if (menu.hidden) return;
    const rect = trigger.getBoundingClientRect(), viewport = window.visualViewport;
    const left = viewport?.offsetLeft || 0, top = viewport?.offsetTop || 0;
    const width = viewport?.width || window.innerWidth, height = viewport?.height || window.innerHeight;
    menu.style.left = Math.max(left + 8, Math.min(rect.right - menu.offsetWidth, left + width - menu.offsetWidth - 8)) + 'px';
    menu.style.top = Math.max(top + 4, Math.min(rect.bottom + 6, top + height - menu.offsetHeight - 8)) + 'px';
  }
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
  function closeOwnedPanels(except = '') {
    if (moving) return;
    moving = true;
    try {
      if (except !== 'engine' && isOpen(doc.getElementById('tle-control-panel'))) ownedButton(targets.engine[1])?.click();
      if (except !== 'organizer' && isOpen(doc.getElementById('tle-organizer-panel'))) ownedButton(targets.organizer[1])?.click();
      if (except !== 'search' && !doc.getElementById('tle-global-search-panel')?.hidden) ownedButton('#tle-global-search-panel .tle-search-close')?.click();
      if (except !== 'session' && isOpen(doc.getElementById('tle-chat-tools-panel'))) ownedButton('#tle-chat-tools-panel [data-chat-tools-close]')?.click();
      if (except !== 'persona' && except !== 'info') doc.querySelectorAll('[data-tle-quick-panel] .tle-quick-close').forEach(button => button.click());
    } finally { moving = false; }
  }
  function closeNativePanels() {
    for (const drawer of holder?.children || []) {
      if (drawer.id === 'tle-organizer-entry') continue;
      const content = drawer.querySelector?.(':scope > .drawer-content');
      if (isOpen(content) && !content.classList.contains('pinnedOpen')) drawer.querySelector(':scope > .drawer-toggle .drawer-icon')?.click();
    }
  }
  function activate(action) {
    if (!engine || engine.state?.destroyed) return;
    closeMenu(); closeInfo();
    if (action === 'info') { closeOwnedPanels(); closeNativePanels(); flag('mist-tle-info-open', true); return; }
    const target = ownedButton(targets[action]?.[1]);
    if (!target || target.disabled || target.hidden) return;
    closeOwnedPanels(action); closeNativePanels();
    const settingsPanel = doc.getElementById('mist-panel');
    if (settingsPanel && !settingsPanel.hidden) settingsPanel.querySelector('.mist-close')?.click();
    target.click();
  }
  menu.addEventListener('click', event => {
    const button = event.target.closest('button[data-mist-tle-action]');
    if (button && !button.disabled) activate(button.dataset.mistTleAction);
  });
  trigger.addEventListener('click', event => {
    event.preventDefault(); event.stopPropagation();
    const open = menu.hidden;
    closeInfo();
    if (!open) { closeMenu(); return; }
    for (const button of menu.children) {
      const action = button.dataset.mistTleAction;
      const node = targets[action][1] && ownedButton(targets[action][1]);
      button.disabled = action === 'info' ? !doc.querySelector('.tle-sidebar-info:not([hidden])') : !node || node.disabled || node.hidden;
    }
    menu.hidden = false; trigger.setAttribute('aria-expanded', 'true'); fitMenu();
    menu.querySelector('button:not(:disabled)')?.focus({ preventScroll: true });
  });
  function removeHooks(restore) {
    subscriptions.splice(0).forEach(off => { try { off?.(); } catch {} });
    releaseHome(restore); closeMenu(); closeInfo();
    panelClose?.remove(); panelClose = null; infoClose?.remove(); infoClose = null;
  }
  function sync() {
    if (!alive) return;
    const next = currentCore();
    const enabled = next && next.ready !== false && next.state?.destroyed !== true && doc.getElementById('tle-nav-entry') && doc.getElementById('tle-core-style');
    const bar = doc.getElementById('top-settings-holder');
    if (!enabled || !bar) {
      holderObserver.disconnect(); removeHooks(false); engine = null; holder = null; dock.hidden = true; dock.remove(); flag('mist-tle', false); return;
    }
    if (next !== engine) {
      removeHooks(false); engine = next;
      for (const type of ['module:started', 'module:stopped', 'module:failed']) {
        const off = engine.modules?.events?.on?.(type, payload => {
          if ((payload?.id || payload?.moduleId) === 'gallery.home') schedule();
        });
        if (typeof off === 'function') subscriptions.push(off);
      }
    }
    if (bar !== holder) {
      holderObserver.disconnect(); holder = bar;
      holderObserver.observe(bar, { childList: true });
    }
    if (dock.parentElement !== holder) holder.insertBefore(dock, holder.querySelector('#mist-pacman'));
    dock.hidden = false; flag('mist-tle', true);
    suspendHome();
    const panel = doc.getElementById('tle-control-panel');
    if (panel && !panelClose?.isConnected) {
      panelClose = doc.createElement('button'); panelClose.type = 'button'; panelClose.className = 'mist-tle-panel-close'; panelClose.textContent = '×'; panelClose.setAttribute('aria-label', '关闭TLE设置');
      panelClose.addEventListener('click', () => { if (isOpen(panel)) ownedButton(targets.engine[1])?.click(); trigger.focus({ preventScroll: true }); });
      panel.prepend(panelClose);
    }
    const station = doc.querySelector('.tle-sidebar-info');
    if (station && !infoClose?.isConnected) {
      infoClose = doc.createElement('button'); infoClose.type = 'button'; infoClose.className = 'mist-tle-panel-close'; infoClose.textContent = '×'; infoClose.setAttribute('aria-label', '关闭信息快切');
      infoClose.addEventListener('click', closeInfo); station.prepend(infoClose);
    }
    fitMenu();
  }
  function schedule() {
    if (alive && !frame) frame = requestAnimationFrame(() => { frame = 0; sync(); });
  }
  const watched = '#top-settings-holder, #tle-control-panel, #tle-nav-entry, #tle-core-style, #freesia-gallery-home-style';
  const structural = records => {
    if (records.some(record => [...record.addedNodes, ...record.removedNodes].some(node => node.nodeType === 1 && (node.matches(watched) || node.querySelector(watched))))) schedule();
  };
  const bodyObserver = new MutationObserver(schedule);
  bodyObserver.observe(body, { attributes: true, attributeFilter: ['data-tle-nav', 'class'] });
  const pageObserver = new MutationObserver(structural); pageObserver.observe(body, { childList: true });
  const headObserver = new MutationObserver(structural); headObserver.observe(doc.head, { childList: true });
  const holderObserver = new MutationObserver(schedule);
  function press(event) {
    const target = event.target;
    if (!engine || moving || !(target instanceof Element)) return;
    if (!target.closest('#mist-tle-tools, #mist-tle-menu')) closeMenu();
    if (!target.closest('.tle-sidebar-info, #mist-tle-menu, #mist-tle-tools, [data-tle-quick-panel]')) closeInfo();
    const toggle = target.closest('#top-settings-holder > .drawer > .drawer-toggle');
    if (toggle && !toggle.closest('#tle-organizer-entry')) closeOwnedPanels();
  }
  function key(event) {
    if (!engine || event.key !== 'Escape') return;
    if (!menu.hidden) { event.preventDefault(); event.stopPropagation(); closeMenu(true); }
    closeInfo();
  }
  window.addEventListener('mousedown', press, { capture: true, passive: true });
  window.addEventListener('touchstart', press, { capture: true, passive: true });
  window.addEventListener('click', press, true);
  window.addEventListener('keydown', key, true);
  window.addEventListener('resize', fitMenu, { passive: true });
  window.visualViewport?.addEventListener('resize', fitMenu, { passive: true });
  sync();
  return () => {
    alive = false; if (frame) cancelAnimationFrame(frame);
    bodyObserver.disconnect(); pageObserver.disconnect(); headObserver.disconnect(); holderObserver.disconnect();
    removeHooks(true); engine = holder = null;
    dock.remove(); menu.remove(); style.remove(); flag('mist-tle', false);
    window.removeEventListener('mousedown', press, true); window.removeEventListener('touchstart', press, true); window.removeEventListener('click', press, true); window.removeEventListener('keydown', key, true);
    window.removeEventListener('resize', fitMenu); window.visualViewport?.removeEventListener('resize', fitMenu);
  };
}
