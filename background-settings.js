export function newBackground(night = false) {
  return { source: 'plain', imageId: '', x: 50, y: 50, scale: 100, fit: 'cover',
    blur: 0, shade: night ? 55 : 60 };
}
const IMAGE_FIELDS = ['x', 'y', 'scale', 'fit', 'blur', 'shade'];
function adjustments(config, mode) {
  const defaults = newBackground(mode === 'night');
  return Object.fromEntries(IMAGE_FIELDS.map(key => [key, config[key] ?? defaults[key]]));
}
function imageKey(config, avatar) {
  if (config.source === 'upload' && config.imageId) return 'upload:' + config.imageId;
  if (config.source === 'character' && avatar) return 'character:' + avatar;
  return '';
}
function prepareMemory(config, mode, avatar) {
  if (!config.imageAdjustments) {
    config.imageAdjustments = {};
    const key = imageKey(config, avatar);
    if (key) config.imageAdjustments[key] = adjustments(config, mode);
    // Before a character is available, retain the old visible adjustment once.
    else if (config.source === 'character') config.pendingCharacterAdjustment = adjustments(config, mode);
  }
  if (config.pendingCharacterAdjustment && config.source === 'character' && avatar) {
    config.imageAdjustments['character:' + avatar] ??= config.pendingCharacterAdjustment;
    delete config.pendingCharacterAdjustment;
  }
}
function remember(config, mode, avatar, visible) {
  prepareMemory(config, mode, avatar);
  const key = imageKey(config, avatar);
  if (key) config.imageAdjustments[key] = adjustments(visible, mode);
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
export function backgroundFor(s, mode, avatar = '', displayAvatar = '') {
  const global = s.backgrounds[mode], role = s.characterBackgrounds?.[avatar]?.[mode];
  const pictureAvatar = avatar || displayAvatar;
  prepareMemory(global, mode, pictureAvatar);
  if (role) prepareMemory(role, mode, pictureAvatar);
  const config = { ...newBackground(mode === 'night'), ...global, ...role };
  const key = imageKey(config, pictureAvatar);
  if (key) Object.assign(config, role?.imageAdjustments[key] ?? global.imageAdjustments[key]
    ?? adjustments(newBackground(mode === 'night'), mode));
  delete config.imageAdjustments;
  delete config.pendingCharacterAdjustment;
  return config;
}
export function editBackground(s, mode, avatar = '', displayAvatar = '') {
  if (!avatar) return s.backgrounds[mode];
  s.characterBackgrounds ??= {};
  s.characterBackgrounds[avatar] ??= {};
  return s.characterBackgrounds[avatar][mode] ??= { ...backgroundFor(s, mode, '', avatar || displayAvatar) };
}

// A global adjustment is deliberate: update existing role overrides as well.
// Image/source bindings stay independent so each role keeps its own picture.
export function adjustBackground(s, mode, avatar, key, value, displayAvatar = '') {
  const visible = backgroundFor(s, mode, avatar, displayAvatar);
  const config = editBackground(s, mode, avatar, displayAvatar);
  config[key] = value;
  remember(config, mode, avatar || displayAvatar, { ...visible, [key]: value });
  if (!avatar) {
    // The global character-image option represents the original for each role.
    if (config.source === 'character') for (const [id, saved] of Object.entries(config.imageAdjustments)) {
      if (id.startsWith('character:')) saved[key] = value;
    }
    for (const [roleAvatar, modes] of Object.entries(s.characterBackgrounds || {})) {
      if (!modes[mode]) continue;
      const roleVisible = backgroundFor(s, mode, roleAvatar);
      modes[mode][key] = value;
      remember(modes[mode], mode, roleAvatar, { ...roleVisible, [key]: value });
    }
  }
}
export function selectBackground(s, mode, avatar, selection, displayAvatar = '') {
  const visible = backgroundFor(s, mode, avatar, displayAvatar);
  const config = editBackground(s, mode, avatar, displayAvatar);
  remember(config, mode, avatar || displayAvatar, visible);
  Object.assign(config, selection);
  const next = backgroundFor(s, mode, avatar, displayAvatar);
  Object.assign(config, adjustments(next, mode));
  remember(config, mode, avatar || displayAvatar, next);
}
export function forgetImage(s, id) {
  const all = [...Object.values(s.backgrounds), ...Object.values(s.characterBackgrounds || {}).flatMap(v => Object.values(v))];
  for (const cfg of all) {
    if (cfg.imageAdjustments) delete cfg.imageAdjustments['upload:' + id];
    if (cfg.imageId === id) { cfg.imageId = ''; if (cfg.source === 'upload') cfg.source = 'plain'; }
  }
}
