import { initTopbar } from './topbar.js?v=0.9.1';
import { initLetter, registerLetterChatSurface } from './letter.js?v=0.9.2';
import { initSignaturePanel, messageSignature } from './signatures.js?v=0.9.2';
import { initTeaHome } from './tea-home.js?v=0.9.0';
import { initReception } from './reception.js';
import { initHostTheme, initBrowserTheme } from './host-theme.js?v=0.7.2';
import { initReading } from './reading.js?v=0.7.1';
import { initBackground } from './background.js?v=0.6.6';
import { migrateBackgrounds, backgroundFor } from './background-settings.js?v=0.6.6';
import { initGalleryPanel } from './gallery-panel.js?v=0.6.6';
import { VERSION, initRelease } from './releases.js?v=0.9.2';
import { initTLE } from './tle.js?v=0.9.1';
import { initRedbird } from './redbird.js?v=0.7.3';
import { initPalette } from './palette.js?v=0.9.2';
import { readingMargins } from './palette-settings.js?v=0.9.2';

const KEY = 'manbei_shoutie';
const DEFAULT = Object.freeze({
  themeActive: true, night: false, font: 100, mobileFont: 100, lineHeight: 175,
  numericMode: false, fontPx: null, mobileFontPx: null, quoteTint: true, indent: false, equalMargins: false, readingMargins: null, palettes: null, signatures: null, dayBackground: 'plain', scope: 'global',
  focus: { x: 50, y: 25, scale: 100 }, characters: {},
  background: 'none', blur: 0, darkness: 55,
  backgroundFocus: { x: 50, y: 50, scale: 100, fit: 'cover' }, backgroundFocusByCharacter: {},
  shortcuts: ['preset', 'api', 'world']
});
const TARGETS = {
  preset: ['预设', 'ai-config-button'],
  api: ['API', 'sys-settings-button'],
  world: ['世界书', 'WI-SP-button'],
  formatting: ['格式', 'advanced-formatting-button'],
  user: ['用户设置', 'user-settings-button'],
  background: ['背景设置', 'backgrounds-button'],
  extensions: ['扩展', 'extensions-settings-button'],
  persona: ['用户角色', 'persona-management-button'],
  characters: ['角色管理', 'rightNavHolder']
};
let cleanupTopbar = () => {};
let cleanupLetter = () => {};
let cleanupTeaHome = () => {};
let cleanupReception = () => {};
let cleanupThemeBridge = null;
let cleanupRedbird = () => {};
let cleanupTLE = () => {};
let reading = null;
let browserTheme = null;
let backgroundView = null;
let backgroundPanel = null;
let releaseView = null;
let paletteView = null;
let signaturePanel = null;
let readingMedia = null;
let liveFrame = 0;
const PHONE_MEDIA = '(max-width: 768px), (max-height: 600px) and (hover: none) and (pointer: coarse)';
let barObserver;
let started = false;
let startupTimer;
let bridgeTimer;
let listenChat;

function context() { return globalThis.SillyTavern?.getContext?.(); }
function settings() {
  const ctx = context();
  if (!ctx?.extensionSettings) return null;
  const value = ctx.extensionSettings[KEY] ??= structuredClone(DEFAULT);
  if (value.phoneTextRevision !== 1) {
    // One-time reset: the previous percentage inherited an unbounded host size.
    value.mobileFont = DEFAULT.mobileFont;
    value.phoneTextRevision = 1;
  }
  if (value.readingRevision !== 2) {
    // Replace the previous default's extra spacing, while keeping custom values.
    if (value.lineHeight === 190) value.lineHeight = DEFAULT.lineHeight;
    value.readingRevision = 2;
  }
  for (const [key, def] of Object.entries(DEFAULT)) {
    if (value[key] === undefined) value[key] = structuredClone(def);
  }
  if (value.fontPx == null) {
    const base = parseFloat(document.body ? getComputedStyle(document.body).fontSize : '16') || 16;
    value.fontPx = Math.round(base * Number(value.font || 100)) / 100;
  }
  if (value.mobileFontPx == null) value.mobileFontPx = 13.5 * Number(value.mobileFont || 100) / 100;
  migrateBackgrounds(value);
  return value;
}
function save() { context()?.saveSettingsDebounced?.(); }
function character() {
  const ctx = context();
  if (!ctx || ctx.groupId != null || ctx.characterId == null) return null;
  const data = ctx.characters?.[ctx.characterId];
  if (!data?.avatar) return null;
  const avatar = String(data.avatar);
  return {
    key: avatar,
    name: data.name || '',
    avatarUrl: '/characters/' + encodeURIComponent(avatar)
  };
}
function imageStore() { return globalThis.SillyTavern?.libs?.localforage; }
function phoneReading() { return readingMedia?.matches === true; }
function fontSize(s) { return phoneReading() ? s.mobileFontPx : s.fontPx; }
function setFontSize(value) {
  settings()[phoneReading() ? 'mobileFontPx' : 'fontPx'] = Math.max(8, Math.min(48, Number(value)));
}
function apply({ syncPanel = true } = {}) {
  const s = settings();
  if (!started || !s) return;
  const body = document.body;
  body.classList.toggle('mist-night', !!s.night);
  const quoteStyle = paletteView?.apply() || (s.quoteTint ? 'tint' : 'none');
  body.classList.toggle('mist-quote-tint', quoteStyle === 'tint');
  body.classList.toggle('mist-indent', !!s.indent);
  body.classList.toggle('mist-equal-margins', !!s.equalMargins);
  browserTheme?.update(!!s.night);
  reading?.setEnabled(!!s.indent);
  reading?.setQuoteEnabled(quoteStyle !== 'none');
  const margins = readingMargins(s, phoneReading());
  body.classList.toggle('mist-custom-margins', margins.left !== null || margins.right !== null);
  for (const side of ['left', 'right']) {
    if (margins[side] === null) body.style.removeProperty('--mist-reading-' + side);
    else body.style.setProperty('--mist-reading-' + side, margins[side] + 'px');
  }
  const current = character();
  const focus = s.characters?.[current?.key] || s.focus;
  body.style.setProperty('--mist-focus-x', Math.max(0, Math.min(100, Number(focus.x) || 0)) + '%');
  body.style.setProperty('--mist-focus-y', Math.max(0, Math.min(100, Number(focus.y) || 0)) + '%');
  body.style.setProperty('--mist-focus-scale', String(Math.max(0.8, Math.min(2, Number(focus.scale) / 100 || 1))));
  const font = Math.max(8, Math.min(48, Number(fontSize(s)) || (phoneReading() ? 13.5 : 16)));
  body.style.setProperty('--mist-font-size', font + 'px');
  body.style.setProperty('--mist-line-height', String(Math.max(1.4, Math.min(2.6, Number(s.lineHeight) / 100 || 1.75))));
  const backdrop = backgroundPanel?.view() || { config: backgroundFor(s, s.night ? 'night' : 'day', current?.key), url: '' };
  const cfg = backdrop.config;
  body.classList.toggle('mist-paper-texture', !s.night && cfg.source === 'paper');
  body.classList.toggle('mist-chat-image', !!backdrop.url);
  body.style.setProperty('--mist-blur', Math.max(0, Math.min(24, Number(cfg.blur) || 0)) + 'px');
  const shade = Math.max(0, Math.min(.9, Number(cfg.shade) / 100 || 0));
  body.style.setProperty('--mist-image-overlay', (s.night ? 'rgba(25,26,24,' : 'rgba(248,247,241,') + shade + ')');
  backgroundView?.update({ ...cfg, url: backdrop.url });
  if (!syncPanel) return;
  document.querySelectorAll('#mist-shortcuts [data-shortcut]').forEach((button, index) => {
    const item = TARGETS[s.shortcuts[index]] || TARGETS.preset;
    button.dataset.mistDrawerTarget = item[1];
    button.title = item[0];
    button.setAttribute('aria-label', item[0]);
  });
  const panel = document.getElementById('mist-panel');
  if (panel) {
    panel.querySelector('[name="night"]').checked = !!s.night;
    panel.querySelector('[name="scope"]').value = s.scope;
    panel.querySelector('[name="font"]').value = font;
    panel.querySelector('[name="fontPx"]').value = Number(font.toFixed(2));
    panel.querySelector('[name="lineHeightValue"]').value = Number((s.lineHeight / 100).toFixed(3));
    panel.querySelector('[name="numericMode"]').checked = !!s.numericMode;
    panel.querySelector('.mist-reading-sliders').hidden = !!s.numericMode;
    panel.querySelector('.mist-reading-numbers').hidden = !s.numericMode;
    panel.querySelector('.mist-font-note').textContent = phoneReading()
      ? '手机字号单独保存。'
      : '电脑字号单独保存。';
    panel.querySelector('[name="lineHeight"]').value = s.lineHeight;
    const inset = phoneReading() ? 14 : Math.max(18, Math.min(38, window.innerWidth * .03));
    for (const [side, suffix] of [['left', 'Left'], ['right', 'Right']]) {
      for (const tail of ['', 'Number']) panel.querySelector('[name="margin' + suffix + tail + '"]').value = margins[side] ?? Number(inset.toFixed(1));
    }
    panel.querySelector('[name="marginLinked"]').checked = margins.linked;
    panel.querySelector('[name="indent"]').checked = !!s.indent;
    panel.querySelector('[name="equalMargins"]').checked = !!s.equalMargins;
    panel.querySelectorAll('[name="shortcut"]').forEach((el, i) => { el.value = s.shortcuts[i]; });
    for (const key of ['x', 'y', 'scale']) panel.querySelector('[name="' + key + '"]').value = focus[key];
    panel.querySelector('.mist-character-note').textContent = current ? current.name : '当前没有选中的角色';
    panel.querySelector('[name="scope"] option[value="character"]').disabled = !current;
    panel.querySelector('.mist-focus-clear').disabled = !current || !s.characters?.[current.key];
    backgroundPanel?.sync();
    signaturePanel?.sync();
    fitPanel();
  }
}
function updateFocus(key, value) {
  const s = settings();
  const current = character();
  if (s.scope === 'character' && current) {
    s.characters[current.key] ??= { ...s.focus };
    s.characters[current.key][key] = Number(value);
  } else s.focus[key] = Number(value);
  scheduleLiveApply();
}
function scheduleLiveApply() {
  if (!liveFrame) liveFrame = requestAnimationFrame(() => {
    liveFrame = 0;
    apply({ syncPanel: false });
  });
}
function flushLiveApply() {
  if (liveFrame) cancelAnimationFrame(liveFrame);
  liveFrame = 0;
  apply({ syncPanel: false });
}
function onReadingViewportChange() { apply(); }
function nativeOpen(key) {
  const item = TARGETS[key];
  const button = item && document.querySelector('#' + item[1] + ' > .drawer-toggle');
  if (!button) {
    alert('当前版本未找到“' + (item?.[0] || key) + '”的原生入口。');
    return;
  }
  button.click();
}
function makeRange(name, label, min, max, step = .1) {
  return '<label class="mist-control"><span>' + label + '</span><input type="range" name="' + name +
    '" min="' + min + '" max="' + max + '" step="' + step + '"></label>';
}
function makePanel() {
  const root = document.createElement('div');
  root.id = 'mist-shortcuts';
  root.innerHTML = '<div class="mist-bars" role="toolbar" aria-label="60度快捷入口">' +
    [0, 1, 2].map(i => '<button type="button" data-shortcut="' + i + '"><span></span></button>').join('') +
    '<button type="button" class="mist-settings-toggle" aria-label="主题设置" title="主题设置" aria-expanded="false"><span></span></button></div>' +
    '<section id="mist-panel" aria-label="60度设置" hidden>' +
    '<header><div class="mist-panel-title"><strong>60度</strong><small class="mist-version">' + VERSION + '</small>' +
    '<button type="button" class="mist-update-tag" hidden title="前往扩展程序更新">有更新</button>' +
    '<button type="button" class="mist-about-toggle mist-icon-button" aria-label="功能与更新日志" aria-expanded="false" title="功能与更新日志"><svg width="20" height="20" viewBox="0 0 48 48" fill="none" aria-hidden="true"><rect x="4" y="15" width="40" height="26" rx="2" stroke="currentColor" stroke-width="3"/><path d="M24 7L16 15H32L24 7ZM12 24H30M12 32H20" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg></button></div>' +
    '<button type="button" class="mist-close" aria-label="关闭设置">×</button></header><div class="mist-panel-scroll">' +
    '<section class="mist-about mist-section" hidden><strong>当前功能</strong><div class="mist-features"></div><details class="mist-log"><summary>更新日志</summary><div class="mist-changelog"></div></details><button type="button" class="mist-check-updates">检查更新</button><small class="mist-update-status" role="status">打开面板时检查更新。</small></section>' +
    '<label class="mist-switch"><span>夜间模式</span><input type="checkbox" name="night"></label>' +
    '<div class="mist-section"><strong>角色横幅</strong><small class="mist-character-note"></small>' +
    '<select name="scope"><option value="global">全角色适用</option><option value="character">仅当前角色</option></select>' +
    makeRange('x', '左右', 0, 100) + makeRange('y', '上下', 0, 100) +
    makeRange('scale', '图片比例', 80, 200) +
    '<button type="button" class="mist-focus-clear">删除当前角色设置</button></div>' +
    '<div class="mist-section"><strong>正文管理</strong>' +
    '<label class="mist-switch"><span>数值模式</span><input type="checkbox" name="numericMode"></label>' +
    '<div class="mist-reading-sliders">' + makeRange('font', '字号', 8, 48, .01) + makeRange('lineHeight', '行距', 140, 260) + makeRange('marginLeft', '左边距', 0, 96) + makeRange('marginRight', '右边距', 0, 96) + '</div>' +
    '<div class="mist-reading-numbers" hidden><label><span>字号</span><span class="mist-number-unit"><input type="number" name="fontPx" aria-label="字号 px" min="8" max="48" step=".01" inputmode="decimal">px</span></label>' +
    '<label><span>行距</span><span class="mist-number-unit"><input type="number" name="lineHeightValue" aria-label="行距倍数" min="1.4" max="2.6" step=".001" inputmode="decimal">倍</span></label>' +
    ['Left', 'Right'].map((side, i) => '<label><span>' + ['左边距', '右边距'][i] + '</span><span class="mist-number-unit"><input type="number" name="margin' + side + 'Number" aria-label="' + ['左边距', '右边距'][i] + ' px" min="0" max="96" step=".1" inputmode="decimal">px</span></label>').join('') + '</div>' +
    '<small class="mist-font-note"></small>' +
    '<label class="mist-switch"><span>左右边距联动</span><input type="checkbox" name="marginLinked"></label><button type="button" class="mist-margins-reset">恢复默认边距</button>' +
    '<small>手机、电脑分别保存边距；窄屏会限制过大的留白，保留阅读空间。</small>' +
    '<label class="mist-switch"><span>首行缩进</span><input type="checkbox" name="indent"></label>' +
    '<small>首行缩进为两个中文字符；默认关闭。</small>' +
    '<label class="mist-switch"><span>正文两端对齐</span><input type="checkbox" name="equalMargins"></label>' +
    '<small>整行文字左右齐边，段落末行自然靠左；默认关闭。</small><div class="mist-signature-slot"></div></div>' +
    '<div class="mist-section"><strong>配色方案</strong><button type="button" class="mist-palette-entry"><span class="mist-palette-current">60度默认配色</span><span class="mist-palette-swatches" aria-hidden="true"></span></button><small>调整聊天、引号、署名文字与底色；支持自动配色及角色昼夜方案。</small></div>' +
    '<div class="mist-section mist-background-section"></div>' +
    '<div class="mist-section"><strong>三条快捷入口</strong><div class="mist-shortcut-options"></div></div>' +
    '<button type="button" class="mist-reset">恢复默认</button></div></section>';
  const options = Object.entries(TARGETS).map(([value, item]) =>
    '<option value="' + value + '">' + item[0] + '</option>').join('');
  root.querySelector('.mist-shortcut-options').innerHTML = [0, 1, 2].map(i =>
    '<label>第' + ['一', '二', '三'][i] + '条 <select name="shortcut" data-index="' + i + '">' +
    options + '</select></label>').join('');
  document.getElementById('top-settings-holder').append(root);
  root.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button) return;
    if (button.hasAttribute('data-shortcut')) {
      togglePanel(false);
      nativeOpen(settings().shortcuts[Number(button.dataset.shortcut)]);
    }
    else if (button.classList.contains('mist-settings-toggle')) togglePanel();
    else if (button.classList.contains('mist-close')) togglePanel(false);
    else if (button.classList.contains('mist-focus-clear')) {
      const current = character(); if (current) delete settings().characters[current.key];
      save(); apply();
    } else if (button.classList.contains('mist-palette-entry')) {
      togglePanel(false); paletteView?.open();
    } else if (button.classList.contains('mist-margins-reset')) {
      const margins = readingMargins(settings(), phoneReading()); margins.left = margins.right = null;
      save(); apply();
    } else if (button.classList.contains('mist-reset')) {
      context().extensionSettings[KEY] = structuredClone(DEFAULT);
      save(); apply(); cleanupLetter.refreshSignatures?.();
    }
  });
  root.addEventListener('input', event => {
    const el = event.target, s = settings();
    if (['x', 'y', 'scale'].includes(el.name)) updateFocus(el.name, el.value);
    else if (el.name === 'font' || el.name === 'fontPx') {
      if (el.value === '' || !el.validity.valid) return;
      setFontSize(el.value); scheduleLiveApply();
    } else if (el.name === 'lineHeight' || el.name === 'lineHeightValue') {
      if (el.value === '' || !el.validity.valid) return;
      s.lineHeight = Number(el.value) * (el.name === 'lineHeightValue' ? 100 : 1);
      scheduleLiveApply();
    } else if (/^margin(Left|Right)(Number)?$/.test(el.name)) {
      if (el.value === '' || !el.validity.valid) return;
      const margins = readingMargins(s, phoneReading()), side = el.name.includes('Left') ? 'left' : 'right';
      margins[side] = Number(el.value);
      if (margins.linked) margins.left = margins.right = Number(el.value);
      scheduleLiveApply();
    }
  });
  root.addEventListener('change', async event => {
    const el = event.target, s = settings();
    if (['range', 'number'].includes(el.type)) {
      if (el.value === '' || !el.validity.valid) { apply(); return; }
      flushLiveApply(); save(); apply(); return;
    }
    if (el.name === 'night') s.night = el.checked;
    else if (['indent', 'numericMode', 'equalMargins'].includes(el.name)) s[el.name] = el.checked;
    else if (el.name === 'marginLinked') {
      const margins = readingMargins(s, phoneReading()); margins.linked = el.checked;
      if (el.checked && (margins.left !== null || margins.right !== null)) margins.left = margins.right = margins.left ?? margins.right;
    }
    else if (el.name === 'scope') s.scope = el.value;
    else if (el.name === 'shortcut') {
      const index = Number(el.dataset.index), previous = s.shortcuts[index];
      const other = s.shortcuts.indexOf(el.value);
      s.shortcuts[index] = el.value;
      if (other !== -1 && other !== index) s.shortcuts[other] = previous;
    } else return;
    save(); apply();
  });
  signaturePanel = initSignaturePanel(root.querySelector('.mist-signature-slot'), {
    settings, context, character, save, onChange: () => cleanupLetter.refreshSignatures?.()
  });
  backgroundPanel = initGalleryPanel(root.querySelector('.mist-background-section'), {
    settings, context, character, save, storage: imageStore(),
    onChange: full => apply({ syncPanel: full })
  });
  releaseView = initRelease(root.querySelector('#mist-panel'), {
    context, extensionUrl: import.meta.url,
    openManager: () => { togglePanel(false); nativeOpen('extensions'); document.getElementById('extensions_details')?.click(); }
  });
  root.querySelector('#mist-panel').addEventListener('mist:resize', fitPanel);
  document.addEventListener('pointerdown', outsideClick);
  document.addEventListener('keydown', escapeKey);
}
function togglePanel(force) {
  const panel = document.getElementById('mist-panel');
  if (!panel) return;
  panel.hidden = force === undefined ? !panel.hidden : !force;
  document.querySelector('.mist-settings-toggle')?.setAttribute('aria-expanded', String(!panel.hidden));
  fitPanel();
  if (!panel.hidden) { signaturePanel?.sync(); releaseView?.onOpen(); }
}
function fitPanel() {
  const panel = document.getElementById('mist-panel');
  if (!started || !panel || panel.hidden) return;
  const viewport = window.visualViewport;
  const offset = viewport?.offsetTop || 0;
  const height = viewport?.height || window.innerHeight;
  const top = panel.getBoundingClientRect().top;
  const available = Math.max(0, Math.floor(offset + height - Math.max(top, offset) - 12));
  const value = available + 'px';
  if (panel.style.getPropertyValue('--mist-panel-max-height') !== value)
    panel.style.setProperty('--mist-panel-max-height', value);
}
function outsideClick(event) {
  if (!event.target.closest('#mist-shortcuts')) togglePanel(false);
}
function escapeKey(event) { if (event.key === 'Escape') togglePanel(false); }
function begin() {
  if (started) return;
  if (!document.body || !document.querySelector('#top-settings-holder') || !context()?.extensionSettings) {
    startupTimer = setTimeout(begin, 250); return;
  }
  started = true;
  browserTheme = initBrowserTheme();
  readingMedia = window.matchMedia(PHONE_MEDIA);
  readingMedia.addEventListener?.('change', onReadingViewportChange);
  const link = document.createElement('link');
  link.id = 'mist-theme-link'; link.rel = 'stylesheet';
  link.href = new URL('./theme.css?v=0.9.2', import.meta.url).href;
  document.head.append(link);
  const canvas = document.createElement('div');
  canvas.id = 'mist-chat-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  canvas.innerHTML = '<img class="mist-chat-image-layer" alt="" draggable="false">';
  document.body.prepend(canvas);
  backgroundView = initBackground(canvas);
  cleanupTopbar = initTopbar(character, () => apply());
  cleanupTeaHome = initTeaHome();
  cleanupReception = initReception();
  const { eventSource, event_types, eventTypes } = context();
  const letterEvents = { eventSource, eventTypes: event_types || eventTypes,
    formatSignature: (mes, name, shorten) => {
      const ctx = context(), s = ctx?.extensionSettings?.[KEY];
      return s ? messageSignature(s, ctx, mes, name, shorten) : shorten(name);
    } };
  cleanupLetter = initLetter(letterEvents);
  reading = initReading();
  makePanel();
  paletteView = initPalette({ settings, context, character, save, onChange: () => apply() });
  cleanupRedbird = initRedbird();
  window.addEventListener('resize', fitPanel, { passive: true });
  window.visualViewport?.addEventListener('resize', fitPanel, { passive: true });
  window.visualViewport?.addEventListener('scroll', fitPanel, { passive: true });
  barObserver = new MutationObserver(() => {
    if (!cleanupTopbar.getHost().classList.contains('mist-collapsed')) togglePanel(false);
  });
  const watchTopbar = host => {
    cleanupTopbar.setHost(host);
    barObserver.disconnect();
    barObserver.observe(cleanupTopbar.getHost(), { attributes: true, attributeFilter: ['class'] });
  };
  barObserver.observe(cleanupTopbar.getHost(), { attributes: true, attributeFilter: ['class'] });
  cleanupTLE = initTLE({ setToolbarHost: watchTopbar, collapseToolbar: () => cleanupTopbar.collapse(), expandToolbar: () => cleanupTopbar.expand(), closeSettings: () => togglePanel(false) });
  const chatChanged = (event_types || eventTypes)?.CHAT_CHANGED;
  listenChat = () => { apply(); cleanupLetter(); cleanupLetter = initLetter(letterEvents); };
  if (eventSource && chatChanged) eventSource.on(chatChanged, listenChat);
  apply();
}
function stop({ restoreRedbirdLook = false } = {}) {
  clearTimeout(startupTimer);
  if (!started) return;
  started = false;
  if (liveFrame) cancelAnimationFrame(liveFrame);
  liveFrame = 0;
  readingMedia?.removeEventListener?.('change', onReadingViewportChange);
  readingMedia = null;
  window.removeEventListener('resize', fitPanel);
  window.visualViewport?.removeEventListener('resize', fitPanel);
  window.visualViewport?.removeEventListener('scroll', fitPanel);
  const { eventSource, event_types, eventTypes } = context() || {};
  const chatChanged = (event_types || eventTypes)?.CHAT_CHANGED;
  if (eventSource && chatChanged) eventSource.removeListener?.(chatChanged, listenChat);
  cleanupTLE(); cleanupTLE = () => {};
  cleanupLetter(); cleanupLetter = () => {};
  reading?.cleanup();
  reading = null;
  browserTheme?.cleanup();
  browserTheme = null;
  backgroundPanel?.cleanup(); backgroundPanel = null;
  releaseView?.cleanup(); releaseView = null;
  paletteView?.cleanup(); paletteView = null;
  signaturePanel?.cleanup(); signaturePanel = null;
  backgroundView?.cleanup();
  backgroundView = null;
  cleanupReception(); cleanupReception = () => {};
  cleanupTeaHome(); cleanupTeaHome = () => {};
  cleanupTopbar(); cleanupTopbar = () => {};
  barObserver?.disconnect();
  barObserver = null; listenChat = null;
  document.removeEventListener('pointerdown', outsideClick);
  document.removeEventListener('keydown', escapeKey);
  document.getElementById('mist-shortcuts')?.remove();
  document.getElementById('mist-theme-link')?.remove();
  document.getElementById('mist-chat-canvas')?.remove();
  document.body.classList.remove('mist-night', 'mist-chat-image', 'mist-ui-ready', 'mist-quote-tint', 'mist-indent', 'mist-equal-margins', 'mist-paper-texture', 'mist-custom-margins');
  document.body.style.removeProperty('--mist-reading-left'); document.body.style.removeProperty('--mist-reading-right');
  cleanupRedbird({ restoreLook: restoreRedbirdLook }); cleanupRedbird = () => {};
  for (const name of ['--mist-focus-x','--mist-focus-y','--mist-focus-scale','--mist-font-size','--mist-font-scale','--mist-line-height','--mist-blur','--mist-darkness','--mist-chat-image','--mist-bg-position-x','--mist-bg-position-y','--mist-bg-scale','--mist-image-overlay'])
    document.body.style.removeProperty(name);
}
function startBridge(forceTheme = false) {
  if (cleanupThemeBridge) return;
  const s = settings();
  if (!document.body || !s) {
    bridgeTimer = setTimeout(() => startBridge(forceTheme), 250);
    return;
  }
  if (forceTheme) {
    s.themeActive = true;
    save();
  }
  cleanupThemeBridge = initHostTheme({
    isActive: () => settings()?.themeActive !== false,
    onSelect: selected => {
      settings().themeActive = selected;
      save();
      if (selected) begin();
      else stop();
    }
  });
  if (s.themeActive) begin();
}
export function onActivate() { startBridge(); }
export function onEnable() { startBridge(true); }
export function registerChatSurface() { registerLetterChatSurface(); }
export function onDisable() {
  clearTimeout(bridgeTimer);
  cleanupThemeBridge?.();
  cleanupThemeBridge = null;
  stop({ restoreRedbirdLook: true });
}
