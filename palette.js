import { COLOR_LABELS, CHAT_COLORS, PANEL_COLORS, paletteState, activePalette, bindPalette, deletePalette, createPalette, defaultPalette, parseColor, rgba, rgbCode, generatePalette, mixColor, contrastRatio, notificationColors } from './palette-settings.js?v=0.9.2';

const clone = value => structuredClone(value);
export function quoteVariables(mode) {
  const decoration = rgba(mode.colors.decoration);
  const underline = mode.style === 'underline';
  const underlineImage = mode.underline === 'dashed'
    ? `repeating-linear-gradient(to right,${decoration} 0px,${decoration} 5px,transparent 5px,transparent ${5 + mode.dashGap}px)`
    : `linear-gradient(${decoration},${decoration})`;
  return {
    '--mist-quote-fill': mode.style === 'tint' ? decoration : 'transparent',
    '--mist-quote-image': underline ? underlineImage : mode.style === 'marker' ? `linear-gradient(transparent ${100 - mode.markerHeight}%,${decoration} 0)` : 'none',
    '--mist-quote-image-size': underline ? '100% 1.25px' : 'auto',
    '--mist-quote-image-position': underline ? 'left bottom' : '0 0',
    '--mist-quote-radius': mode.style === 'tint' ? '4px' : '0px',
    '--mist-quote-pad': underline ? `0 0 calc(.1em + ${mode.underlineOffset}px)` : mode.style === 'tint' ? '.06em .12em .16em' : '0',
    '--mist-quote-line': 'none',
    '--mist-quote-line-style': mode.underline,
    '--mist-quote-line-color': decoration
  };
}
export function initPalette({ settings, context, character, save, onChange }) {
  const doc = document, body = doc.body;
  const link = doc.createElement('link'); link.id = 'mist-palette-link'; link.rel = 'stylesheet';
  link.href = new URL('./palette.css?v=0.8.2', import.meta.url).href; doc.head.append(link);
  const root = doc.createElement('div'); root.id = 'mist-palette-overlay'; root.hidden = true;
  root.innerHTML = `<section id="mist-palette-dialog" class="popup mp-dialog" role="dialog" aria-modal="true" aria-labelledby="mist-palette-title">
    <header class="mp-header"><div><span class="mp-brand">60度</span><h2 id="mist-palette-title">配色方案</h2></div><button type="button" data-action="close" class="mp-icon" aria-label="关闭配色面板">×</button></header>
    <div class="mp-scroll">
      <div class="mp-toolbar"><div class="mp-tabs" role="group" aria-label="编辑与应用的模式"><button type="button" data-mode="day">日间</button><button type="button" data-mode="night">夜间</button></div><span>昼夜分别选择，保存后生效</span></div>
      <div class="mp-context"><label>绑定角色<select name="paletteCharacter" aria-label="配色绑定角色"></select></label><label><span class="mp-scheme-label">日间方案</span><select name="paletteScheme" aria-label="日间方案"></select></label></div>
      <div class="mp-manager"><input name="paletteName" maxlength="40" aria-label="方案名称"><button type="button" data-action="new">新建</button><button type="button" data-action="copy">另存副本</button><button type="button" data-action="delete">删除</button></div>
      <div class="mp-binding-summary"><span>日间：<span class="mp-day-binding"></span></span><span>夜间：<span class="mp-night-binding"></span></span></div>
      <small class="mp-binding-note"></small>
      <details class="mp-generator"><summary>自动配色 <small>用一两种颜色，只生成当前模式的配色</small></summary><div class="mp-seeds"><label>主色<input type="color" name="paletteSeed" aria-label="自动配色主色"><input name="paletteSeedCode" aria-label="主色色号" spellcheck="false"></label><label><span><input type="checkbox" name="paletteUseSecond">辅助色</span><input type="color" name="paletteSecond" aria-label="自动配色辅助色"><input name="paletteSecondCode" aria-label="辅助色色号" spellcheck="false"></label></div><button type="button" data-action="generate">生成日间配色</button></details>
      <div class="mp-mobile-tabs mp-tabs" role="group" aria-label="颜色设置或阅读预览"><button type="button" data-view="colors">颜色设置</button><button type="button" data-view="preview">阅读预览</button></div>
      <div class="mp-workspace" data-view="colors"><div class="mp-colors"><div class="mp-section-heading"><h3>聊天配色</h3><button type="button" data-action="reset-mode" class="mp-text">恢复本模式</button></div><div class="mp-color-list" role="group" aria-label="聊天颜色"></div>
        <div class="mp-editor"><div class="mp-editor-label"><span class="mp-active-label"></span><div class="mp-tabs" role="group" aria-label="色号格式"><button type="button" data-format="hex">HEX</button><button type="button" data-format="rgb">RGB</button></div></div><div class="mp-color-inputs"><input type="color" name="paletteColor" aria-label="选择颜色"><input name="paletteColorCode" aria-label="HEX或RGB颜色" spellcheck="false"><button type="button" data-action="reset-color" aria-label="恢复此项默认颜色"><svg width="18" height="18" viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><path d="M42 8V24" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><path d="M6 24L6 40" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><path d="M42 24C42 14.0589 33.9411 6 24 6C18.9145 6 14.3216 8.10896 11.0481 11.5M6 24C6 33.9411 14.0589 42 24 42C28.8556 42 33.2622 40.0774 36.5 36.9519" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg></button></div><label class="mp-opacity">不透明度<input type="range" name="paletteAlpha" min="0" max="100" step="1" aria-label="不透明度"><span><input type="number" name="paletteAlphaNumber" required min="0" max="100" step="1" aria-label="不透明度百分比">%</span></label></div>
      </div><div class="mp-preview-column"><div class="mp-section-heading"><h3>阅读预览</h3><small class="mp-preview-label"></small></div><article class="mp-sample"><div class="mp-reading-top"><span class="mp-role-name"></span><span class="mp-bars" aria-label="四条快捷条"><b></b><b></b><b></b><b></b></span></div><div class="mp-letter-head"><span>第三十五笺</span><time>十二月二日 · 午后</time></div><p>窗外的雨停了，他把温热的纸杯推到你手边。</p><p><q>“慢慢喝，今天的故事，还可以再讲长一点。”</q></p><p>你捧住杯子，掌心也跟着暖了起来。</p><div class="mp-meta">成文 36 秒 · 128 词元</div><div class="mp-sign"><span class="mist-letter-sign-name mp-sign-name"></span></div><div class="mp-sample-actions">1/1　 ›　 ···　 ✎</div></article>
        <div class="mp-section-heading mp-style-title"><h3>引号样式</h3></div><div class="mp-styles mp-tabs" role="group" aria-label="引号装饰"><button type="button" data-style="none">无</button><button type="button" data-style="tint">淡底色</button><button type="button" data-style="underline">下划线</button><button type="button" data-style="marker">荧光笔</button></div><label class="mp-marker" hidden>笔画高度<input type="range" name="paletteMarker" min="15" max="90" step="1" aria-label="荧光笔高度"><output></output></label><div class="mp-underline" hidden><div class="mp-line-choice"><span>线条</span><div class="mp-tabs" role="group" aria-label="下划线线条"><button type="button" data-line="solid">实线</button><button type="button" data-line="dashed">虚线</button></div></div><label class="mp-line-adjust">线条距离<input type="range" name="paletteLineOffset" min="0" max="6" step=".1" aria-label="下划线距离"><output class="mp-offset-value"></output></label><label class="mp-line-adjust mp-dash-adjust">虚线间距<input type="range" name="paletteDashGap" min="1" max="10" step=".1" aria-label="虚线间距"><output class="mp-dash-value"></output></label></div>
      </div></div>
      <div class="mp-interface"><label class="mp-link"><span>界面联动<small>60度设置面板、糖豆人与通知；编辑器保持原有配色</small></span><input type="checkbox" name="paletteLink"></label><div class="mp-interface-options" hidden><div class="mp-interface-list"></div><div class="mp-interface-sample"><span>60度 <small>界面预览</small></span><span class="mp-pacman"></span></div></div></div>
      <button type="button" data-action="reset-all" class="mp-text">恢复整套默认配色</button>
    </div><footer class="mp-footer"><span class="mp-status" role="status" aria-live="polite">仅预览，保存后生效</span><div><button type="button" data-action="close">取消</button><button type="button" data-action="save" class="mp-primary">保存并应用</button></div></footer>
  </section>`;
  body.append(root);
  const q = selector => root.querySelector(selector), field = name => q(`[name="${name}"]`);
  let store, id = '', target = '', mode = 'day', active = 'quote', format = 'hex', view = 'colors';
  let draft, focusBefore, alive = true, last = '', previewFrame = 0, errorField = null;
  const owned = new Set();
  function setVariable(node, name, value) { if (node.style.getPropertyValue(name) !== value) node.style.setProperty(name, value); }
  function ownVariable(name, value) { owned.add(name); setVariable(body, name, value); }
  function message(text, error = false) { q('.mp-status').textContent = text; q('.mp-status').setAttribute('role', error ? 'alert' : 'status'); }
  function newId() { return 'palette-' + (globalThis.crypto?.randomUUID?.() || Date.now().toString(36) + '-' + Math.random().toString(36).slice(2)); }
  function editable() {
    if (!id) { id = newId(); draft = clone(draft); draft.name = '原味手笺'; store.schemes[id] = draft; }
    bindPalette(store, target, id, mode);
  }
  function selectScheme(next) {
    id = next;
    draft = id && store.schemes[id] || { name: '60度默认', day: clone(store.base.day), night: clone(store.base.night) };
  }
  function option(value, label) { const o = doc.createElement('option'); o.value = value; o.textContent = label; return o; }
  function syncChoices() {
    const select = field('paletteScheme'); select.replaceChildren(option('', '60度默认'));
    const bound = store.bindings[target]?.active || {};
    for (const [key, scheme] of Object.entries(store.schemes)) select.append(option(key, scheme.name + (bound[mode] === key ? ' · 当前使用' : '')));
    select.value = id;
    field('paletteName').value = draft.name;
    q('[data-action="delete"]').disabled = !id;
    const title = mode === 'day' ? '日间' : '夜间', other = mode === 'day' ? '夜间' : '日间';
    const schemeName = m => store.schemes[bound[m]]?.name || '60度默认';
    q('.mp-scheme-label').textContent = title + '方案'; select.setAttribute('aria-label', title + '方案');
    q('.mp-day-binding').textContent = target ? schemeName('day') : '未绑定';
    q('.mp-night-binding').textContent = target ? schemeName('night') : '未绑定';
    q('.mp-binding-summary').hidden = !target;
    const count = id ? Object.values(store.bindings).filter(b => Object.values(b.active).includes(id)).length : 0;
    const scope = target ? `保存后应用所选角色的${title}；${other}使用「${schemeName(mode === 'day' ? 'night' : 'day')}」。` : '只保存到方案库，不改变任何角色。';
    q('.mp-binding-note').textContent = scope + (count > 1 ? ` 此方案有 ${count} 个角色使用，修改会同步；可另存副本。` : '');
  }
  function colorRows(container, keys) {
    const fragment = doc.createDocumentFragment();
    for (const key of keys) {
      const button = doc.createElement('button'); button.type = 'button'; button.className = 'mp-color-row';
      button.dataset.color = key; button.setAttribute('aria-pressed', String(active === key));
      const swatch = doc.createElement('span'); swatch.className = 'mp-swatch'; swatch.style.background = rgba(draft[mode].colors[key]); swatch.setAttribute('aria-hidden', 'true');
      const label = doc.createElement('span'); label.textContent = COLOR_LABELS[key];
      const code = doc.createElement('small'); code.textContent = draft[mode].colors[key].hex;
      button.append(swatch, label, code); fragment.append(button);
    }
    container.replaceChildren(fragment);
  }
  function preview() {
    const p = draft[mode];
    root.dataset.night = String(mode === 'night');
    for (const [key, value] of Object.entries(p.colors)) setVariable(root, '--mist-chat-' + key, rgba(value));
    for (const [key, value] of Object.entries(quoteVariables(p))) setVariable(root, key, value);
    const bg = mode === 'night' ? '#282925' : '#F8F7F1';
    const text = mode === 'night' ? '#E5DED2' : '#38352F';
    const accent = mode === 'night' ? '#C4A980' : '#826448';
    setVariable(root, '--mp-bg', bg); setVariable(root, '--mp-text', text); setVariable(root, '--mp-accent', accent);
    setVariable(root, '--mp-soft', mixColor(bg, text, .06)); setVariable(root, '--mp-hover', mixColor(bg, accent, .14));
    setVariable(root, '--mp-muted', mixColor(bg, text, .73)); setVariable(root, '--mp-track', mixColor(bg, text, .24));
    setVariable(root, '--mp-accent-ink', contrastRatio(accent, '#FFFFFF') >= contrastRatio(accent, '#242522') ? '#FFFFFF' : '#242522');
  }
  function render() {
    if (!draft) return;
    if (errorField) { errorField = null; message('已恢复有效色号，可继续调整'); }
    preview(); syncChoices();
    colorRows(q('.mp-color-list'), CHAT_COLORS); colorRows(q('.mp-interface-list'), PANEL_COLORS);
    root.querySelectorAll('[data-mode]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.mode === mode)));
    root.querySelectorAll('[data-format]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.format === format)));
    root.querySelectorAll('[data-style]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.style === draft[mode].style)));
    root.querySelectorAll('[data-view]').forEach(b => { if (b.tagName === 'BUTTON') b.setAttribute('aria-pressed', String(b.dataset.view === view)); });
    q('.mp-workspace').dataset.view = view;
    q('.mp-active-label').textContent = COLOR_LABELS[active];
    const c = draft[mode].colors[active];
    field('paletteColor').value = c.hex; field('paletteColorCode').value = format === 'hex' ? c.hex : rgbCode(c);
    field('paletteAlpha').value = field('paletteAlphaNumber').value = c.alpha;
    field('paletteLink').checked = draft[mode].link;
    q('.mp-interface-options').hidden = !draft[mode].link;
    q('.mp-marker').hidden = draft[mode].style !== 'marker';
    field('paletteMarker').value = draft[mode].markerHeight; q('.mp-marker output').textContent = draft[mode].markerHeight + '%';
    q('.mp-underline').hidden = draft[mode].style !== 'underline';
    root.querySelectorAll('[data-line]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.line === draft[mode].underline)));
    field('paletteLineOffset').value = draft[mode].underlineOffset; q('.mp-offset-value').textContent = draft[mode].underlineOffset + 'px';
    field('paletteDashGap').value = draft[mode].dashGap; q('.mp-dash-value').textContent = draft[mode].dashGap + 'px';
    q('.mp-dash-adjust').hidden = draft[mode].underline !== 'dashed';
    const role = [...field('paletteCharacter').options].find(o => o.value === target)?.textContent || '未绑定角色';
    q('.mp-preview-label').textContent = (mode === 'night' ? '夜间' : '日间') + ' · ' + role;
    q('.mp-role-name').textContent = '「' + (target ? role : '角色名字') + '」'; q('.mp-sign-name').textContent = target ? role : '角色署名';
    q('[data-action="save"]').textContent = target ? '保存并应用' : '保存到方案库';
    q('[data-action="generate"]').textContent = mode === 'day' ? '生成日间配色' : '生成夜间配色';
  }
  function schedulePreview() {
    if (!previewFrame) previewFrame = requestAnimationFrame(() => { previewFrame = 0; if (alive && !root.hidden) preview(); });
  }
  function changed() { errorField = null; message('有未保存的调整'); }
  function fit() {
    if (root.hidden) return;
    const viewport = window.visualViewport;
    root.style.top = (viewport?.offsetTop || 0) + 'px';
    const height = (viewport?.height || window.innerHeight) + 'px';
    root.style.height = height;
    root.style.setProperty('--mp-viewport-height', height);
  }
  function close() {
    root.hidden = true; store = draft = null;
    if (previewFrame) cancelAnimationFrame(previewFrame); previewFrame = 0;
    const returnTo = focusBefore?.isConnected && focusBefore.getClientRects().length ? focusBefore : doc.querySelector('.mist-settings-toggle');
    returnTo?.focus({ preventScroll: true });
    focusBefore = null;
  }
  function open() {
    store = clone(paletteState(settings())); mode = settings().night ? 'night' : 'day';
    target = character()?.key || ''; active = 'quote'; view = 'colors'; errorField = null;
    field('paletteCharacter').replaceChildren(option('', '暂不绑定 · 仅保存'));
    const roles = new Map((context()?.characters || []).filter(c => c?.avatar).map(c => [String(c.avatar), c.name || c.avatar]));
    for (const [key, name] of roles) field('paletteCharacter').append(option(key, name));
    if (target && !roles.has(target)) field('paletteCharacter').append(option(target, character()?.name || target));
    field('paletteCharacter').value = target;
    selectScheme(store.bindings[target]?.active?.[mode] || '');
    for (const [name, key] of [['paletteSeed', 'quote'], ['paletteSecond', 'signature']]) field(name).value = field(name + 'Code').value = draft[mode].colors[key].hex;
    field('paletteUseSecond').checked = false; field('paletteSecond').disabled = field('paletteSecondCode').disabled = true;
    q('.mp-generator').open = false; root.hidden = false; focusBefore = doc.activeElement;
    render(); fit(); message('仅预览，保存后生效'); q('.mp-dialog').scrollTop = 0;
    q('[data-action="close"]').focus({ preventScroll: true });
  }
  root.addEventListener('click', event => {
    if (event.target === root) { close(); return; }
    const button = event.target.closest('button'); if (!button) return;
    if (button.dataset.color) { active = button.dataset.color; view = 'colors'; render(); return; }
    if (button.dataset.mode) {
      if (mode === button.dataset.mode) return;
      mode = button.dataset.mode;
      if (target) selectScheme(store.bindings[target]?.active?.[mode] || '');
      render(); return;
    }
    if (button.dataset.format) { format = button.dataset.format; render(); return; }
    if (button.dataset.view) { view = button.dataset.view; render(); return; }
    if (button.dataset.style) {
      editable(); const p = draft[mode]; p.decorationAlpha[p.style] = p.colors.decoration.alpha;
      p.style = button.dataset.style; p.colors.decoration.alpha = p.decorationAlpha[p.style];
      changed(); render(); return;
    }
    if (button.dataset.line) { editable(); draft[mode].underline = button.dataset.line; changed(); render(); return; }
    const action = button.dataset.action;
    if (action === 'close') { close(); return; }
    if (action === 'new' || action === 'copy') {
      const next = action === 'copy' ? clone(draft) : createPalette(settings());
      next.name = action === 'copy' ? draft.name + ' · 副本' : '新配色';
      id = newId(); store.schemes[id] = draft = next; bindPalette(store, target, id, mode); changed(); render(); return;
    }
    if (action === 'delete' && id) { deletePalette(store, id); selectScheme(''); changed(); render(); message('方案已从草稿中删除，保存后生效'); return; }
    if (action === 'reset-color') { editable(); draft[mode].colors[active] = defaultPalette(mode).colors[active]; changed(); render(); return; }
    if (action === 'reset-mode') { editable(); draft[mode] = defaultPalette(mode); changed(); render(); return; }
    if (action === 'reset-all') { editable(); draft.day = defaultPalette('day'); draft.night = defaultPalette('night'); active = 'quote'; changed(); render(); return; }
    if (action === 'generate') {
      const first = parseColor(field('paletteSeedCode').value), second = parseColor(field('paletteSecondCode').value);
      if (!first || field('paletteUseSecond').checked && !second) { message('请检查主色与辅助色的色号。', true); return; }
      const generated = generatePalette(first.hex, field('paletteUseSecond').checked ? second.hex : first.hex, draft);
      editable(); draft[mode].colors = generated[mode].colors;
      changed(); render(); message(`已生成${mode === 'day' ? '日间' : '夜间'}配色，另一模式保持原样；保存后生效`); return;
    }
    if (action === 'save') {
      // Commit the editor transaction only after all editable fields validate.
      const invalid = [...root.querySelectorAll('input')].find(el => !el.disabled && !el.validity.valid);
      if (invalid || errorField) { (invalid || errorField).focus(); message('请先修正颜色或透明度数值。', true); return; }
      bindPalette(store, target, id, mode);
      settings().palettes = clone(store); paletteState(settings()); save(); onChange();
      syncChoices();
      message(target ? '已保存，昼夜按上方各自的方案应用' : '已保存到方案库');
    }
  });
  root.addEventListener('change', event => {
    const el = event.target;
    if (el.name === 'paletteCharacter') { target = el.value; selectScheme(store.bindings[target]?.active?.[mode] || ''); errorField = null; render(); return; }
    if (el.name === 'paletteScheme') { selectScheme(el.value); bindPalette(store, target, id, mode); changed(); render(); return; }
    if (el.name === 'paletteName') { editable(); draft.name = el.value.trim().slice(0, 40) || '未命名方案'; changed(); syncChoices(); return; }
    if (el.name === 'paletteColorCode') {
      const value = parseColor(el.value);
      if (!value) { errorField = el; message('请输入有效的 HEX 或 RGB 色号。', true); return; }
      editable(); Object.assign(draft[mode].colors[active], value); changed(); render(); return;
    }
    if (el.name === 'paletteLink') { editable(); draft[mode].link = el.checked; if (!draft[mode].link && PANEL_COLORS.includes(active)) active = 'quote'; changed(); render(); return; }
    if (el.name === 'paletteUseSecond') { field('paletteSecond').disabled = field('paletteSecondCode').disabled = !el.checked; return; }
    if (['paletteSeedCode', 'paletteSecondCode'].includes(el.name)) {
      const parsed = parseColor(el.value); if (parsed) { field(el.name.replace('Code', '')).value = el.value = parsed.hex; } else message('请输入有效的主色或辅助色色号。', true);
    }
    if (['paletteColor', 'paletteAlpha', 'paletteAlphaNumber', 'paletteMarker', 'paletteLineOffset', 'paletteDashGap'].includes(el.name)) { render(); }
  });
  root.addEventListener('input', event => {
    const el = event.target;
    if (el.name === 'paletteSeed' || el.name === 'paletteSecond') { field(el.name + 'Code').value = el.value; return; }
    if (!['paletteColor', 'paletteAlpha', 'paletteAlphaNumber', 'paletteMarker', 'paletteLineOffset', 'paletteDashGap'].includes(el.name) || el.value === '' || !el.validity.valid) return;
    editable();
    if (el.name === 'paletteColor') { draft[mode].colors[active].hex = el.value.toUpperCase(); field('paletteColorCode').value = format === 'hex' ? el.value.toUpperCase() : rgbCode(draft[mode].colors[active]); }
    else if (el.name === 'paletteMarker') { draft[mode].markerHeight = Number(el.value); q('.mp-marker output').textContent = el.value + '%'; }
    else if (el.name === 'paletteLineOffset') { draft[mode].underlineOffset = Number(el.value); q('.mp-offset-value').textContent = el.value + 'px'; }
    else if (el.name === 'paletteDashGap') { draft[mode].dashGap = Number(el.value); q('.mp-dash-value').textContent = el.value + 'px'; }
    else { draft[mode].colors[active].alpha = Number(el.value); if (active === 'decoration') draft[mode].decorationAlpha[draft[mode].style] = Number(el.value); field(el.name === 'paletteAlpha' ? 'paletteAlphaNumber' : 'paletteAlpha').value = el.value; }
    changed(); schedulePreview();
  });
  root.addEventListener('keydown', event => {
    if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); close(); }
    if (event.key !== 'Tab') return;
    const elements = [...root.querySelectorAll('button, input, select, summary')].filter(el => !el.disabled && el.getClientRects().length);
    const first = elements[0], end = elements.at(-1);
    if (event.shiftKey && doc.activeElement === first) { event.preventDefault(); end?.focus(); }
    else if (!event.shiftKey && doc.activeElement === end) { event.preventDefault(); first?.focus(); }
  });
  window.addEventListener('resize', fit, { passive: true });
  window.visualViewport?.addEventListener('resize', fit, { passive: true });
  window.visualViewport?.addEventListener('scroll', fit, { passive: true });
  function apply() {
    const result = activePalette(settings(), character()?.key);
    const key = JSON.stringify([result, character()?.key]);
    if (key !== last) {
      last = key;
      for (const name of owned) body.style.removeProperty(name); owned.clear();
      for (const [name, value] of Object.entries(quoteVariables(result.mode))) ownVariable(name, value);
      const toastMode = result.scheme && result.mode.link ? result.mode : defaultPalette(settings().night ? 'night' : 'day');
      for (const [name, value] of Object.entries(notificationColors(toastMode, !!settings().night))) ownVariable('--mist-toast-' + name, value);
      if (result.scheme) {
        for (const name of CHAT_COLORS) ownVariable('--mist-chat-' + name, rgba(result.mode.colors[name]));
        // Toolbar colors follow the quote hue, keeping opacity usable independently.
        ownVariable('--mist-shortcut-color', result.mode.colors.quote.hex);
        ownVariable('--mist-shortcut-hover', mixColor(result.mode.colors.quote.hex, settings().night ? '#E5DED2' : '#38352F', .12));
        if (result.mode.link) {
          const c = result.mode.colors, bg = c.panelBg.hex, text = c.panelText.hex, accent = c.panelAccent.hex;
          ownVariable('--mist-own-bg', rgba(c.panelBg)); ownVariable('--mist-own-text', rgba(c.panelText)); ownVariable('--mist-own-accent', rgba(c.panelAccent));
          ownVariable('--mist-own-soft', mixColor(bg, text, .06)); ownVariable('--mist-own-field', mixColor(bg, accent, .11)); ownVariable('--mist-own-muted', mixColor(bg, text, .73));
          ownVariable('--mist-own-track', mixColor(bg, accent, .28));
          ownVariable('--mist-own-selected', mixColor(bg, accent, .20));
          ownVariable('--mist-own-toggle-thumb', bg);
          ownVariable('--mist-own-check-ink', contrastRatio(accent, '#FFFFFF') > contrastRatio(accent, '#242522') ? '#FFFFFF' : '#242522');
          ownVariable('--mist-own-select-arrow', 'url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' viewBox=\'0 0 12 8\'%3E%3Cpath d=\'m1 1 5 5 5-5\' fill=\'none\' stroke=\'%23' + accent.slice(1) + '\' stroke-width=\'1.5\'/%3E%3C/svg%3E")');
          ownVariable('--mist-own-hover', mixColor(bg, accent, .17)); ownVariable('--mist-pacman-skin', rgba(c.panelAccent));
          ownVariable('--mist-pacman-eye', rgba(c.panelEye));
        }
      }
      body.dataset.mistQuoteStyle = result.mode.style;
    }
    const label = doc.querySelector('.mist-palette-current');
    if (label) label.textContent = result.scheme?.name || '60度默认配色';
    const swatches = doc.querySelector('.mist-palette-swatches');
    if (swatches) {
      const values = ['body', 'quote', 'signature', 'signatureBg'].map(name => rgba(result.mode.colors[name]));
      if (swatches.dataset.colors !== values.join('|')) { swatches.dataset.colors = values.join('|'); swatches.replaceChildren(...values.map(value => { const s = doc.createElement('span'); s.style.background = value; return s; })); }
    }
    return result.mode.style;
  }
  return { open, apply, cleanup() {
    alive = false; close(); root.remove(); link.remove();
    for (const name of owned) body.style.removeProperty(name); owned.clear();
    delete body.dataset.mistQuoteStyle;
    window.removeEventListener('resize', fit); window.visualViewport?.removeEventListener('resize', fit); window.visualViewport?.removeEventListener('scroll', fit);
  } };
}
