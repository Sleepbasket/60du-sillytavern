const INDEX = 'manbei_shoutie_image_library_v1';
const LEGACY = 'manbei_shoutie_night_image';
const PREFIX = 'manbei_shoutie_image_';

export async function imageThumbnail(dataUrl) {
  const img = new Image();
  img.src = dataUrl;
  try { await img.decode(); }
  catch { throw new Error('图片无法解码，请换用 PNG、JPEG、WebP 等可显示的格式。'); }
  const ratio = Math.min(1, 160 / img.naturalWidth, 120 / img.naturalHeight);
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(img.naturalWidth * ratio));
  canvas.height = Math.max(1, Math.round(img.naturalHeight * ratio));
  canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/webp', .78);
}

// Keep small previews in the index; load full original images only on demand.
export function createImageLibrary(storage, thumbnail = imageThumbnail) {
  let entries = [];
  let ready;
  let queue = Promise.resolve();
  function requireStore() {
    if (!storage?.getItem || !storage?.setItem) throw new Error('当前环境无法使用本地图库存储。');
  }
  function init() {
    return ready ??= (async () => {
      requireStore();
      const index = await storage.getItem(INDEX);
      entries = Array.isArray(index?.entries) ? index.entries : [];
      if (!index?.legacyMigrated) {
        const old = await storage.getItem(LEGACY);
        if (typeof old === 'string' && old.startsWith('data:image/') && !entries.some(e => e.id === 'legacy-night')) {
          const thumb = await thumbnail(old);
          await storage.setItem(PREFIX + 'legacy-night', old);
          entries = [...entries, { id: 'legacy-night', name: '旧版夜间背景', thumb, created: Date.now() }];
        }
        await storage.setItem(INDEX, { entries, legacyMigrated: true });
      }
      return entries;
    })();
  }
  function serial(task) {
    const result = queue.then(task);
    queue = result.catch(() => {});
    return result;
  }
  return {
    init,
    list() { return entries.slice(); },
    async read(id) {
      try { await init(); }
      catch (error) {
        // A full store must not make an existing legacy background disappear.
        if (id === 'legacy-night') return (await storage?.getItem(LEGACY)) || '';
        throw error;
      }
      if (!entries.some(e => e.id === id)) return '';
      return (await storage.getItem(PREFIX + id)) || '';
    },
    add(dataUrl, name) {
      return serial(async () => {
        await init();
        const entry = { id: globalThis.crypto?.randomUUID?.() || Date.now().toString(36) + '-' + Math.random().toString(36).slice(2), name: String(name || '背景图片'),
          thumb: await thumbnail(dataUrl), created: Date.now() };
        await storage.setItem(PREFIX + entry.id, dataUrl);
        const next = [...entries, entry];
        try { await storage.setItem(INDEX, { entries: next, legacyMigrated: true }); }
        catch (error) { await storage.removeItem(PREFIX + entry.id).catch(() => {}); throw error; }
        entries = next;
        return entry;
      });
    },
    remove(id) {
      return serial(async () => {
        await init();
        const next = entries.filter(e => e.id !== id);
        await storage.setItem(INDEX, { entries: next, legacyMigrated: true });
        entries = next;
        // Once removed from the index it is no longer selected by the UI.
        await storage.removeItem(PREFIX + id).catch(() => {});
        if (id === 'legacy-night') await storage.removeItem(LEGACY).catch(() => {});
      });
    }
  };
}
