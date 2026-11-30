export function newBackground(night = false) {
  return { source: 'plain', imageId: '', x: 50, y: 50, scale: 100, fit: 'cover',
    blur: 0, shade: night ? 55 : 60 };
}
export function migrateBackgrounds(s) {
  if (s.backgrounds) return;
  const night = { ...newBackground(true), ...s.backgroundFocus,
    source: s.background === 'character' ? 'character' : s.background === 'upload' ? 'upload' : 'plain',
    imageId: s.background === 'upload' ? 'legacy-night' : '', blur: s.blur ?? 0, shade: s.darkness ?? 55 };
  s.backgrounds = { day: { ...newBackground(), source: s.dayBackground === 'paper' ? 'paper' : 'plain' }, night };
  s.characterBackgrounds = {};
  // Old character focal positions were always auto-applied to character images.
  if (night.source === 'character') for (const [avatar, focus] of Object.entries(s.backgroundFocusByCharacter || {}))
    s.characterBackgrounds[avatar] = { night: { ...night, ...focus } };
}
export function backgroundFor(s, mode, avatar = '') {
  return { ...newBackground(mode === 'night'), ...s.backgrounds[mode],
    ...s.characterBackgrounds?.[avatar]?.[mode] };
}
export function editBackground(s, mode, avatar = '') {
  if (!avatar) return s.backgrounds[mode];
  s.characterBackgrounds ??= {};
  s.characterBackgrounds[avatar] ??= {};
  return s.characterBackgrounds[avatar][mode] ??= { ...backgroundFor(s, mode) };
}
export function forgetImage(s, id) {
  const all = [...Object.values(s.backgrounds), ...Object.values(s.characterBackgrounds || {}).flatMap(v => Object.values(v))];
  for (const cfg of all) if (cfg.imageId === id) { cfg.imageId = ''; if (cfg.source === 'upload') cfg.source = 'plain'; }
}
