// TauriTavern can keep only a small, replaceable window of message nodes in
// the DOM. Its mount callback is the reliable point to decorate each new row.
let managedMode = false;
let managedHooks = null;
let participantRegistered = false;

export function registerLetterChatSurface() {
  const api = window.__TAURITAVERN__?.api?.chatSurface;
  if (participantRegistered || api?.isManagedOwnershipRequired?.() !== true) return;
  if (api.protocolVersion !== 1) throw new Error('Unsupported ChatSurface protocol');
  api.registerParticipant({
    id: '60du/letter',
    protocolVersion: 1,
    didMount({ element }) {
      const owner = managedHooks;
      owner?.mount(element);
      return () => owner?.unmount(element);
    },
    didCommitContent({ element }) {
      managedHooks?.mount(element);
    }
  });
  participantRegistered = true;
  managedMode = true;
}

export function initLetter({ eventSource, eventTypes, formatSignature } = {}) {
  const chat = $('#chat')[0];
  if (!chat) return () => {};
  const doc = chat.ownerDocument;
  // SillyTavern marks older messages hidden from the AI as is_system="true".
  // They remain ordinary chat entries (type="") and should still look like
  // letters. Real system UI messages have a non-empty type and stay untouched.
  const selector = '.mes[mesid]:not([type="welcome_prompt"]):not([type="assistant_message"]):is([is_system="false"], [is_system="true"][type=""])';
  const hanDigits = '零一二三四五六七八九';
  let active = true;
  let scheduled = false;
  let topologyDirty = true, refreshAll = true, lastMessage = null;
  const dirtyMessages = new Set();
  /* ===== 01. 基础工具 ===== */
  function make(cls, text = '', tag = 'div') {
    const el = doc.createElement(tag);
    el.className = cls;
    el.textContent = text;
    return el;
  }
  function setText(el, value) {
    if (el && el.textContent !== value) el.textContent = value;
  }
  /* ===== 02. 中文数字 ===== */
  function hanNum(value) {
    const n = Number(value);
    if (!Number.isInteger(n) || n < 0) return String(value);
    if (n === 0) return '零';
    if (n >= 10000) return String(n);
    const units = ['', '十', '百', '千'];
    let result = '';
    let pendingZero = false;
    String(n).split('').forEach((digit, i, arr) => {
      const d = Number(digit);
      const place = arr.length - i - 1;
      if (d === 0) {
        if (result) pendingZero = true;
        return;
      }
      if (pendingZero) {
        result += '零';
        pendingZero = false;
      }
      result += hanDigits[d] + units[place];
    });
    return result.replace(/^一十/, '十');
  }
  /* ===== 03. 中文留笺日期 ===== */
  function dateToLetter(raw) {
    const match = String(raw || '').match(/(\d{4})年(\d{1,2})月(\d{1,2})日\s*(\d{1,2}):(\d{2})/);
    if (!match) return raw || '';
    const month = hanNum(Number(match[2]));
    const day = hanNum(Number(match[3]));
    const hour = Number(match[4]);
    const minute = Number(match[5]);
    let period = '夜';
    if (hour < 5) period = '凌晨';
    else if (hour < 9) period = '清晨';
    else if (hour < 12) period = '上午';
    else if (hour === 12) period = '正午';
    else if (hour < 18) period = '午后';
    else if (hour < 20) period = '傍晚';
    const displayHour = hour === 0 ? '零' : hanNum(hour > 12 ? hour - 12 : hour);
    const displayMinute = minute === 0 ? '整' : hanNum(minute) + '分';
    return `${month}月${day}日 · ${period}${displayHour}时${displayMinute}`;
  }
  /* ===== 04. 落款 ===== */
  function signatureOf(name) {
    const clean = String(name || '')
      .replace(/[（(][^（）()]*[）)]/g, '')
      .trim();
    const parts = clean.split(/[·・•]/).map(x => x.trim()).filter(Boolean);
    if (parts.length > 1) return parts[parts.length - 1];
    const han = [...clean].filter(char => /\p{Script=Han}/u.test(char));
    if (han.length >= 2) return han.slice(-2).join('');
    const latin = clean.split(/\s+/).filter(Boolean);
    return latin.length > 1 ? latin[latin.length - 1] : clean;
  }
  function updateSignature(mes, block) {
    const stamp = block?.querySelector(':scope > .mist-letter-sign > .mist-letter-sign-name');
    if (!stamp) return;
    const name = block.querySelector('.ch_name .name_text')?.textContent?.trim()
      || mes.getAttribute('ch_name') || '';
    setText(stamp, formatSignature ? formatSignature(mes, name, signatureOf) : signatureOf(name));
  }
  /* ===== 05. 耗时与 Token ===== */
  function durationOf(raw) {
    const match = String(raw || '').trim().match(/(\d+(?:\.\d+)?)\s*(毫秒|ms|秒|seconds?|secs?|s)/i);
    if (!match) return '';
    return `成文 ${match[1]} ${/^(ms|毫秒)$/i.test(match[2]) ? '毫秒' : '秒'}`;
  }
  function tokensOf(raw) {
    const match = String(raw || '').trim().match(/^([\d,]+(?:\.\d+)?)\s*(?:t|tokens?)?$/i);
    return match ? `${match[1]} 词元` : '';
  }
  /* ===== 06. 用户原版艺术标题 ===== */
  const art = [
    ['一', 17.3913, 52.8205, 4.4565],
    ['盏', 22.1739, 50.5128, 6.8478],
    ['百', 28.1522, 45.6410, 8.3696],
    ['味', 30.9783, 63.8462, 7.0652],
    ['，', 38.1522, 67.4359, 3.3696],
    ['不', 36.5217, 51.5385, 7.9348],
    ['独', 43.9130, 51.7949, 5.5435],
    ['取', 48.8043, 62.5641, 4.7826],
    ['甘', 41.3043, 65.8974, 6.9565],
    ['。', 53.5870, 68.2051, 2.9348],
    ['Life is like tea,', 5.9783, 68.7179, 3.2609],
    ['Sweet', 10.9783, 76.9231, 3.1522, '#9C815D'],
    ['or', 19.2391, 76.9231, 3.1522],
    ['bitter', 23.0435, 76.9231, 3.1522, '#9C815D'],
    ['in one thought.', 31.4130, 82.8205, 3.1522]
  ];
  function makeOpening() {
    const opening = make('mist-letter-opening');
    opening.setAttribute('aria-label', '一盏百味，不独取甘。');
    const title = make('mist-letter-art-title');
    title.setAttribute('aria-hidden', 'true');
    art.forEach(([letter, x, y, size, color]) => {
      const span = make('', letter, 'span');
      span.style.left = `${x}%`;
      span.style.top = `${y}%`;
      span.style.fontSize = `${size}cqw`;
      span.style.transform = 'rotate(0deg)';
      span.style.color = color ? 'var(--mist-accent, #9C815D)' : 'var(--mist-ink, #38352F)';
      title.append(span);
    });
    opening.append(title);
    return opening;
  }
  /* ===== 07. 移动原生翻页按钮 ===== */
  function moveSwipeControls(mes, block) {
    const buttons = block.querySelector('.ch_name .mes_buttons');
    if (!buttons) return;
    let group = buttons.querySelector(':scope > .mist-letter-swipes');
    if (!group) {
      group = make('mist-letter-swipes');
      buttons.prepend(group);
    }
    const left = mes.querySelector(':scope > .swipe_left');
    const right = mes.querySelector(':scope > .swipeRightBlock');
    if (left) group.append(left);
    if (right) group.append(right);
  }
  /* ===== 08. 信首、落款 ===== */
  function updateLetter(mes) {
    if (!mes?.matches(selector)) return;
    const block = mes.querySelector(':scope > .mes_block');
    if (!block) return;
    let head = block.querySelector(':scope > .mist-letter-head');
    if (!head) {
      head = make('mist-letter-head');
      head.append(
        make('mist-letter-index'),
        make('mist-letter-head-details')
      );
      const details = head.querySelector('.mist-letter-head-details');
      details.append(
        make('mist-letter-date'),
        make('mist-letter-record')
      );
      block.prepend(head);
    }
    const index = head.querySelector('.mist-letter-index');
    const date = head.querySelector('.mist-letter-date');
    const record = head.querySelector('.mist-letter-record');
    const number = Number(mes.getAttribute('mesid'));
    if (Number.isInteger(number) && number >= 0) {
      setText(index, `第${hanNum(number + 1)}笺`);
    }
    const stamp = block.querySelector('.ch_name .timestamp')?.textContent?.trim()
      || mes.getAttribute('timestamp') || '';
    setText(date, dateToLetter(stamp));
    date.title = stamp;
    const avatar = mes.querySelector(':scope > .mesAvatarWrapper');
    const timer = durationOf(avatar?.querySelector('.mes_timer')?.textContent);
    const tokens = tokensOf(avatar?.querySelector('.tokenCounterDisplay')?.textContent);
    const hiddenFromAi = mes.getAttribute('is_system') === 'true';
    const pieces = [hiddenFromAi ? '对 AI 隐藏' : '', timer, tokens].filter(Boolean);
    const recordValue = pieces.join('|');
    if (record.dataset.value !== recordValue) {
      record.dataset.value = recordValue;
      record.replaceChildren(...pieces.map(value => make('', value, 'span')));
    }
    let sign = block.querySelector(':scope > .mist-letter-sign');
    if (!sign) {
      sign = make('mist-letter-sign');
      sign.append(make('mist-letter-sign-name', '', 'span'));
      block.append(sign);
    }
    updateSignature(mes, block);
    moveSwipeControls(mes, block);
    if (!mes.classList.contains('mist-letter')) mes.classList.add('mist-letter');
  }
  /* ===== 09. 同一本册子的连续排列 ===== */
  function sync() {
    if (!active) return;
    if (topologyDirty || refreshAll) {
      const messages = [...chat.children].filter(el => el.matches?.(selector));
      const currentOpening = chat.querySelector(':scope > .mist-letter-opening, :scope > .mes > .mist-letter-opening');
      const first = messages.find(mes => mes.getAttribute('mesid') === '0');
      if (first) {
        const opening = currentOpening || makeOpening();
        if (managedMode) {
          if (opening.parentElement !== first || first.firstElementChild !== opening) first.prepend(opening);
        } else if (opening.nextElementSibling !== first) chat.insertBefore(opening, first);
      } else currentOpening?.remove();
      const nextLast = messages[messages.length - 1] || null;
      if (lastMessage !== nextLast) {
        lastMessage?.classList.remove('mist-letter-last');
        lastMessage = nextLast;
      }
      if (nextLast && !nextLast.classList.contains('mist-letter-last')) nextLast.classList.add('mist-letter-last');
      for (const mes of messages) {
        if (mes !== nextLast && mes.classList.contains('mist-letter-last')) mes.classList.remove('mist-letter-last');
        if (refreshAll || !mes.classList.contains('mist-letter') || !mes.querySelector(':scope > .mes_block > .mist-letter-head')) dirtyMessages.add(mes);
      }
      topologyDirty = false; refreshAll = false;
    }
    for (const mes of dirtyMessages) {
      if (mes.parentElement !== chat) continue;
      if (mes.matches(selector)) updateLetter(mes);
      else if (mes.classList.contains('mist-letter')) cleanupMessage(mes);
    }
    dirtyMessages.clear();
  }
  function scheduleSync() {
    if (!active || scheduled) return;
    scheduled = true;
    queueMicrotask(() => { scheduled = false; if (active) sync(); });
  }
  function markMessage(node) {
    const mes = node?.closest?.('#chat > .mes');
    if (mes) dirtyMessages.add(mes);
  }
  /* ===== 10. 监听聊天与原生数据 ===== */
  const observer = managedMode ? null : new MutationObserver(records => {
    for (const record of records) {
      const el = record.target.nodeType === 1 ? record.target : record.target.parentElement;
      if (!el) continue;
      if (record.type === 'attributes') {
        if (el.parentElement !== chat || !el.classList.contains('mes')) continue;
        if (record.attributeName === 'class' && el.classList.contains('mist-letter')) continue;
        dirtyMessages.add(el);
        if (['mesid', 'is_system', 'type'].includes(record.attributeName)) topologyDirty = true;
        continue;
      }
      if (el.closest('.mist-letter-opening, .mist-letter-head, .mist-letter-sign, .mist-letter-swipes')) continue;
      if (el.closest('.mes_text, .mes_reasoning_details, .extraMesButtons')) continue;
      if (el === chat) {
        if ([...record.addedNodes, ...record.removedNodes].some(node => node.nodeType === 1 && node.classList.contains('mes'))) topologyDirty = true;
        continue;
      }
      markMessage(el);
    }
    if (topologyDirty || dirtyMessages.size) scheduleSync();
  });
  observer?.observe(chat, {
    childList: true, subtree: true, characterData: true, attributes: true,
    attributeFilter: ['class', 'mesid', 'is_system', 'is_user', 'type', 'timestamp', 'ch_name']
  });
  // Native render events normally provide a row index. A broad refresh is only
  // needed when the host supplies no row identity (e.g. loading old history).
  const refreshEvents = managedMode ? [] : [...new Set([
    eventTypes?.MORE_MESSAGES_LOADED, eventTypes?.USER_MESSAGE_RENDERED,
    eventTypes?.CHARACTER_MESSAGE_RENDERED, eventTypes?.MESSAGE_UPDATED
  ].filter(Boolean))];
  function onHostRender(id) {
    const value = typeof id === 'object' ? id?.messageId : id;
    if ((typeof value === 'number' || typeof value === 'string') && /^\d+$/.test(String(value))) {
      const mes = chat.querySelector(':scope > .mes[mesid="' + String(value) + '"]');
      if (mes) dirtyMessages.add(mes);
      topologyDirty = true;
    } else { refreshAll = true; topologyDirty = true; }
    scheduleSync();
  }
  for (const event of refreshEvents) eventSource?.on?.(event, onHostRender);
  // Older hosts may reuse a row without an event. Limit the fallback to the
  // chat's own scroll container, never settings-panel scrolling.
  let scrollFrame = 0;
  function onScroll(event) {
    const target = event.target;
    if (managedMode || scrollFrame || !active ||
        !(target === doc || target === chat || target?.contains?.(chat) || chat.contains(target))) return;
    scrollFrame = requestAnimationFrame(() => {
      scrollFrame = 0;
      if (chat.querySelector(`${selector}:not(.mist-letter)`)) { topologyDirty = true; scheduleSync(); }
    });
  }
  if (!managedMode) doc.addEventListener('scroll', onScroll, { passive: true, capture: true });
  /* ===== 11. 清理与恢复原生结构 ===== */
  function cleanupMessage(mes) {
    const group = mes.querySelector('.mist-letter-swipes');
    const block = mes.querySelector(':scope > .mes_block');
    if (group && block) {
      const left = group.querySelector('.swipe_left');
      const right = group.querySelector('.swipeRightBlock');
      if (left) mes.insertBefore(left, block);
      if (right) mes.append(right);
      group.remove();
    }
    mes.querySelectorAll('.mist-letter-opening, .mist-letter-head, .mist-letter-sign')
      .forEach(el => el.remove());
    mes.classList.remove('mist-letter', 'mist-letter-last');
  }
  const hooks = {
    mount(mes) { if (!active) return; updateLetter(mes); topologyDirty = true; scheduleSync(); },
    unmount(mes) { if (!active) return; if (mes?.classList?.contains('mist-letter')) cleanupMessage(mes); topologyDirty = true; scheduleSync(); }
  };
  if (managedMode) managedHooks = hooks;
  const cleanup = () => {
    active = false;
    if (managedHooks === hooks) managedHooks = null;
    observer?.disconnect();
    dirtyMessages.clear(); lastMessage = null;
    if (scrollFrame) cancelAnimationFrame(scrollFrame);
    doc.removeEventListener('scroll', onScroll, true);
    for (const event of refreshEvents) eventSource?.removeListener?.(event, onHostRender);
    chat.querySelectorAll('.mes.mist-letter').forEach(cleanupMessage);
    chat.querySelectorAll('.mist-letter-opening, .mist-letter-head, .mist-letter-sign')
      .forEach(el => el.remove());
  };
  // A settings edit only refreshes mounted stamps, never the text or swipe controls.
  cleanup.refreshSignatures = () => {
    if (active) chat.querySelectorAll('.mes.mist-letter').forEach(mes => updateSignature(mes, mes.querySelector(':scope > .mes_block')));
  };
  sync();
  return cleanup;
}
