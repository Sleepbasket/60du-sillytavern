export function initTopbar(getCharacter, onCharacter) {
  let $bar = $('#top-settings-holder');
  if (!$bar.length) return () => {};
  const nativeBar = $bar[0];
  let bar = nativeBar;
  const $body = $('body');
  if (bar.__mistInstance) bar.__mistInstance.active = false;
  const state = { active: true, busy: false, requestId: 0 };
  bar.__mistInstance = state;
  $('#mist-pacman, #mist-reveal').remove();
  $bar.find('.mist-line-icon').remove();
  $bar.find('.mist-native-drawer-heading').remove();
  $bar.removeClass('mist-collapsed mist-eating mist-opening');
  $body.removeClass('mist-collapsed mist-character-open');
  const paths = {
    'ai-config-button': '<path d="M4 7h16M4 12h16M4 17h16"/><circle cx="9" cy="7" r="2"/><circle cx="16" cy="12" r="2"/><circle cx="11" cy="17" r="2"/>',
    'sys-settings-button': '<path d="M9 8V3M15 8V3M7 8h10v4a5 5 0 0 1-10 0V8ZM12 17v4"/>',
    'advanced-formatting-button': '<path d="M4 7V4h16v3M12 4v16M8 20h8"/>',
    'WI-SP-button': '<path d="M12 7v14M3 5c3-1 7-1 9 2 2-3 6-3 9-2v14c-3-1-7-1-9 2-2-3-6-3-9-2V5Z"/>',
    'user-settings-button': '<circle cx="12" cy="12" r="3"/><path d="M10 2h4l1 3 3 1 3-1 2 4-2 2v3l2 2-2 4-3-1-3 1-1 3h-4l-1-3-3-1-3 1-2-4 2-2v-3L1 9l2-4 3 1 3-1 1-3Z"/>',
    'backgrounds-button': '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m3 17 5-5 4 4 3-3 6 6"/>',
    'extensions-settings-button': '<path d="M20 12v7a2 2 0 0 1-2 2h-5v-3a2 2 0 0 0-4 0v3H6a2 2 0 0 1-2-2v-5h3a2 2 0 0 0 0-4H4V6a2 2 0 0 1 2-2h5v3a2 2 0 0 0 4 0V4h3a2 2 0 0 1 2 2v4h-3a2 2 0 0 0 0 4h3Z"/>',
    'persona-management-button': '<circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/>',
    'rightNavHolder': '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M5 17c0-3 8-3 8 0M15 8h4M15 12h4M15 16h4"/>'
  };
  Object.entries(paths).forEach(([id, path]) => {
    const icon = $bar.find(`#${id} > .drawer-toggle .drawer-icon`)[0];
    if (!icon) return;
    const svg = `<svg class="mist-line-icon" viewBox="0 0 24 24" aria-hidden="true">${path}</svg>`;
    icon.insertAdjacentHTML('beforeend', svg);
  });
  const $pac = $('<button>', {
    id: 'mist-pacman',
    type: 'button',
    title: '收起工具栏',
    'aria-label': '收起工具栏'
  });
  const $reveal = $('<button>', {
    id: 'mist-reveal',
    type: 'button',
    title: '展开工具栏',
    'aria-label': '展开工具栏'
  });
  const $photo = $('<img>', {
    class: 'mist-photo',
    alt: ''
  });
  const $title = $('<span>', {
    class: 'mist-title',
    text: '工具们。'
  });
  $reveal.append($photo, $title);
  $bar.append($pac, $reveal);
  $body.addClass('mist-ui-ready');
  const drawers = [...bar.querySelectorAll(':scope > .drawer')];
  const proxies = [];
  const closeBars = [];
  const drawerNames = { 'ai-config-button': '预设', 'sys-settings-button': 'API', 'WI-SP-button': '世界书',
    'advanced-formatting-button': '格式', 'user-settings-button': '用户设置', 'backgrounds-button': '背景设置',
    'extensions-settings-button': '扩展', 'persona-management-button': '用户设定管理', 'rightNavHolder': '角色管理' };
  drawers.forEach((drawer, index) => {
    drawer.style.setProperty('--mist-delay', `${(drawers.length - index - 1) * 45}ms`);
    drawer.style.setProperty('--mist-open-delay', `${index * 18}ms`);
    const content = drawer.querySelector(':scope > .drawer-content');
    const toggle = drawer.querySelector(':scope > .drawer-toggle');
    if (!content || !toggle) return;
    const heading = document.createElement('div');
    heading.className = 'mist-native-drawer-heading';
    const label = document.createElement('span');
    label.textContent = drawerNames[drawer.id] || '面板';
    const close = document.createElement('button');
    close.type = 'button'; close.className = 'mist-native-drawer-close'; close.textContent = '×';
    close.setAttribute('aria-label', '关闭' + label.textContent); close.title = '关闭' + label.textContent;
    close.addEventListener('click', event => {
      event.preventDefault(); event.stopPropagation();
      // Use the host toggle so pinned state, icons and drawer state stay in sync.
      if (state.active && content.classList.contains('openDrawer')) toggle.click();
    });
    heading.append(label, close); content.prepend(heading); closeBars.push(heading);
  });
  async function updateCharacter() {
    if (!state.active) return;
    const request = ++state.requestId;
    const character = getCharacter();
    const name = character?.name || null;
    onCharacter?.(character);
    const hasCharacter = Boolean(name);
    $reveal.toggleClass('mist-character', hasCharacter);
    $body.toggleClass('mist-character-open', hasCharacter);
    $title.text(name || '工具们。');
    $photo.removeAttr('src');
    if (!hasCharacter) return;
    try {
      const avatar = character?.avatarUrl;
      if (!state.active || request !== state.requestId) return;
      if (avatar) $photo.attr('src', avatar);
    } catch (error) {
      console.warn('[慢焙手帖] 角色图片读取失败:', error);
    }
  }
  $photo.on('error.mist', () => $photo.removeAttr('src'));
  $pac.on('click.mist', () => {
    if (!state.active || state.busy) return;
    state.busy = true;
    updateCharacter();
    const first = (proxies[0] || drawers[0])?.getBoundingClientRect();
    const pac = $pac[0].getBoundingClientRect();
    const distance = first ? Math.max(0, pac.left - first.left) : 0;
    $pac.css('--mist-travel', `${distance}px`);
    $bar.addClass('mist-eating');
    const finish = () => {
      if (!state.active) return;
      $bar.removeClass('mist-eating').addClass('mist-collapsed');
      $body.addClass('mist-collapsed');
      state.busy = false;
    };
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      finish();
    } else {
      setTimeout(finish, 580);
    }
  });
  $reveal.on('click.mist', () => {
    if (!state.active || state.busy) return;
    $bar.removeClass('mist-collapsed').addClass('mist-opening');
    $body.removeClass('mist-collapsed');
    setTimeout(() => {
      if (state.active) $bar.removeClass('mist-opening');
    }, 420);
  });
  const { eventSource, event_types, eventTypes } = SillyTavern.getContext();
  const chatChanged = (event_types || eventTypes)?.CHAT_CHANGED;
  if (eventSource && chatChanged) eventSource.on(chatChanged, updateCharacter);
  const cleanup = () => {
    cleanup.setHost(null);
    state.active = false;
    $pac.off('.mist');
    $reveal.off('.mist');
    $photo.off('.mist');
    $('#mist-pacman, #mist-reveal').remove();
    $bar.find('.mist-line-icon').remove();
    closeBars.forEach(heading => heading.remove());
    $bar.removeClass('mist-collapsed mist-eating mist-opening');
    $body.removeClass('mist-ui-ready mist-collapsed mist-character-open');
    drawers.forEach(drawer => { drawer.style.removeProperty('--mist-delay'); drawer.style.removeProperty('--mist-open-delay'); });
    if (eventSource && chatChanged) eventSource.removeListener?.(chatChanged, updateCharacter);
    if (bar.__mistInstance === state) delete bar.__mistInstance;
  };
  // TLE owns the native navigation rail. Move only our controls, and show
  // lightweight launch buttons in our own header; native drawers stay put.
  cleanup.getHost = () => bar;
  cleanup.collapse = () => {
    if (!state.active) return;
    state.busy = false;
    $bar.removeClass('mist-eating mist-opening').addClass('mist-collapsed');
    $body.addClass('mist-collapsed');
    updateCharacter();
  };
  cleanup.expand = () => {
    if (!state.active) return;
    state.busy = false;
    $bar.removeClass('mist-collapsed mist-eating mist-opening');
    $body.removeClass('mist-collapsed');
  };
  cleanup.setHost = target => {
    const next = target || nativeBar;
    if (bar === next) return;
    const collapsed = bar.classList.contains('mist-collapsed');
    const controls = [...bar.children].filter(node => ['mist-pacman', 'mist-reveal', 'mist-shortcuts', 'mist-tle-tools'].includes(node.id));
    proxies.splice(0).forEach(node => node.remove());
    bar.classList.remove('mist-collapsed', 'mist-eating', 'mist-opening');
    bar = next; $bar = $(bar); state.busy = false;
    if (next !== nativeBar) {
      for (const drawer of drawers) {
        const nativeToggle = drawer.querySelector(':scope > .drawer-toggle');
        const icon = nativeToggle?.querySelector('.mist-line-icon');
        if (!nativeToggle || !icon) continue;
        const item = document.createElement('div'); item.className = 'drawer mist-tle-launcher';
        item.style.setProperty('--mist-delay', drawer.style.getPropertyValue('--mist-delay'));
        item.style.setProperty('--mist-open-delay', drawer.style.getPropertyValue('--mist-open-delay'));
        const button = document.createElement('button'); button.type = 'button'; button.className = 'drawer-toggle';
        button.setAttribute('aria-label', drawerNames[drawer.id] || '面板');
        const image = document.createElement('span'); image.className = 'drawer-icon'; image.append(icon.cloneNode(true));
        button.append(image); item.append(button); next.append(item); proxies.push(item);
        button.addEventListener('click', event => {
          event.preventDefault(); event.stopPropagation();
          if (state.active && nativeToggle.isConnected) nativeToggle.click();
        });
      }
    }
    controls.forEach(node => next.append(node));
    next.classList.toggle('mist-collapsed', collapsed);
  };
  updateCharacter();
  return cleanup;
}
