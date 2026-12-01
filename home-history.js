// The host welcome page requests only 15 files. Load the complete metadata list
// without replacing the host's fetch function or modifying its welcome page.
export function createChatArchive({ doc, context, onChange,
  loadHost = async () => Promise.all([import('/script.js'), import('/scripts/group-chats.js')]) }) {
  let alive = true, controller, revision = 0, loading = false, error = false;
  let rows = new Map(), pending = false;
  const pinKey = 'manbei_shoutie_archive_pins';
  const ownRows = new WeakSet();
  let pinSource = null, pinValues = {};
  const keyOf = row => JSON.stringify([row.dataset.avatar || '', row.dataset.group || '', row.dataset.file || '']);
  function pins() {
    try {
      const raw = context()?.accountStorage?.getItem(pinKey) || '{}';
      if (raw !== pinSource) {
        const value = JSON.parse(raw);
        pinValues = value && typeof value === 'object' && !Array.isArray(value) ? value : {};
        pinSource = raw;
      }
      return pinValues;
    }
    catch { return {}; }
  }
  function pinned(row) {
    const value = pins()[keyOf(row)];
    return typeof value === 'boolean' ? value : undefined;
  }
  function timestamp(value) {
    const moment = context()?.timestampToMoment?.(value);
    if (moment?.isValid?.()) return moment.valueOf();
    if (typeof value === 'number') return value;
    const n = Date.parse(value);
    return Number.isFinite(n) ? n : 0;
  }
  function makeRow(data, ctx, characters, groups) {
    const character = characters.get(data.avatar);
    const group = groups.get(String(data.group));
    if (!character && !group) return null;
    const row = doc.createElement('div');
    row.className = 'recentChat';
    row.dataset.avatar = character ? data.avatar : '';
    row.dataset.group = group ? String(group.id) : '';
    row.dataset.file = String(data.file_name).replace(/\.jsonl$/i, '');
    row.dataset.mistTime = String(timestamp(data.last_mes));
    const span = (cls, text) => {
      const el = doc.createElement('span'); el.className = cls; el.textContent = text || ''; return el;
    };
    const title = span('chatName'); title.append(span('', row.dataset.file));
    const stats = span('chatStats'), count = span('counterBlock');
    const small = doc.createElement('small'); small.textContent = String(data.chat_items ?? ''); count.append(small);
    stats.append(count, span('fileSize', data.file_size));
    const time = Number(row.dataset.mistTime);
    const date = span('chatDate', time ? new Date(time).toLocaleDateString() : '');
    date.title = time ? new Date(time).toISOString() : '';
    const avatar = span('avatar'), img = doc.createElement('img');
    img.src = character ? (ctx.getThumbnailUrl?.('avatar', data.avatar) || '/characters/' + encodeURIComponent(data.avatar))
      : group.avatar_url || '/img/ai4.png';
    img.alt = ''; avatar.append(img);
    row.append(span('characterName', character?.name || group?.name), title, stats,
      span('chatMessage', data.mes), date, avatar);
    ownRows.add(row);
    return row;
  }
  async function refresh() {
    if (!alive || !context()?.getRequestHeaders) return;
    const token = ++revision;
    controller?.abort(); controller = new AbortController();
    const request = controller;
    const timeout = setTimeout(() => request.abort(), 60000);
    loading = true; error = false; onChange();
    try {
      const response = await fetch('/api/chats/recent', { method: 'POST',
        headers: context().getRequestHeaders(), cache: 'no-store',
        // Explicit max also works with hosts whose default is a short list.
        body: JSON.stringify({ max: Number.MAX_SAFE_INTEGER }), signal: request.signal });
      if (!response.ok) throw new Error('聊天记录读取失败');
      const data = await response.json();
      if (!Array.isArray(data)) throw new Error('聊天记录格式不兼容');
      if (!alive || token !== revision) return;
      // Resolve each avatar/group once, instead of scanning the complete card
      // list again for every chat file. Keep the existing first-match behavior.
      const ctx = context(), characters = new Map(), groups = new Map();
      for (const item of ctx?.characters || []) if (typeof item?.avatar === 'string' && !characters.has(item.avatar)) characters.set(item.avatar, item);
      for (const item of ctx?.groups || []) if (item?.id != null && !groups.has(String(item.id))) groups.set(String(item.id), item);
      rows = new Map();
      for (const record of data) {
        if (!record || typeof record.file_name !== 'string') continue;
        const row = makeRow(record, ctx, characters, groups);
        if (row) rows.set(keyOf(row), row);
      }
    } catch (cause) {
      if (alive && token === revision) {
        error = true; console.warn('[60度] 全部聊天记录暂未读取成功', cause);
      }
    } finally {
      clearTimeout(timeout);
      if (alive && token === revision) { loading = false; onChange(); }
    }
  }
  function report(error) {
    console.warn('[60度] 聊天操作未完成', error);
    globalThis.toastr?.error?.('聊天操作未完成，请稍后重试或从角色管理中打开。');
  }
  async function action(action, row) {
    if (!alive || pending) return;
    const ctx = context(), avatar = row.dataset.avatar, groupId = row.dataset.group, file = row.dataset.file;
    const characterId = ctx?.characters?.findIndex(c => c.avatar === avatar);
    if (action === 'pin') {
      const value = { ...pins() }, key = keyOf(row);
      const nativePinned = row.querySelector('.pinChat')?.classList.contains('active') || row.classList.contains('pinned');
      value[key] = !(pinned(row) ?? nativePinned);
      try {
        if (!ctx?.accountStorage) throw new Error('账户存储不可用');
        ctx.accountStorage.setItem(pinKey, JSON.stringify(value)); onChange();
      } catch (error) { report(error); }
      return;
    }
    pending = true;
    try {
      if (!groupId && !(characterId >= 0)) throw new Error('角色不存在');
      if (action === 'open') {
        if (groupId) {
          const [host, groups] = await loadHost();
          if (!alive) return;
          const opened = await groups.openGroupById(groupId);
          if (opened === false) return;
          host.setActiveGroup?.(groupId);
          if (ctx.getCurrentChatId?.() !== file) await ctx.openGroupChat(groupId, file);
        } else {
          await ctx.selectCharacterById(characterId);
          if (!alive || String(context()?.characterId) !== String(characterId)) return;
          if (context()?.getCurrentChatId?.() !== file) await ctx.openCharacterChat(file);
        }
        ctx.saveSettingsDebounced?.();
      } else if (action === 'rename' || action === 'delete') {
        if (!ctx.callGenericPopup || !ctx.POPUP_TYPE) throw new Error('宿主弹窗接口不可用');
        const answer = action === 'rename'
          ? await ctx.callGenericPopup('重命名聊天', ctx.POPUP_TYPE.INPUT, file)
          : await ctx.callGenericPopup('删除这份聊天文件？此操作无法撤销。', ctx.POPUP_TYPE.CONFIRM);
        if (!alive || !answer) return;
        if (action === 'rename' && (typeof answer !== 'string' || !answer.trim() || answer.trim() === file)) return;
        const [host, groups] = await loadHost();
        if (!alive) return;
        if (action === 'rename') {
          await host.renameGroupOrCharacterChat({ characterId: groupId ? undefined : String(characterId),
            groupId: groupId || undefined, oldFileName: file, newFileName: answer.trim(), loader: false });
        } else if (groupId) await groups.deleteGroupChatByName(groupId, file);
        else await host.deleteCharacterChatByName(String(characterId), file);
        await refresh();
      }
    } catch (error) { if (alive) report(error); }
    finally { pending = false; }
  }
  return {
    refresh, action, pinned,
    time: row => rows.get(keyOf(row))?.dataset.mistTime,
    owns: row => ownRows.has(row),
    merge(native) {
      const result = new Map(rows);
      // Retain native handlers for rows already supplied by the welcome page.
      for (const row of native) result.set(keyOf(row), row);
      return [...result.values()];
    },
    status: () => loading ? '正在读取全部聊天记录…' : error
      ? '完整记录暂未读取成功，当前显示已读取的记录。' : '',
    hasError: () => error,
    cleanup() { alive = false; revision++; controller?.abort(); rows.clear(); pinSource = null; pinValues = {}; }
  };
}
