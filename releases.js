export const VERSION = '0.9.2';
export const FEATURES = [
  '内含昼夜主题与顶栏快捷入口，顶栏可收回显示角色横幅',
  '正文支持字号、行距和左右边距调节，可选用滑块或数值输入，手机与电脑边距分别保存',
  '引号支持无装饰、圆角淡底色、可调距离与疏密的实线或虚线下划线、可调高度的荧光笔；可选首行缩进与正文两端对齐',
  '独立居中配色面板，聊天、引号、署名文字与背景、辅助信息及图标分别改色；色盘、HEX／RGB与透明度',
  '命名配色方案、角色多方案与独立昼夜绑定；一两种颜色自动生成当前模式配色',
  '可选联动60度设置面板、糖豆人与通知，眼睛可独立改色；配色编辑器保持默认配色',
  '角色与玩家落款分别支持原有简称、全称或自定义，可按角色单独保存',
  '日夜独立背景，支持纯色、纸纹（日间）、角色原图和本地图库',
  '本地图库支持缩略图横向选图、角色绑定、原图缩放、焦点、模糊与遮罩',
  '首页装修-汇总全部聊天的首页（按角色分类）',
  'QR 助手星月图标昼夜适配',
  'Git 更新提示、当前功能与更新日志',
  'Tauritavern 适配',
  '美化管理助手主题切换与返回60度入口',
  '红鸟三栏适配，灵动岛与原顶栏同排，界面跟随昼夜配色',
  'TLE 共存适配：独立顶栏、原生侧栏与信息站，电脑常驻或收起、手机浮层导航，保留茶包首页并适配昼夜配色'
];
export const CHANGELOG = [
  ['0.9.2', '原生通知适配昼夜茶色与界面联动配色，用左侧红、绿、黄、蓝圆点区分错误、成功、警告与信息，保留原通知的关闭、计时和点击功能。正文管理新增可收起的落款设置，角色与玩家分别选择简称、全称或自定义，支持全角色默认及角色单独设置；只改变落款显示，不改写聊天姓名。保留TLE关闭按钮居中修复。'],
  ['0.9.1', '重做 TLE 导航共存：保留方格入口，恢复原侧栏、信息站与 Engine Hub；手机采用可收起导航，电脑尊重常驻或汉堡模式。60度顶栏与TLE侧栏分开显示，面板打开后覆盖快捷条；修正返回聊天误开角色列表的关闭顺序。保留茶包菜单层级修复。'],
  ['0.9.0', '新增 TLE Core 0.3.351 共存适配：保留60度横向顶栏、糖豆人、角色横幅和快捷条，用同排入口打开TLE设置、整理侠、搜索等原有功能；保留TLE内部工作区布局，协调面板高度、关闭入口和昼夜颜色，返回聊天浮钮移到顶栏下方。使用60度时通过TLE自身接口暂停首页记录预览，退出时恢复原选择，不改写TLE首页存储设置；兼容先后加载和核心重启。修复展开存档的操作菜单被后续小包盖住：移除重复层级规则，抬高当前行及所在茶包，关闭菜单后恢复。'],
  ['0.8.2', '修复日间配色编辑器浅字、标题字体不一致和浅色自动方案署名纸印不清楚的问题；补齐设置面板按钮、滑轨、开关、上传入口及选择控件的色系联动。每个角色的日间和夜间分别选择方案，也可单独恢复60度默认；新方案与自动配色只应用当前模式，面板明确列出两边的方案，旧绑定保留原有昼夜外观。'],
  ['0.8.1', '修复配色弹窗滚动范围不完整的问题：整块面板使用一个原生滚动容器，标题与保存区保持吸附，鼠标停在标题、内容或底部时都能带动内容；明确可用高度，适配电脑、手机尺寸与横屏。'],
  ['0.8.0', '新增居中配色编辑器与角色昼夜方案，支持色盘、HEX／RGB、透明度、署名文字和纸印背景、引号四种装饰及下划线距离、虚线疏密、装饰透明度独立记忆、方案复制重命名及恢复默认；用一两种颜色自动生成适配昼夜的整套配色。可选联动60度设置面板和糖豆人皮肤及眼睛，编辑器保持原配色，保存后应用。正文管理新增独立左右边距与联动、滑块及数值输入，手机和电脑分别保存；保留现有字号、行距、图库与主题切换逻辑。'],
  ['0.7.3', '修复红鸟模式下切换顶栏功能时旧页面被保留、多个窗口叠在下方及外部点击无法收起的问题；原生面板与工具箱按实际开关协调，保留面板内部编辑、下拉选择和真实固定设置，退出主题时移除协调。'],
  ['0.7.2', '修复手机红鸟模式下原生面板遮住关闭键与顶栏、灵动岛菜单展开后被盖住的问题；顶栏与面板共用位置基准，保留同排设计；兼容TauriTavern 2.2.0安全区与2.4.0原生上下栏昼夜同步，退出主题时恢复宿主背景。'],
  ['0.7.1', '修复主题列表刷新、设置延迟加载、管理助手初始化和角色切换时误退出整套60度的问题；管理助手使用真实原生主题名，通过独立入口返回60度；后台同步不再视为用户切换；信笺与正文改为局部更新，移除常驻轮询和失效边距测量，清理旧节点与回调引用，优化完整首页索引与置顶解析，保留手动切换及恢复入口。'],
  ['0.7.0', '兼容 icedream 与温水版美化管理助手的主题切换，增加返回60度入口；适配红鸟三栏，保留原顶栏与茶包首页，将红鸟原导航收进同排灵动岛，面板跟随昼夜配色；修正手机工具箱标题遮挡并完善退出与禁用清理。'],
  ['0.6.6', '正文开关明确为「正文两端对齐」，补上文字排版：整行左右齐边，段落末行自然靠左；默认关闭，沿用原开关选择。'],
  ['0.6.5', '新增左右等边距开关；推理区改为小字号的出餐计时文字，淡茶色下划线昼夜适配；联动支持的浏览器窗口主题色，并兼容柏宝箱美化懒加载与主题切换。'],
  ['0.6.4', '修复首页展开或收起聊天存档时跳回顶部；仅更新当前角色的记录区域，保留原卡片与按钮。'],
  ['0.6.3', '保留发送按钮正常字号，避免旁边插件复制到 0 字号；修复 QR 多种字体、SVG 及自上传图标，保留自定义大小、图片原色与角色头像样式。'],
  ['0.6.2', '新增按图片记忆背景调节值，切换图库图片或角色原图时自动恢复；更新日志支持展开与收起；手机端顶栏面板增加固定关闭入口。'],
  ['0.6.1', '全角色背景调节同步到已有角色配置；固定设置标题与关闭按钮，公告图标去底色；兼容 TauriTavern 更新检查；首页读取全部聊天记录，不再受最近 15 份限制。'],
  ['0.6.0', '新增正文数值模式、日间图片、本地图库与角色背景绑定；适配 QR 星月图标；新增更新提示与功能日志入口。'],
  ['0.5.3', '手机默认字号独立为 13.5px；修复长面板底部滚动与安全留白。'],
  ['0.5.2', '改进滑块、纸纹、相邻引用底色与完整原图缩放。'],
  ['0.5.1', '增加引号底色下方留白，保持逐行 4px 圆角。'],
  ['0.5.0', '加入行距、引用底色、可选首行缩进、图片比例和日间纸纹。'],
  ['0.4.4', '修复夜间嵌入式状态栏透明区域变白。'],
  ['0.4.3', '修复手机背景竖条与首页背景透出。'],
  ['0.4.2', '隐藏给 AI 的普通历史消息也显示信笺样式。'],
  ['0.4.1', '接入历史消息重新挂载的信笺处理。'],
  ['0.4.0', '更名为 60度，加入原生 UI 主题切换联动。']
];
const REPO = 'https://raw.githubusercontent.com/Sleepbasket/60du-sillytavern/main/manifest.json';
let cached = null;
export function compareVersions(a, b) {
  const parts = value => String(value).replace(/^v/, '').split('.').map(v => parseInt(v, 10) || 0);
  const x = parts(a), y = parts(b);
  for (let i = 0; i < Math.max(x.length, y.length); i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0) ? 1 : -1;
  return 0;
}
export function initRelease(panel, { context, extensionUrl, openManager }) {
  const doc = panel.ownerDocument;
  const info = panel.querySelector('.mist-about');
  const tag = panel.querySelector('.mist-update-tag');
  const status = panel.querySelector('.mist-update-status');
  let alive = true, busy = false, controller;
  const features = doc.createElement('ul');
  for (const text of FEATURES) { const li = doc.createElement('li'); li.textContent = text; features.append(li); }
  info.querySelector('.mist-features').append(features);
  for (const [version, text] of CHANGELOG) {
    const p = doc.createElement('p'), b = doc.createElement('strong');
    b.textContent = version + ' · '; p.append(b, doc.createTextNode(text));
    info.querySelector('.mist-changelog').append(p);
  }
  function show(result) {
    if (!alive) return;
    tag.hidden = !result.update;
    tag.textContent = '有更新';
    status.textContent = result.message;
  }
  async function check(force = false) {
    if (!alive || busy) return;
    if (!force && cached && Date.now() - cached.time < 30 * 60 * 1000) { show(cached); return; }
    busy = true; status.textContent = '正在检查更新…';
    controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    try {
      let result;
      const headers = context()?.getRequestHeaders?.();
      // TauriTavern 2.2.0 reports missing extension folders with a native toast,
      // before a failed HTTP response reaches this code. Avoid probing that route.
      const host = doc.defaultView || globalThis;
      const tauri = host.__TAURI_RUNNING__ || host.__TAURITAVERN__ || host.__TAURITAVERN_HOST__ ||
        host.__TAURI_INTERNALS__ || host.__TAURI__ || host.location?.protocol === 'tauri:' ||
        /(?:^|\.)tauri\.localhost$/.test(host.location?.hostname || '');
      if (headers && !tauri) {
        const folder = decodeURIComponent(new URL('./', extensionUrl).pathname.split('/').filter(Boolean).pop());
        for (const global of [false, true]) {
          try {
            const response = await fetch('/api/extensions/version', { method: 'POST', headers,
              body: JSON.stringify({ extensionName: folder, global }), signal: controller.signal });
            if (!response.ok) continue;
            const data = await response.json();
            if (typeof data.isUpToDate === 'boolean' && data.remoteUrl) {
              result = { update: !data.isUpToDate, message: data.isUpToDate ? '当前 Git 分支已是最新。' : '检测到更新，请到「扩展程序 → 管理扩展」更新 60度。' };
              break;
            }
          } catch (error) { if (controller.signal.aborted) throw error; }
        }
      }
      if (!result) {
        const response = await fetch(REPO, { cache: 'no-store', credentials: 'omit', signal: controller.signal });
        if (!response.ok) throw new Error('检查失败');
        const remote = await response.json();
        if (!/^\d+\.\d+\.\d+/.test(remote.version || '')) throw new Error('版本信息无效');
        const comparison = compareVersions(remote.version, VERSION);
        result = { update: comparison > 0, message: comparison > 0
          ? '发现 ' + remote.version + '，请到扩展程序更新。'
          : comparison < 0 ? '本地版本比公开版本更新。' : '当前版本已是最新。' };
      }
      if (alive) { cached = { ...result, time: Date.now() }; show(cached); }
    } catch (error) {
      if (alive) status.textContent = '暂时无法检查更新，可稍后重试。';
    } finally { clearTimeout(timer); busy = false; }
  }
  const click = event => {
    if (event.target.closest('.mist-about-toggle')) {
      info.hidden = !info.hidden;
      panel.querySelector('.mist-about-toggle').setAttribute('aria-expanded', String(!info.hidden));
      panel.dispatchEvent(new Event('mist:resize'));
    } else if (event.target.closest('.mist-check-updates')) check(true);
    else if (event.target.closest('.mist-update-tag')) openManager();
  };
  panel.addEventListener('click', click);
  return { onOpen: () => check(), cleanup() { alive = false; controller?.abort(); panel.removeEventListener('click', click); } };
}
