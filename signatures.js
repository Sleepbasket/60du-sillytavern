// Only the displayed stamp changes; message authors and saved chat data stay intact.
const own = (value, key) => Object.prototype.hasOwnProperty.call(value || {}, key);
const validated = new WeakSet();
const sides = ['character', 'player'];
const modes = ['short', 'full', 'custom'];
function normalize(value, inherited) {
  return { mode: modes.includes(value?.mode) ? value.mode : inherited ? 'inherit' : 'short',
    text: typeof value?.text === 'string' ? value.text.slice(0, 80) : '' };
}
export function signatureState(settings) {
  if (settings.signatures && validated.has(settings.signatures)) return settings.signatures;
  const old = settings.signatures;
  const result = { version: 1, defaults: {}, characters: Object.create(null) };
  for (const side of sides) result.defaults[side] = normalize(old?.defaults?.[side], false);
  if (old?.version === 1) for (const [avatar, profile] of Object.entries(old.characters || {})) {
    if (!profile || typeof profile !== 'object') continue;
    result.characters[avatar] = Object.fromEntries(sides.map(side => [side, normalize(profile[side], true)]));
  }
  settings.signatures = result;
  validated.add(result);
  return result;
}
export function shortSignature(name) {
  const clean = String(name || '').replace(/[（(][^（）()]*[）)]/g, '').trim();
  const parts = clean.split(/[·・•]/).map(x => x.trim()).filter(Boolean);
  if (parts.length > 1) return parts[parts.length - 1];
  const han = [...clean].filter(char => /\p{Script=Han}/u.test(char));
  if (han.length >= 2) return han.slice(-2).join('');
  const latin = clean.split(/\s+/).filter(Boolean);
  return latin.length > 1 ? latin[latin.length - 1] : clean;
}
export function signatureText(settings, avatar, side, name, shorten = shortSignature) {
  const state = signatureState(settings);
  const binding = avatar && own(state.characters, avatar) ? state.characters[avatar]?.[side] : null;
  const rule = binding && binding.mode !== 'inherit' ? binding : state.defaults[side];
  const full = String(name || '').trim();
  if (rule?.mode === 'custom') return rule.text.trim() || full;
  return rule?.mode === 'full' ? full : shorten(full);
}
export function messageSignature(settings, ctx, mes, name, shorten) {
  const id = mes.getAttribute('mesid');
  const row = /^\d+$/.test(id || '') ? ctx?.chat?.[Number(id)] : null;
  const side = mes.getAttribute('is_user') === 'true' || row?.is_user === true ? 'player' : 'character';
  // Group speakers are identified by the host's original avatar, never a guessed name.
  const avatar = ctx?.groupId != null ? (side === 'character' ? row?.original_avatar : null)
    : ctx?.characters?.[ctx?.characterId]?.avatar;
  return signatureText(settings, avatar, side, name, shorten);
}
export function initSignaturePanel(slot, { settings, context, character, save, onChange }) {
  const doc = slot.ownerDocument;
  slot.innerHTML = `<details class="mist-signature-settings mist-log"><summary>落款显示</summary>
    <label><span>适用角色</span><select name="signatureTarget" aria-label="落款适用角色"></select></label>
    <small class="mist-signature-scope"></small>
    ${sides.map((side, i) => `<label><span>${i ? '玩家落款' : '角色落款'}</span><select name="signature-${side}" aria-label="${i ? '玩家' : '角色'}落款显示方式"></select></label>
      <input type="text" class="mist-signature-custom" name="signature-text-${side}" maxlength="80" placeholder="填写自定义落款" aria-label="${i ? '玩家' : '角色'}自定义落款" hidden>
      <small class="mist-signature-preview" data-preview="${side}"></small>`).join('')}
    <button type="button" class="mist-signature-reset">恢复默认落款</button>
    <small>只修改落款显示，不改角色卡、玩家名称或聊天记录；空白自定义按全称显示。</small>
  </details>`;
  const q = selector => slot.querySelector(selector);
  const field = name => slot.querySelector('[name="' + name + '"]');
  let target = '', currentKey, rosterKey = '', previousSettings = null, frame = 0, alive = true;
  function options(select, items) {
    select.replaceChildren(...items.map(([value, text]) => {
      const option = doc.createElement('option'); option.value = value; option.textContent = text; return option;
    }));
  }
  function preview() {
    const ctx = context(), item = (ctx?.characters || []).find(c => c?.avatar === target);
    for (const side of sides) {
      const name = side === 'character' ? (item?.name || character()?.name || '角色全称') : (ctx?.name1 || '玩家全称');
      q('[data-preview="' + side + '"]').textContent = '预览：' + signatureText(settings(), target, side, name);
    }
  }
  function sync() {
    if (!alive) return;
    const s = settings(), state = signatureState(s), key = character()?.key || '';
    if (key !== currentKey) { currentKey = key; target = key; }
    const roster = (context()?.characters || []).filter(c => c?.avatar).map(c => [String(c.avatar), String(c.name || c.avatar)]);
    const nextRoster = JSON.stringify(roster);
    if (rosterKey !== nextRoster) {
      rosterKey = nextRoster;
      options(field('signatureTarget'), [['', '全角色默认'], ...roster]);
    }
    if (target && !roster.some(([avatar]) => avatar === target)) target = '';
    field('signatureTarget').value = target;
    const inherited = !!target;
    for (const side of sides) {
      const control = field('signature-' + side);
      const rule = inherited && own(state.characters, target) ? state.characters[target][side] : inherited ? normalize(null, true) : state.defaults[side];
      if (control.dataset.inherited !== String(inherited)) {
        options(control, [...(inherited ? [['inherit', '跟随全角色默认']] : []), ['short', '原有简称'], ['full', '显示全称'], ['custom', '自定义']]);
        control.dataset.inherited = String(inherited);
      }
      control.value = rule.mode;
      const input = field('signature-text-' + side);
      if (doc.activeElement !== input || previousSettings !== s) input.value = rule.text;
      input.hidden = rule.mode !== 'custom';
    }
    q('.mist-signature-scope').textContent = inherited ? '只用于所选角色的聊天；角色与玩家可分别覆盖默认。' : '未单独设置的角色使用这里的默认落款；群聊玩家也使用此默认。';
    q('.mist-signature-reset').textContent = inherited ? '清除该角色落款设置' : '恢复默认落款';
    previousSettings = s; preview();
  }
  function refresh() {
    save(); preview();
    if (!frame) frame = requestAnimationFrame(() => { frame = 0; if (alive) onChange(); });
  }
  function edit(side) {
    const state = signatureState(settings());
    if (!target) return state.defaults[side];
    if (!own(state.characters, target)) state.characters[target] = Object.fromEntries(sides.map(s => [s, normalize(null, true)]));
    return state.characters[target][side];
  }
  function change(event) {
    event.stopPropagation();
    const el = event.target;
    if (el.name === 'signatureTarget') { target = el.value; sync(); return; }
    const side = sides.find(side => el.name === 'signature-' + side);
    if (side) { edit(side).mode = el.value; sync(); refresh(); }
  }
  function input(event) {
    event.stopPropagation();
    const side = sides.find(side => event.target.name === 'signature-text-' + side);
    if (side) { edit(side).text = event.target.value.slice(0, 80); refresh(); }
  }
  function click(event) {
    event.stopPropagation();
    if (!event.target.closest('.mist-signature-reset')) return;
    const state = signatureState(settings());
    if (target) delete state.characters[target];
    else for (const side of sides) state.defaults[side] = normalize(null, false);
    sync(); refresh();
  }
  slot.addEventListener('change', change); slot.addEventListener('input', input); slot.addEventListener('click', click);
  sync();
  return { sync, cleanup() {
    alive = false; if (frame) cancelAnimationFrame(frame);
    slot.removeEventListener('change', change); slot.removeEventListener('input', input); slot.removeEventListener('click', click);
    slot.replaceChildren();
  } };
}
