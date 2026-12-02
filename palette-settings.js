// Stored colors are independent of host theme variables, image settings and layout.
export const COLOR_LABELS = Object.freeze({ body: '正文文字', quote: '引号文字', decoration: '引号装饰',
  index: '信笺编号', signature: '署名文字', signatureBg: '署名背景', meta: '日期与词元', controls: '翻页与操作',
  panelBg: '面板背景', panelText: '面板文字', panelAccent: '界面强调与糖豆人', panelEye: '糖豆人眼睛' });
export const CHAT_COLORS = ['body', 'quote', 'decoration', 'index', 'signature', 'signatureBg', 'meta', 'controls'];
export const PANEL_COLORS = ['panelBg', 'panelText', 'panelAccent', 'panelEye'];
const own = (object, key) => Object.prototype.hasOwnProperty.call(object || {}, key);
const clone = value => structuredClone(value);
const validated = new WeakSet();
const color = (hex, alpha = 100) => ({ hex, alpha });
export function defaultPalette(mode = 'day', tint = true) {
  const night = mode === 'night';
  return { colors: night ? {
    body: color('#E5DED2'), quote: color('#C4A980'), decoration: color('#C4A980', 15), index: color('#B39A79'),
    signature: color('#B39A79'), signatureBg: color('#AE926C', 14), meta: color('#B8AFA2'), controls: color('#B39A79'),
    panelBg: color('#282925'), panelText: color('#E5DED2'), panelAccent: color('#C4A980'), panelEye: color('#25231E')
  } : {
    body: color('#38352F'), quote: color('#826448'), decoration: color('#9C815D', 12), index: color('#80694D'),
    signature: color('#80694D'), signatureBg: color('#AE926C', 14), meta: color('#958671'), controls: color('#80694D'),
    panelBg: color('#F8F7F1'), panelText: color('#38352F'), panelAccent: color('#9C815D'), panelEye: color('#25231E')
  }, style: tint ? 'tint' : 'none', markerHeight: 38, underline: 'solid', underlineOffset: 2, dashGap: 3,
    decorationAlpha: { none: night ? 15 : 12, tint: night ? 15 : 12, underline: 75, marker: 30 } };
}
export function parseColor(raw) {
  const text = String(raw || '').trim();
  const hex = text.match(/^#?([a-f\d]{3}|[a-f\d]{6}|[a-f\d]{8})$/i);
  if (hex) {
    let value = hex[1];
    if (value.length === 3) value = [...value].map(c => c + c).join('');
    return { hex: '#' + value.slice(0, 6).toUpperCase(),
      ...(value.length === 8 ? { alpha: Math.round(parseInt(value.slice(6), 16) / 255 * 100) } : {}) };
  }
  const match = text.match(/^(?:rgba?\()?\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})(?:\s*,\s*(0(?:\.\d+)?|1(?:\.0+)?))?\s*\)?$/i);
  if (!match) return null;
  const rgb = match.slice(1, 4).map(Number);
  if (rgb.some(n => n > 255)) return null;
  return { hex: '#' + rgb.map(n => n.toString(16).padStart(2, '0')).join('').toUpperCase(),
    ...(match[4] === undefined ? {} : { alpha: Math.round(Number(match[4]) * 100) }) };
}
function normalizeMode(input, mode, tint) {
  const result = defaultPalette(mode, tint);
  for (const key of Object.keys(COLOR_LABELS)) {
    const source = input?.colors?.[key];
    const parsed = parseColor(source?.hex);
    if (parsed) result.colors[key] = { hex: parsed.hex, alpha: Number.isFinite(source.alpha) ? Math.max(0, Math.min(100, source.alpha)) : result.colors[key].alpha };
  }
  if (['none', 'tint', 'underline', 'marker'].includes(input?.style)) result.style = input.style;
  if (Number.isFinite(input?.markerHeight)) result.markerHeight = Math.max(15, Math.min(90, input.markerHeight));
  if (input?.underline === 'dashed') result.underline = 'dashed';
  if (Number.isFinite(input?.underlineOffset)) result.underlineOffset = Math.max(0, Math.min(6, input.underlineOffset));
  if (Number.isFinite(input?.dashGap)) result.dashGap = Math.max(1, Math.min(10, input.dashGap));
  for (const style of ['none', 'tint', 'underline', 'marker']) {
    if (Number.isFinite(input?.decorationAlpha?.[style])) result.decorationAlpha[style] = Math.max(0, Math.min(100, input.decorationAlpha[style]));
  }
  result.decorationAlpha[result.style] = result.colors.decoration.alpha;
  return result;
}
export function paletteState(settings) {
  if (settings.palettes && validated.has(settings.palettes)) return settings.palettes;
  const old = settings.palettes;
  const result = { version: 1, base: { day: defaultPalette('day', settings.quoteTint !== false), night: defaultPalette('night', settings.quoteTint !== false) },
    schemes: Object.create(null), bindings: Object.create(null) };
  if (old?.version === 1) {
    for (const mode of ['day', 'night']) result.base[mode] = normalizeMode(old.base?.[mode], mode, settings.quoteTint !== false);
    for (const [id, scheme] of Object.entries(old.schemes || {})) {
      if (!/^palette-[a-z\d-]+$/i.test(id) || !scheme || typeof scheme !== 'object') continue;
      result.schemes[id] = { name: String(scheme.name || '未命名方案').slice(0, 40), link: scheme.link === true,
        day: normalizeMode(scheme.day, 'day', true), night: normalizeMode(scheme.night, 'night', true) };
    }
    for (const [avatar, binding] of Object.entries(old.bindings || {})) {
      const ids = [...new Set((Array.isArray(binding?.schemes) ? binding.schemes : []).filter(id => own(result.schemes, id)))];
      result.bindings[avatar] = { schemes: ids, active: ids.includes(binding?.active) ? binding.active : '' };
    }
  }
  settings.palettes = result;
  validated.add(result);
  return result;
}
export function activePalette(settings, avatar) {
  const state = paletteState(settings);
  const binding = avatar && own(state.bindings, avatar) ? state.bindings[avatar] : null;
  const scheme = binding?.active && own(state.schemes, binding.active) ? state.schemes[binding.active] : null;
  return { id: scheme ? binding.active : '', scheme, mode: (scheme || state.base)[settings.night ? 'night' : 'day'] };
}
export function bindPalette(state, avatar, id) {
  if (!avatar) return;
  const binding = own(state.bindings, avatar) ? state.bindings[avatar] : { schemes: [], active: '' };
  if (id && !own(state.schemes, id)) return;
  if (id && !binding.schemes.includes(id)) binding.schemes.push(id);
  binding.active = id;
  state.bindings[avatar] = binding;
}
export function deletePalette(state, id) {
  delete state.schemes[id];
  for (const binding of Object.values(state.bindings)) {
    binding.schemes = binding.schemes.filter(key => key !== id);
    if (binding.active === id) binding.active = '';
  }
}
export function createPalette(settings, name = '新配色') {
  const base = paletteState(settings).base;
  return { name, link: false, day: clone(base.day), night: clone(base.night) };
}
export function rgba(value) {
  const n = parseInt(value.hex.slice(1), 16);
  return `rgba(${n >> 16},${n >> 8 & 255},${n & 255},${value.alpha / 100})`;
}
export function rgbCode(value) {
  const n = parseInt(value.hex.slice(1), 16);
  return `${n >> 16}, ${n >> 8 & 255}, ${n & 255}`;
}
export function mixColor(a, b, weight) {
  const rgb = hex => hex.slice(1).match(/../g).map(n => parseInt(n, 16));
  const x = rgb(a), y = rgb(b);
  return '#' + x.map((v, i) => Math.round(v * (1 - weight) + y[i] * weight).toString(16).padStart(2, '0')).join('').toUpperCase();
}
export function contrastRatio(a, b) {
  const luminance = hex => hex.slice(1).match(/../g).map(n => parseInt(n, 16) / 255)
    .map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4)
    .reduce((sum, v, i) => sum + v * [.2126, .7152, .0722][i], 0);
  const x = luminance(a), y = luminance(b);
  return (Math.max(x, y) + .05) / (Math.min(x, y) + .05);
}
function readable(hex, background, target = 4.5) {
  if (contrastRatio(hex, background) >= target) return hex;
  const end = contrastRatio('#000000', background) > contrastRatio('#FFFFFF', background) ? '#000000' : '#FFFFFF';
  let low = 0, high = 1;
  for (let i = 0; i < 16; i++) {
    const mid = (low + high) / 2;
    if (contrastRatio(mixColor(hex, end, mid), background) >= target) high = mid;
    else low = mid;
  }
  return mixColor(hex, end, high);
}
export function generatePalette(primary, secondary = primary, appearance = null) {
  const first = parseColor(primary)?.hex, second = parseColor(secondary)?.hex;
  if (!first || !second) throw new Error('请填写有效的主色与辅助色。');
  const scheme = { name: '自动配色', link: false };
  for (const mode of ['day', 'night']) {
    const night = mode === 'night', bg = night ? '#242522' : '#F8F7F1';
    const p = defaultPalette(mode), c = p.colors;
    const style = appearance?.[mode]?.style || 'tint';
    const alpha = appearance?.[mode]?.decorationAlpha?.[style] ?? (night ? 22 : 14);
    const decorationHue = night ? readable(first, bg) : first;
    const fill = style === 'underline' || style === 'none' ? bg : mixColor(bg, decorationHue, alpha / 100);
    c.body = color(readable(mixColor(first, night ? '#E5DED2' : '#38352F', .90), bg, 7));
    c.quote = color(readable(readable(first, fill), bg));
    c.decoration = color(style === 'underline' ? c.quote.hex : decorationHue, alpha);
    c.index = color(readable(second, bg)); c.signature = color(readable(readable(second, mixColor(bg, second, night ? .22 : .16)), bg));
    c.signatureBg = color(second, night ? 22 : 16);
    c.meta = color(readable(mixColor(second, night ? '#B8AFA2' : '#817769', .75), bg));
    c.controls = color(readable(second, bg));
    c.panelBg = color(mixColor(night ? '#282925' : '#F8F7F1', first, .05));
    c.panelText = color(readable(c.body.hex, c.panelBg.hex, 7));
    c.panelAccent = color(readable(first, c.panelBg.hex));
    c.panelEye = color(contrastRatio(c.panelAccent.hex, '#25231E') >= 3 ? '#25231E' : '#F8F7F1');
    scheme[mode] = p;
  }
  return scheme;
}
export function readingMargins(settings, phone) {
  if (!settings.readingMargins || typeof settings.readingMargins !== 'object') settings.readingMargins = {};
  const key = phone ? 'mobile' : 'desktop';
  if (!settings.readingMargins[key] || typeof settings.readingMargins[key] !== 'object') settings.readingMargins[key] = { left: null, right: null, linked: true };
  const value = settings.readingMargins[key];
  for (const side of ['left', 'right']) {
    if (value[side] !== null) value[side] = Number.isFinite(value[side]) ? Math.max(0, Math.min(96, value[side])) : null;
  }
  value.linked = value.linked !== false;
  return value;
}
