import { createImageLibrary } from './image-library.js?v=0.6.2';
import { backgroundFor, selectBackground, adjustBackground, forgetImage } from './background-settings.js?v=0.6.2';

export function initGalleryPanel(section, { settings, context, character, save, onChange, storage }) {
  const doc = section.ownerDocument;
  const library = createImageLibrary(storage);
  let alive = true, target = '', imageId = '', imageUrl = '', request = 0, frame = 0, busy = false;
  let gallerySignature = '', targetSignature = '', lastCharacter;
  const mode = () => settings().night ? 'night' : 'day';
  const cfg = () => backgroundFor(settings(), mode(), target, character()?.key);
  const range = (name, label, min, max) => '<label class="mist-control"><span>' + label +
    '</span><input type="range" name="' + name + '" min="' + min + '" max="' + max + '" step=".1"></label>';
  section.innerHTML = '<strong class="mist-background-title">正文背景</strong>' +
    '<label>适用角色<select name="backgroundTarget" aria-label="背景适用角色"></select></label>' +
    '<small class="mist-background-target-note"></small>' +
    '<select name="backgroundSource" aria-label="背景来源"></select>' +
    '<div class="mist-library"><label class="mist-upload">上传到图库<input name="galleryFiles" type="file" accept="image/*" multiple></label>' +
    '<small class="mist-library-status" role="status">正在读取本地图库…</small>' +
    '<div class="mist-gallery" role="group" aria-label="本地背景图库"></div>' +
    '<div class="mist-gallery-actions"><button type="button" class="mist-image-delete">删除选中图片</button>' +
    '<button type="button" class="mist-background-unbind">恢复角色默认背景</button></div></div>' +
    '<div class="mist-image-adjustments"><label>显示方式<select name="backgroundFit"><option value="cover">铺满画布</option><option value="contain">完整图片</option></select></label>' +
    range('backgroundX', '左右', 0, 100) + range('backgroundY', '上下', 0, 100) +
    range('backgroundScale', '比例', 25, 300) + range('backgroundBlur', '模糊', 0, 24) +
    range('backgroundShade', '遮罩', 0, 90) +
    '<small class="mist-shade-note"></small><small>每张图片分别记忆调节值，切换时自动恢复；日夜分开保存。</small></div>';
  const status = section.querySelector('.mist-library-status');
  function notify(full = true, commit = true) {
    if (!alive) return;
    if (commit) save();
    onChange(full);
  }
  function live() {
    if (!frame) frame = requestAnimationFrame(() => { frame = 0; notify(false, false); });
  }
  function targets() {
    const chars = (context()?.characters || []).filter(c => c?.avatar);
    const signature = JSON.stringify(chars.map(c => [c.avatar, c.name]));
    if (targetSignature === signature) return;
    targetSignature = signature;
    const select = section.querySelector('[name="backgroundTarget"]');
    select.replaceChildren(new Option('全角色', ''));
    for (const c of chars) select.append(new Option(c.name || c.avatar, c.avatar));
    if (target && !chars.some(c => c.avatar === target)) {
      select.append(new Option('已保存的角色 · ' + target, target));
    }
    select.value = target;
  }
  function renderGallery(current) {
    const entries = library.list();
    const signature = JSON.stringify([entries.map(e => e.id), current.imageId, current.source]);
    if (signature === gallerySignature) return;
    gallerySignature = signature;
    const gallery = section.querySelector('.mist-gallery');
    gallery.replaceChildren();
    for (const entry of entries) {
      const button = doc.createElement('button');
      button.type = 'button'; button.className = 'mist-gallery-item';
      button.dataset.imageId = entry.id;
      button.title = entry.name; button.setAttribute('aria-label', entry.name);
      button.setAttribute('aria-pressed', String(current.source === 'upload' && current.imageId === entry.id));
      const img = doc.createElement('img');
      img.src = entry.thumb; img.alt = ''; img.loading = 'lazy';
      const caption = doc.createElement('span'); caption.textContent = entry.name;
      button.append(img, caption); gallery.append(button);
    }
  }
  function sync() {
    if (!alive) return;
    const currentAvatar = character()?.key || '';
    if (currentAvatar !== lastCharacter) {
      target = settings().characterBackgrounds?.[currentAvatar]?.[mode()] ? currentAvatar : '';
      lastCharacter = currentAvatar;
    }
    targets();
    const current = cfg(), night = settings().night;
    section.querySelector('.mist-background-title').textContent = night ? '夜间正文背景' : '日间正文背景';
    const source = section.querySelector('[name="backgroundSource"]');
    const choices = night ? [['plain','炭灰纯色'],['character','当前角色原图'],['upload','本地图库']]
      : [['plain','米白纯色'],['paper','米白纸纹'],['character','当前角色原图'],['upload','本地图库']];
    if (source.dataset.mode !== mode()) {
      source.replaceChildren(...choices.map(([v,n]) => new Option(n,v))); source.dataset.mode = mode();
    }
    source.value = current.source;
    section.querySelector('[name="backgroundTarget"]').value = target;
    const selected = (context()?.characters || []).find(c => c?.avatar === target);
    section.querySelector('.mist-background-target-note').textContent = target
      ? '图片与调节值绑定到「' + (selected?.name || target) + '」的' + (night ? '夜间' : '日间') + '背景，进入该角色时自动使用。'
      : '调节同步到所有角色（含当前角色），保留各自图片；选图作为未绑定角色的默认背景。';
    section.querySelector('[name="backgroundFit"]').value = current.fit;
    for (const [name,key] of Object.entries({backgroundX:'x',backgroundY:'y',backgroundScale:'scale',backgroundBlur:'blur',backgroundShade:'shade'}))
      section.querySelector('[name="' + name + '"]').value = current[key];
    const boundImage = !target && Object.values(settings().characterBackgrounds || {})
      .some(modes => ['character','upload'].includes(modes[mode()]?.source));
    section.querySelector('.mist-image-adjustments').hidden = !boundImage && !['character','upload'].includes(current.source);
    section.querySelector('.mist-shade-note').textContent = night ? '遮罩越高，背景越暗。' : '遮罩越高，米白覆盖越多，文字更清楚。';
    section.querySelector('.mist-image-delete').disabled = busy || current.source !== 'upload' || !current.imageId || !library.list().some(e => e.id === current.imageId);
    section.querySelector('.mist-background-unbind').disabled = busy || !target || !settings().characterBackgrounds?.[target]?.[mode()];
    renderGallery(current);
  }
  function fileData(file) {
    return new Promise((resolve,reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result); reader.onerror = () => reject(new Error('图片读取失败。'));
      reader.readAsDataURL(file);
    });
  }
  const keys = { backgroundX:'x',backgroundY:'y',backgroundScale:'scale',backgroundBlur:'blur',backgroundShade:'shade' };
  section.addEventListener('input', event => {
    event.stopPropagation();
    if (busy || !keys[event.target.name]) return;
    adjustBackground(settings(), mode(), target, keys[event.target.name], Number(event.target.value), character()?.key);
    live();
  });
  section.addEventListener('change', async event => {
    event.stopPropagation();
    const el = event.target;
    if (busy) return;
    if (keys[el.name]) {
      if (frame) cancelAnimationFrame(frame); frame = 0;
      notify(false); return;
    }
    if (el.name === 'backgroundTarget') { target = el.value; sync(); onChange(true); return; }
    if (el.name === 'backgroundSource') selectBackground(settings(), mode(), target, { source: el.value }, character()?.key);
    else if (el.name === 'backgroundFit') {
      adjustBackground(settings(), mode(), target, 'fit', el.value, character()?.key);
      adjustBackground(settings(), mode(), target, 'scale', 100, character()?.key);
    }
    else if (el.name === 'galleryFiles') {
      const files = [...el.files || []], s = settings(), selectedMode = mode(), selectedTarget = target, selectedAvatar = character()?.key;
      if (!files.length) return;
      busy = true; status.textContent = '正在保存图片…'; sync();
      try {
        let last;
        for (const file of files) {
          if (!file.type.startsWith('image/') || file.size > 8 * 1024 * 1024) throw new Error('请选择每张不超过 8 MB 的图片。');
          last = await library.add(await fileData(file), file.name);
        }
        if (alive && settings() === s && last) {
          selectBackground(s, selectedMode, selectedTarget, { source: 'upload', imageId: last.id }, selectedAvatar);
        }
        if (alive) status.textContent = '已存入本地图库。';
      } catch (error) { if (alive) status.textContent = error.message || '保存失败，请检查本地存储空间。'; }
      finally { busy = false; el.value = ''; if (alive) { gallerySignature = ''; notify(); } }
      return;
    } else return;
    notify();
  });
  section.addEventListener('click', async event => {
    const button = event.target.closest('button');
    if (!button) return;
    event.stopPropagation();
    if (busy) return;
    if (button.dataset.imageId) {
      selectBackground(settings(), mode(), target, { source: 'upload', imageId: button.dataset.imageId }, character()?.key); notify();
    } else if (button.classList.contains('mist-background-unbind')) {
      if (target && settings().characterBackgrounds?.[target]) {
        delete settings().characterBackgrounds[target][mode()]; notify();
      }
    } else if (button.classList.contains('mist-image-delete')) {
      const id = cfg().imageId;
      if (!id || !confirm('从本地图库删除这张图片，并解除它的背景绑定？')) return;
      busy = true;
      try { await library.remove(id); if (alive) { forgetImage(settings(), id); status.textContent = '已删除图片并解除绑定。'; } }
      catch (error) { if (alive) status.textContent = '删除失败，请重试。'; }
      finally { busy = false; if (alive) { gallerySignature = ''; notify(); } }
    }
  });
  library.init().then(() => {
    if (!alive) return;
    status.textContent = library.list().length ? '图片保存在当前浏览器或 App 的本地图库。' : '图库为空，可一次上传多张图片。';
    sync(); onChange(true);
  }).catch(() => { if (alive) status.textContent = '本地图库暂不可用；请检查存储权限后重载。'; });
  return {
    sync,
    view() {
      const current = character();
      const actual = backgroundFor(settings(), mode(), current?.key);
      const nextId = actual.source === 'upload' ? actual.imageId : '';
      if (nextId !== imageId) {
        imageId = nextId; imageUrl = '';
        const token = ++request;
        if (nextId) library.read(nextId).then(url => {
          if (alive && token === request) { imageUrl = url; onChange(false); }
        }).catch(() => { if (alive) status.textContent = '选中的图片无法读取，请重新选择或上传。'; });
      }
      return { config: actual, url: actual.source === 'character' ? current?.avatarUrl || '' : actual.source === 'upload' ? imageUrl : '' };
    },
    cleanup() { alive = false; request++; if (frame) cancelAnimationFrame(frame); }
  };
}
