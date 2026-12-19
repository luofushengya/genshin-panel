/* 匣中 · 终端外壳控制器
   外壳结构（顶栏 / 游戏页签 / UID 名片 / 左右两栏 / 指令框 / 功能索引）全部沿用参考源码的类名，
   这里只负责把 app.js 已经算好的数据灌进去：查询、功能索引、名片、结果卡片、提示。
   app.js 负责取数 + 评分（miao-plugin 同源算法），js/panel.js 负责结果卡片 HTML。 */
(function () {
  const A = () => window.__APP__
  const $ = (s, r = document) => r.querySelector(s)
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s))
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
  const LS_UID = 'xz_uid_'
  const GAME_LABEL = {
    gs: { body: 'genshin', en: 'GENSHIN IMPACT', sub: '提瓦特名片', srv: '天空岛 · 国服', lv: 'AR' },
    sr: { body: 'sr', en: 'HONKAI: STAR RAIL', sub: '星穹名片', srv: '星穹铁道 · 国服', lv: 'TL' }
  }

  let game = 'gs'          // gs | sr
  let uid = ''
  let busy = false

  /* ---------------- 提示 ---------------- */
  let toastTimer = null
  window.__uiToast = (msg, isErr) => {
    const el = $('#toast')
    if (!el) return
    el.textContent = msg
    el.className = 'toast show' + (isErr ? ' err' : '')
    clearTimeout(toastTimer)
    toastTimer = setTimeout(() => { el.className = 'toast' + (isErr ? ' err' : '') }, 2800)
  }
  window.__uiStatus = (kind, text) => {
    const en = $('#en')
    if (!en) return
    const base = game === 'sr' ? 'XIAZHONG / STAR RAIL' : 'XIAZHONG / ARTIFACT SCORING'
    en.textContent = kind === 'busy' ? 'LINKING… / ' + (text || '') : base
  }
  const toast = (m, e) => window.__uiToast(m, e)

  const BUILD = '20261219o'
  function mountBadge () {
    if ($('#buildTag')) return
    const d = document.createElement('div')
    d.id = 'buildTag'
    d.textContent = 'BUILD ' + BUILD
    d.style.cssText = 'position:fixed;left:10px;bottom:8px;z-index:9;font:10px/1 ui-monospace,monospace;letter-spacing:.5px;color:#8b8378;opacity:.75;pointer-events:none'
    document.body.appendChild(d)
  }
  // 任何未捕获的异常都摆到明面上，别再静默空白
  window.addEventListener('error', (ev) => {
    try {
      const d = document.createElement('div')
      d.style.cssText = 'position:fixed;left:8px;right:8px;bottom:26px;z-index:99;background:#3a1e20;color:#ffd9d4;padding:8px 10px;border-radius:6px;font:11px/1.5 ui-monospace,monospace;white-space:pre-wrap'
      d.textContent = 'JS ERROR: ' + (ev.message || '未知错误') + ' @' + (ev.filename || '').split('/').pop() + ':' + (ev.lineno || 0)
      document.body.appendChild(d)
      setTimeout(() => d.remove(), 20000)
    } catch (e) {}
  })

  /* ---------------- 结果区骨架 ---------------- */
  function ensureCardHost () {
    const box = $('#result')
    if (!box) return null
    let card = $('#result > #panel-card')
    if (!card) {
      card = document.createElement('div')
      card.id = 'panel-card'
      box.appendChild(card)
    }
    // app.js 里旧逻辑会把 #panel-card 的 display 设成 none，这里每次都复位
    if (card.style.display === 'none') card.style.display = ''
    return card
  }

  function skeleton () {
    ensureCardHost()
    $('#panel-card').innerHTML = `<div class="card"><div class="ch"><div class="mark"><span>✧</span></div>
      <div><div class="t">读取中</div><div class="en">RETRIEVING DATA</div></div></div>
      <div class="cb"><div class="p-skel"><i style="width:88%"></i><i style="width:64%"></i><i style="width:76%"></i><i style="width:52%"></i></div></div></div>`
  }

  function emptyCard (title, en, lines) {
    ensureCardHost()
    $('#panel-card').innerHTML = `<div class="card"><div class="ch"><div class="mark"><span>✧</span></div>
      <div><div class="t">${esc(title)}</div><div class="en">${esc(en)}</div></div></div>
      <div class="cb"><div class="p-empty">${lines.map((l) => `<div>${l}</div>`).join('')}</div></div></div>`
  }

  /* ---------------- 名片 ---------------- */
  function setBg (name, isSr) {
    const a = $('#bgA')
    if (!a || !name) return
    const src = encodeURI(`assets/meta-${isSr ? 'sr' : 'gs'}/character/${name}/imgs/splash.webp`)
    if (typeof window.__bgSet === 'function') { window.__bgSet(src); return }
    const img = new Image()
    img.onload = () => { a.src = src; a.classList.add('show') }
    img.onerror = () => { a.classList.remove('show') }
    img.src = src
  }

  const CARD = {
    gs: { label: 'UID CARD / 提瓦特名片', srv: '天空岛 · 国服', uid: '100862366', name: '一心净土', lv: 'WL 8',
      en: 'ETERNITY / INAZUMA', sign: '「永恒，最接近天理。」', plate: '匣中', plateSub: 'STANDBY',
      stats: [['428', '活跃天数'], ['612', '成就'], ['36/36', '深渊'], ['24', '五星角色']] },
    sr: { label: 'UID CARD / 星穹名片', srv: '星槎海中枢 · 国服', uid: '800233114', name: '开拓者', lv: 'TL 70',
      en: 'TRAILBLAZE / ASTRAL EXPRESS', sign: '「愿此行，终抵群星。」', plate: '匣中', plateSub: 'STANDBY',
      stats: [['356', '活跃天数'], ['704', '成就'], ['36/36', '混沌'], ['21', '五星角色']] }
  }
  const REGION_CN = { CN: '国服', cn_gf01: '天空岛 · 国服', cn_qd01: '世界树 · 国服', os_usa: '美服',
    os_euro: '欧服', os_asia: '亚服', os_cht: '台港澳服', OS: '国际服' }
  // 有查询结果就灌真实玩家信息，没有才用示例卡
  function renderNamecard (p) {
    const c = CARD[game] || CARD.gs
    if (!$('#namecard')) return
    const g = (p && p.game) || game
    const sr = g === 'sr'
    const has = !!(p && (p.uid || p.nickname))
    const lv = has ? ((sr ? 'TL ' : 'AR ') + (p.level || '?') + (p.worldLevel ? ' · WL ' + p.worldLevel : '')) : c.lv
    const stats = has
      ? (sr
        ? [[String(p.achv || 0), '成就'], [p.tower || '—', '混沌'], [String(p.chars || 0), '角色'], [String(p.worldLevel || '—'), '均衡等级']]
        : [[String(p.achv || 0), '成就'], [p.tower || '—', '深渊'], [String(p.chars || 0), '角色'], [String(p.worldLevel || '—'), '世界等级']])
      : c.stats
    $('#ncLabel').textContent = sr ? 'UID CARD / 星穹名片' : 'UID CARD / 提瓦特名片'
    $('#ncSrv').textContent = has ? (sr ? '星穹铁道 · 国服' : (REGION_CN[p.region] || '国服')) : c.srv
    $('#ncUid').textContent = has ? (p.uid || '000000000') : c.uid
    $('#ncName').textContent = has ? (p.nickname || '旅行者') : c.name
    $('#ncLv').textContent = lv
    $('#ncCardEn').textContent = has ? ((p.region || '').toUpperCase() + ' / ' + (sr ? 'ASTRAL EXPRESS' : 'TEYVAT')) : c.en
    $('#ncSign').textContent = has ? (p.sign || (sr ? '「愿此行，终抵群星。」' : '「旅途愉快。」')) : c.sign
    $('#ncStats').innerHTML = stats.map((x) => '<div><b>' + esc(x[0]) + '</b><span>' + esc(x[1]) + '</span></div>').join('')
    $('#ncEl').style.display = 'none'
    $('#ncPlateName').textContent = c.plate
    $('#ncPlateSub').textContent = has ? 'ONLINE' : c.plateSub
  }

  /* ---------------- 功能索引（左栏） ---------------- */
  const INDEX = {
    gs: [['角色面板', '#面板', 'panel'], ['实时体力', '#体力', 'energy'], ['深境螺旋', '#深渊', 'abyss'], ['排行榜', '#排行榜', 'rank'],
      ['我的角色', '#角色', 'chars'], ['抽卡统计', '#抽卡统计', 'gacha'], ['每日签到', '#签到', 'sign'], ['兑换码', '#兑换码', 'code']],
    sr: [['角色面板', '*面板', 'panel'], ['开拓力', '*体力', 'energy'], ['忘却之庭', '*忘却', 'abyss'], ['排行榜', '*排行榜', 'rank'],
      ['我的角色', '*角色', 'chars'], ['跃迁统计', '*抽卡统计', 'gacha'], ['每日签到', '*签到', 'sign'], ['兑换码', '*兑换码', 'code']]
  }
  let view = 'panel'
  function idxKey (k) { return k === 'chars' ? 'codex' : k }
  function renderIndex () {
    const box = $('#menu')
    if (!box) return
    const list = INDEX[game] || INDEX.gs
    const note = $('#gridNote')
    if (note) note.textContent = 'PREFIX ' + (game === 'sr' ? '*' : '#')
    box.innerHTML = list.map((m, i) => {
      const same = idxKey(m[2]) === view || (m[2] === 'panel' && ['profile', 'score', 'dmg'].indexOf(view) >= 0)
      const on = same ? ' on' : ''
      return `<div class="mi${on}" data-v="${m[2]}" tabindex="0" role="button">
      <span class="n">${String(i + 1).padStart(2, '0')}</span>
      <span class="nm">${esc(m[0])}</span>
      <span class="cd">${esc(m[1])}</span>
      <span class="ar">◆</span>
    </div>`
    }).join('')
    $$('.mi', box).forEach((row) => {
      const go = () => openView(idxKey(row.dataset.v))
      row.addEventListener('click', go)
      row.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); go() } })
    })
  }

  function openView (v) {
    const st = A() ? A().state : null
    const hasData = !!(st && st.selected)
    if (v === 'help') { view = 'help'; renderIndex(); return helpCard() }
    if (v === 'codex') { view = 'codex'; renderIndex(); return codexCard() }
    if (v === 'gacha') { view = 'gacha'; renderIndex(); return gachaCard() }
    if (v === 'profile' || v === 'score' || v === 'dmg') { cardMode = v; view = 'panel'; return renderCard() }
    if (v !== 'panel') {
      renderIndex()
      return toast('这个板块还没接进来', true)
    }
    if (!hasData && st && st.entries && st.entries.length) { A().selectEntry(st.entries[0].char.name); return }
    renderCard()
  }

  /* ---------------- 角色列阵（图鉴） ---------------- */
  function codexCard () {
    ensureCardHost()
    const st = A() ? A().state : null
    const list = (st && st.entries) || []
    if (!list.length) return emptyCard('角色列阵', 'ROSTER', ['先查一个 UID。'])
    const cur = (st && st.selected) || ''
    const isSr = game === 'sr'
    const rows = list.slice().sort((a, b) => (b.total || 0) - (a.total || 0)).map((e) => {
      const face = encodeURI(`assets/meta-${isSr ? 'sr' : 'gs'}/character/${e.char.name}/imgs/face.webp`)
      return `<div class="cdx${e.char.name === cur ? ' on' : ''}" data-name="${esc(e.char.name)}" tabindex="0" role="button">
        <img src="${face}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.style.opacity='0'">
        <b>${esc(e.char.name)}</b><span class="cd g-${esc(e.grade || 'D')}">${esc(e.total)}</span></div>`
    }).join('')
    $('#panel-card').innerHTML = `<div class="card"><div class="ch"><div class="mark"><span>✦</span></div>
      <div><div class="t">角色列阵</div><div class="en">ROSTER · ${list.length}</div></div></div>
      <div class="cb"><div class="cdx-grid">${rows}</div>
      <p class="p-note" style="padding:10px 0 0">点任意角色回到面板。也可以直接在指令框里输入角色名。</p></div></div>`
    $$('.cdx').forEach((el) => {
      const go = () => { if (A()) { A().selectEntry(el.dataset.name) } view = 'panel'; renderIndex() }
      el.addEventListener('click', go)
      el.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); go() } })
    })
  }

  /* ---------------- 快捷 chips ---------------- */
  function renderChips () {
    const box = $('#chips')
    if (!box) return
    const items = [
      { k: 'codex', t: '角色列阵' },
      { k: 'help', t: '使用说明' },
      { k: 'reload', t: '重新查询' }
    ]
    box.innerHTML = items.map((it) => `<span data-k="${it.k}">${it.t}</span>`).join('')
    $$('[data-k]', box).forEach((b) => b.addEventListener('click', () => {
      const k = b.dataset.k
      if (k === 'codex') openView('codex')
      else if (k === 'help') openView('help')
      else if (k === 'reload') { if (uid) query(uid); else toast('先输入 UID', true) }
    }))
  }

  /* ---------------- 说明卡 ---------------- */
  function helpCard () {
    ensureCardHost()
    $('#panel-card').innerHTML = `<div class="card"><div class="ch"><div class="mark"><span>✦</span></div>
      <div><div class="t">使用说明</div><div class="en">HOW IT WORKS</div></div></div>
      <div class="cb">
        <div class="sub">QUERY / 查询</div>
        <div class="kv">
          <div class="r"><span class="k">1</span><span class="v">输入 9 位 UID</span></div>
          <div class="r"><span class="k">2</span><span class="v">自动读取公开角色</span></div>
          <div class="r"><span class="k">3</span><span class="v">左栏点角色切换</span></div>
          <div class="r"><span class="k">4</span><span class="v">顶部切游戏</span></div>
        </div>
        <div class="sub">SOURCE / 数据</div>
        <p class="p-note" style="padding:0">原神走 <b>Enka.Network</b>，星铁走 <b>mihomo</b> 解析接口，都由本站接口直接转发，填 UID 就能查。角色详情需在游戏内开启「显示角色详情」。</p>
        <div class="sub">SCORE / 评分</div>
        <p class="p-note" style="padding:0">算法取自 miao-plugin：权重 100 的词条理论最高 46.6 分，沙杯冠附加 25% 主词条分，按位置理论上限归一化到 66 分，主词条非最优按权重差扣减最多 50%。</p>
      </div></div>`
  }

  function diagCard () {
    const st = A() ? A().state : null
    const host = ensureCardHost()
    if (!host) return
    const host2 = document.querySelectorAll('#panel-card')
    const h0 = host2[0] || null
    const rect = h0 ? h0.getBoundingClientRect() : null
    const cs = h0 ? getComputedStyle(h0) : null
    const frames = document.querySelectorAll('#p-frame iframe')
    const frect = frames[0] ? frames[0].getBoundingClientRect() : null
    const info = {
      build: BUILD,
      dom: {
        cards: host2.length,
        cardLen: h0 ? h0.innerHTML.length : -1,
        cardRect: rect ? [Math.round(rect.width), Math.round(rect.height), Math.round(rect.top)] : null,
        cardDisplay: cs ? cs.display : '',
        cardOpacity: cs ? cs.opacity : '',
        cardColor: cs ? cs.color : '',
        faces: document.querySelectorAll('.csw').length,
        iframes: frames.length,
        frameRect: frect ? [Math.round(frect.width), Math.round(frect.height)] : null,
        resultDisplay: (() => { const r = document.querySelector('#result'); return r ? getComputedStyle(r).display : '' })()
      },
      game: game,
      view: view,
      cardMode: cardMode,
      uid: (st && st.uid) || '',
      entries: st ? (st.entries || []).length : -1,
      selected: (st && st.selected) || '',
      hasPlayer: !!(st && st.player),
      diag: st ? st.diag : null
    }
    let box = $('#diagBox')
    if (!box) {
      box = document.createElement('div')
      box.id = 'diagBox'
      box.style.cssText = 'margin-top:12px;padding:10px 12px;border:1px solid #d8cfc2;border-radius:8px;background:#faf7f1;'
      host.parentNode.appendChild(box)
    }
    const txt = JSON.stringify(info, null, 1)
    box.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">'
      + '<span style="font:11px/1.4 ui-monospace,monospace;color:#8b8378">DIAGNOSTICS / 自检</span>'
      + '<button id="diagCopy" style="font:11px/1 ui-monospace,monospace;padding:4px 8px;border:1px solid #d8cfc2;border-radius:5px;background:#fff;color:#6b6157">复制</button></div>'
      + '<pre style="white-space:pre-wrap;word-break:break-all;font:11px/1.55 ui-monospace,monospace;color:#4b433a;margin:0">'
      + esc(txt) + '</pre>'
    const cp = $('#diagCopy')
    if (cp) cp.onclick = () => {
      const done = () => toast('自检信息已复制')
      try { navigator.clipboard.writeText(txt).then(done, () => toast('复制失败，请手动选中', true)) }
      catch (e) { toast('复制失败，请手动选中', true) }
    }
  }
  window.__diag = diagCard

  /* ---------------- 查询 ---------------- */
  async function query (u) {
    const api = A()
    if (!api) { toast('引擎还没就绪，稍等一下', true); return }
    const v = String(u || '').trim()
    if (!/^\d{9}$/.test(v)) { toast('UID 要是 9 位数字', true); return }
    if (busy) return
    busy = true
    uid = v
    api.state.game = game
    const inp = $('#uid-input'); if (inp) inp.value = v
    skeleton()
    const btn = $('#sendBtn'); if (btn) { btn.disabled = true; btn.textContent = '读取中' }
    try {
      await api.queryUid(v)
      const st = api.state
      if (!st.entries || !st.entries.length) {
        emptyCard('没有可读角色', 'NO DATA', [
          '该 UID 没有公开角色详情。',
          '请在游戏内开启 <u>显示角色详情</u> 后重试。'
        ])
        return
      }
      try { localStorage.setItem(LS_UID + game, v) } catch (e) {}
      window.__SPLASH_LIST = (st.entries || []).map((x) => encodeURI(`assets/meta-${(x.game || game) === 'sr' ? 'sr' : 'gs'}/character/${x.char.name}/imgs/splash.webp`))
      view = 'panel'
      renderIndex()
      // 查询前可能停在「我的角色 / 使用说明」，此时 __onPanel 只会重画左栏，
      // 卡片还留在骨架（读取中）。这里无条件补一次，保证结果区一定换成角色面板。
      renderCard()
      const cur = st.selected ? api.getEntry(st.selected) : null
      if (cur) setBg(cur.char.name, (cur.game || game) === 'sr')
    } catch (e) {
      emptyCard('接口不可达', 'LINK FAILED', [
        '接口暂时没响应，稍后重试。',
        '也可以刷新页面重新连接。'
      ])
    } finally {
      busy = false
      if (btn) { btn.disabled = false; btn.textContent = '查询' }
      if (/[?&]diag/.test(location.search)) setTimeout(diagCard, 400)
    }
  }

  /* ---------------- app.js 回调 ---------------- */
  window.__onPanel = (e) => {
    if (!e) return
    const st = A() ? A().state : null
    renderNamecard(st && st.player)
    // 只要拿到角色数据就把结果区切回角色面板；以前这里看 view，停在
    // 「我的角色 / 使用说明」时会只重画左栏，结果区一直是空白或骨架。
    view = 'panel'
    cardMode = cardMode || 'score'
    try {
      renderCard()
    } catch (err) {
      console.error(err)
      emptyCard('面板渲染出错', 'RENDER ERROR', [String((err && err.message) || err), '把这段文字发我，我来修。'])
    }
  }

  /* ---------------- 游戏切换 ---------------- */
  function setGame (g) {
    if (g === game) return
    game = g
    document.body.dataset.game = GAME_LABEL[g].body
    $$('#tabs button').forEach((b) => b.classList.toggle('on', b.dataset.g === GAME_LABEL[g].body))
    const api = A()
    if (api) api.state.game = g
    // 清掉上一局的数据，避免名片和左栏串味
    if (api) {
      api.state.entries = []
      api.state.selected = ''
      api.state.nickname = ''
      api.state.level = ''
    }
    uid = ''
    view = 'panel'
    cardMode = 'score'
    renderIndex()
    renderNamecard(null)
    const saved = (() => { try { return localStorage.getItem(LS_UID + g) || '' } catch (e) { return '' } })()
    if (saved) { const inp = $('#cmdInput'); if (inp) inp.value = saved; query(saved) }
    else {
      emptyCard(g === 'sr' ? '星穹铁道' : '原神', 'STAR RAIL' === 'x' ? '' : (g === 'sr' ? 'HONKAI: STAR RAIL' : 'GENSHIN IMPACT'), [
        `在上方输入 ${g === 'sr' ? '星铁' : '原神'} UID 开始。`,
        '例：<u>' + (g === 'sr' ? '128606788' : '209668948') + '</u>'
      ])
    }
  }

  /* ---------------- 绑定 ---------------- */
  const VIEW_BTNS = [
    { k: 'profile', t: '综合' },
    { k: 'score', t: '圣遗物' },
    { k: 'dmg', t: '伤害' }
  ]
  const VIEW_META = {
    profile: { t: '综合面板', en: 'PROFILE BOARD' },
    score: { t: '圣遗物评分', en: 'ARTIFACT MARK' },
    dmg: { t: '伤害面板', en: 'DAMAGE BOARD' }
  }
  let cardMode = 'score'

  /* 账号角色切换条（照源码 .chswitch） */
  function facesHtml () {
    const st = A() ? A().state : null
    const list = (st && st.entries) || []
    return list.map((x) => {
      const g2 = (x.game || game) === 'sr' ? 'sr' : 'gs'
      const src = typeof window.faceOf === 'function' ? window.faceOf(x.char.name, g2)
        : 'assets/meta-' + g2 + '/character/' + x.char.name + '/imgs/face.webp'
      const on = st.selected === x.char.name ? ' on' : ''
      return '<div class="csw' + on + '" data-n="' + esc(x.char.name) + '"><img src="' + esc(encodeURI(src)) + '" alt="" loading="lazy"><span>' + esc(x.char.name) + '</span></div>'
    }).join('')
  }

  /* 把 miao 模板吐出来的长图塞进卡片，按宽度缩放 */
  function frameMount (host, html, title) {
    if (!host) return
    if (!html) {
      host.innerHTML = '<div class="p-note">这张图暂时出不来：' +
        (game === 'sr' ? '星铁目前只有评分图。' : '模板还没准备好，稍后再试。') + '</div>'
      return
    }
    const fr = document.createElement('iframe')
    fr.id = 'p-iframe'
    fr.setAttribute('title', title || '')
    fr.style.border = '0'
    fr.style.background = 'transparent'
    fr.style.display = 'block'
    fr.style.transformOrigin = '0 0'
    const fit = () => {
      try {
        const d = fr.contentDocument
        if (!d) return
        if (!d.getElementById('__fit0')) {
          const st = d.createElement('style')
          st.id = '__fit0'
          st.textContent = 'html,body{margin:0!important;padding:0!important;background:transparent!important;}'
          ;(d.head || d.documentElement).appendChild(st)
        }
        const el = d.querySelector('.elem-layout') || d.querySelector('.container') || d.body.firstElementChild || d.body
        const r = el.getBoundingClientRect()
        const W = Math.ceil(r.width) || 660
        const H = Math.ceil(r.height) || 600
        fr.style.width = W + 'px'
        fr.style.height = H + 'px'
        const k = Math.min(1, (host.clientWidth || 360) / W)
        fr.style.transform = 'scale(' + k + ')'
        host.style.height = Math.round(H * k) + 'px'
      } catch (err) { /* ignore */ }
    }
    fr.addEventListener('load', fit)
    fr.srcdoc = html
    host.appendChild(fr)
    const again = [120, 400, 900, 1600, 2600]
    again.forEach((ms) => setTimeout(fit, ms))
  }

  /* 角色面板 = 三键 + 头像条 + 评分图 */
  function renderCard () {
    const api = A()
    const st = api ? api.state : null
    const host = ensureCardHost()
    if (!host) return
    view = 'panel'
    window.__shellOwnsCard = true
    renderIndex()
    if (!st || !st.selected) {
      emptyCard('等待查询', 'STANDBY', ['输入 9 位 UID，读取角色面板。', '例：<u>209668948</u>'])
      return
    }
    const meta = VIEW_META[cardMode] || VIEW_META.score
    const isSr = game === 'sr'
    const html = (typeof window.__viewHtml === 'function' && window.__viewHtml(cardMode)) || ''
    host.innerHTML = '<div class="card"><div class="ch"><div class="mark"><span>✦</span></div>'
      + '<div><div class="t">' + esc(meta.t) + '</div><div class="en">' + esc(meta.en) + ' · ' + esc(st.selected) + '</div></div></div>'
      + '<div class="cb"><div class="vsw">' + VIEW_BTNS.map((b) => {
        const on = cardMode === b.k ? ' on' : ''
        return '<button data-v="' + b.k + '" class="' + on.trim() + '"' + (isSr && b.k === 'dmg' ? ' disabled' : '') + '>' + b.t + '</button>'
      }).join('') + '</div>'
      + '<div class="chswitch">' + facesHtml() + '</div>'
      + '<div class="p-frame" id="p-frame"></div>'
      + '<div class="p-fbar"><button id="p-save">存图 PNG</button><button id="p-refresh">重画</button></div></div></div>'
    frameMount($('#p-frame'), html, meta.t)
  }

  // 导出：按 992 宽重新排一遍（不受卡片里等比缩放影响），等图片解码完再截
  async function saveShot () {
    const st = A() ? A().state : null
    if (!st) return toast('先查一个 UID', true)
    const html = window.__viewHtml(cardMode)
    return exportShot(html, (st.selected || 'moxia') + '-' + cardMode)
  }
  async function exportShot (html, name) {
    if (!window.html2canvas) return toast('导出不可用', true)
    if (!html) return toast('没有可导出的内容', true)
    toast('正在出图…')
    const box = document.createElement('div')
    box.style.cssText = 'position:fixed;left:-12000px;top:0;width:992px;background:#141018;z-index:-1'
    const f = document.createElement('iframe')
    f.style.cssText = 'width:992px;height:2400px;border:0;display:block'
    document.body.appendChild(box)
    box.appendChild(f)
    try {
      await new Promise((r) => { f.onload = r; f.srcdoc = html })
      const d = f.contentDocument
      await new Promise((r) => setTimeout(r, 350))
      // 图片没 decode 完截出来就是模糊/空白
      const imgs = Array.from(d.images || [])
      await Promise.race([
        Promise.all(imgs.map((im) => im.complete ? 0 : new Promise((r) => { im.onload = r; im.onerror = r }))),
        new Promise((r) => setTimeout(r, 4000))
      ])
      try { await d.fonts.ready } catch (e) {}
      const el = d.querySelector('.elem-layout') || d.body
      const W = Math.max(el.scrollWidth, el.getBoundingClientRect().width) || 992
      const H = Math.max(el.scrollHeight, el.getBoundingClientRect().height) || 1600
      const scale = Math.min(3, Math.max(2, (window.devicePixelRatio || 1) * 1.5))
      const canvas = await window.html2canvas(el, {
        scale, backgroundColor: '#141018', useCORS: true, allowTaint: false, logging: false,
        width: W, height: H, windowWidth: W, windowHeight: H
      })
      const a = document.createElement('a')
      a.download = name + '.png'
      a.href = canvas.toDataURL('image/png')
      a.click()
      toast('图存好了')
    } catch (err) {
      console.error(err)
      toast('出图失败', true)
    } finally {
      box.remove()
    }
  }

  /* ---------------- 抽卡记录 / 统计 ---------------- */
  let gachaKind = 'detail'
  let gachaPool = { gs: 'char', sr: 'char' }
  let gachaHtml = ''
  let gachaRestored = false
  let gachaImportMode = false
  const LS_GACHA = 'moxia.gacha.v1'

  function G () { return window.__GACHA }
  function gachaStore () {
    const g = G()
    if (!g) return null
    if (!gachaRestored) {
      gachaRestored = true
      try {
        const raw = localStorage.getItem(LS_GACHA)
        if (raw) g.set(JSON.parse(raw))
      } catch (e) {}
    }
    return g
  }
  function gachaSave () {
    const g = G()
    if (!g) return
    try { localStorage.setItem(LS_GACHA, JSON.stringify(g.stores)) } catch (e) { toast('记录太多，本地存不下', true) }
  }
  function gachaPools (kind) {
    const base = game === 'sr' ? ['char', 'weapon', 'normal'] : ['char', 'weapon', 'normal', 'mix']
    return kind === 'stat' ? base.concat(['all']) : base
  }
  function gachaPoolName (k) {
    const g = G()
    return (g && g.POOL_NAME[game] && g.POOL_NAME[game][k]) || k
  }
  function gachaPoolShort (k) {
    const isSr = game === 'sr'
    return { char: isSr ? '角色' : '角色', weapon: isSr ? '光锥' : '武器', normal: '常驻', mix: '集录', all: '全部' }[k] || k
  }

  let gCancel = false
  let gT0 = 0

  function gProg (mode, text, side, pct) {
    const box = $('#g-progbox')
    if (!box) return
    const txt = $('#g-prog')
    const sd = $('#g-side')
    const bar = $('#g-bar')
    if (mode === 'hide') { box.className = ''; return }
    box.className = 'on' + (mode === 'err' ? ' err' : '') + (mode === 'ok' ? ' ok' : '') + (mode === 'run' && pct == null ? ' ind' : '')
    if (txt) txt.innerHTML = text || ''
    if (sd) sd.innerHTML = side || ''
    if (bar) bar.style.width = (mode === 'ok' ? 100 : (pct == null ? 0 : Math.max(2, Math.min(99, pct)))) + '%'
  }

  function gElapsed () {
    const n = Math.round((Date.now() - gT0) / 1000)
    return (n < 60 ? n + 's' : Math.floor(n / 60) + 'm' + (n % 60) + 's')
  }

  function gachaCard () {
    const host = ensureCardHost()
    if (!host) return
    window.__shellOwnsCard = true
    const g = gachaStore()
    if (!g) { toast('抽卡模块还没加载好，刷新一下', true); return }
    const isSr = game === 'sr'
    const head = '<div class="card"><div class="ch"><div class="mark"><span>✦</span></div>'
      + '<div><div class="t">' + (isSr ? '跃迁统计' : '抽卡统计') + '</div>'
      + '<div class="en">WISH ANALYTICS' + (isSr ? ' · STAR RAIL' : ' · GENSHIN') + '</div></div></div>'

    if (gachaImportMode || !g.has(game)) {
      const note = g.has(isSr ? 'gs' : 'sr')
        ? '<p class="p-note">' + (isSr ? '原神' : '星铁') + '那边已经有记录，切一下游戏就能看。</p>'
        : ''
      host.innerHTML = head + '<div class="cb">'
        + '<p class="p-note" style="padding:2px 0 10px">两种都行：① 直接粘<b>抽卡链接</b>（游戏里「详情 → 抽卡记录」页复制的那条长链接），帮你翻完所有页；② 或者选一份 UIGF 的 JSON 文件。记录只留在本机，不会上传。</p>'
        + '<div class="vsw"><button id="g-pick">选 JSON 文件</button><button id="g-paste">粘贴文本</button></div>'
        + note
        + '<div id="g-pastebox" style="display:none;margin-top:12px">'
        + '<textarea id="g-text" spellcheck="false" placeholder="粘抽卡链接，或整个 UIGF 的 JSON，然后点解析" style="width:100%;height:150px;background:#181320;color:#d9cde8;border:1px solid #322a3d;border-radius:10px;padding:10px;font:12px/1.5 ui-monospace,monospace;resize:vertical"></textarea>'
        + '<div class="vsw" style="margin-top:10px"><button id="g-parse">解析</button></div></div>'
        + '<div id="g-progbox"><div class="gp-track" id="g-track"><i id="g-bar"></i></div>'
        + '<div class="gp-txt"><span id="g-prog"></span><span id="g-side"></span></div></div>'
        + '<input type="file" id="g-file" accept=".json,application/json" hidden></div></div>'
      bindGachaImport()
      return
    }

    const pools = gachaPools(gachaKind)
    if (pools.indexOf(gachaPool[game]) < 0) gachaPool[game] = 'char'
    const kindRow = '<div class="vsw" data-row="gkind">'
      + '<button data-k="detail"' + (gachaKind === 'detail' ? ' class="on"' : '') + '>记录</button>'
      + '<button data-k="stat"' + (gachaKind === 'stat' ? ' class="on"' : '') + '>统计</button></div>'
    const poolRow = '<div class="vsw" data-row="gpool" style="margin-top:8px">'
      + pools.map((k) => '<button data-k="' + k + '"' + (gachaPool[game] === k ? ' class="on"' : '') + '>'
        + gachaPoolShort(k) + '</button>').join('') + '</div>'
    host.innerHTML = head + '<div class="cb">' + kindRow + poolRow
      + '<div class="p-frame" id="p-frame"></div>'
      + '<div class="p-fbar"><button id="g-save">存图 PNG</button><button id="g-import">换一份记录</button><button id="g-clear">清空</button></div></div></div>'
    gachaRender()
  }

  function bindGachaImport () {
    const pick = $('#g-pick'), file = $('#g-file'), paste = $('#g-paste')
    if (pick && file) {
      pick.addEventListener('click', () => file.click())
      file.addEventListener('change', () => {
        const f = file.files && file.files[0]
        if (!f) return
        const rd = new FileReader()
        rd.onload = () => gachaImport(String(rd.result || ''))
        rd.onerror = () => toast('这个文件读不出来', true)
        rd.readAsText(f)
      })
    }
    if (paste) paste.addEventListener('click', () => {
      const box = $('#g-pastebox')
      if (box) box.style.display = box.style.display === 'none' ? '' : 'none'
    })
    const parse = $('#g-parse')
    if (parse) parse.addEventListener('click', () => {
      const v = ($('#g-text') && $('#g-text').value) || ''
      gProg('hide')
      if (!v.trim()) return toast('先把链接或 JSON 粘进来', true)
      gachaImport(v.trim())
    })
  }

  async function gachaFromLink (text) {
    const g = G()
    if (!g) return
    let src
    try { src = new URL(text) } catch (e) { gProg('err', '这不像一条链接', ''); return toast('这不像一条链接', true) }
    const isSr = /hkrpg/.test(src.hostname)
    const types = isSr ? [11, 12, 1] : [301, 302, 200, 500]
    const NAME = { 301: '角色池', 302: '武器池', 200: '常驻池', 500: '集录池', 11: '角色池', 12: '光锥池', 1: '常驻池' }
    const all = []
    gCancel = false
    gT0 = Date.now()
    gProg('run', '正在连接米哈游…', '<u id="g-cancel">取消</u>')
    let poolIdx = 0
    let lastText = ''
    try {
      for (const t of types) {
        if (gCancel) throw new Error('已取消')
        let end = '0'
        let pages = 0
        let got = 0
        const nm = NAME[t] || ('池 ' + t)
        gProg('run', '切换到<b>' + nm + '</b>…', '<u id="g-cancel">取消</u>　' + gElapsed(), (poolIdx / types.length) * 100)
        while (pages < 400) {
          if (gCancel) throw new Error('已取消')
          const u = '/api/gacha?url=' + encodeURIComponent(text) + '&type=' + t + '&end_id=' + end
          let j = null
          for (let attempt = 0; attempt < 5; attempt++) {
            const ctl = new AbortController()
            const timer = setTimeout(() => { try { ctl.abort() } catch (e2) {} }, 15000)
            let r = null
            try {
              r = await fetch(u, { signal: ctl.signal })
            } catch (e) {
              throw new Error(e && e.name === 'AbortError' ? (nm + ' 第 ' + (pages + 1) + ' 页 15 秒没回应') : ('网络断了：' + String((e && e.message) || e).slice(0, 30)))
            } finally { clearTimeout(timer) }
            j = null
            try { j = await r.json() } catch (e) { j = null }
            if (!j) throw new Error('接口没返回 JSON（HTTP ' + r.status + '）')
            if (j.error) throw new Error('接口报错：' + j.error)
            // -110 visit too frequently：米哈游限流，等一下重试
            if (j.retcode === -110 || j.retcode === -1019) {
              const wait = 1500 + attempt * 1500
              gProg('run', '抽太快被拦了一下，等 ' + Math.round(wait / 1000) + ' 秒重试（第 ' + (attempt + 1) + ' 次）', '<u id="g-cancel">取消</u>　' + gElapsed(), (poolIdx / types.length) * 100)
              await new Promise((rr) => setTimeout(rr, wait))
              continue
            }
            if (j.retcode !== 0) throw new Error((j.message || '米哈游返回错误') + '（' + j.retcode + '）')
            break
          }
          if (!j || j.retcode !== 0) throw new Error('连续被限流，歇一会儿再点')
          const list = (j.data && j.data.list) || []
          if (!list.length) break
          list.forEach((x) => { x.gacha_type = String(t); all.push(x) })
          got += list.length
          pages++
          end = list[list.length - 1].id
          lastText = nm + ' · 第 ' + pages + ' 页 · 已抓 <b>' + all.length + '</b> 条'
          gProg('run', lastText, '<u id="g-cancel">取消</u>　' + gElapsed(), (poolIdx / types.length) * 100 + Math.min(24, pages))
          if (list.length < 20) break
          await new Promise((rr) => setTimeout(rr, 180))
        }
        poolIdx++
        gProg('run', nm + ' 抓完，共 <b>' + got + '</b> 条', '<u id="g-cancel">取消</u>　' + gElapsed(), (poolIdx / types.length) * 100)
      }
    } catch (e) {
      const msg = String((e && e.message) || e)
      const expired = /authkey|timeout|已过期|-101|-100/.test(msg)
      const show = /已取消/.test(msg) ? '已取消，什么都没存'
        : expired ? '链接过期了，从游戏里重新复制一条'
          : msg.slice(0, 60)
      gProg('err', show, gElapsed())
      return toast(show, true)
    }
    if (!all.length) { gProg('err', '这条链接里没有记录', gElapsed()); return toast('这条链接里没有记录', true) }
    gProg('ok', '抓完了，共 <b>' + all.length + '</b> 条，正在画图…', gElapsed())
    await new Promise((r) => setTimeout(r, 500))
    return gachaImport(JSON.stringify(all))
  }

  function gachaImport (text) {
    const g = G()
    if (!g) return
    if (/^https?:\/\//i.test(String(text || '').trim())) return gachaFromLink(String(text).trim())
    let out
    try {
      out = g.parse(text)
    } catch (e) {
      gProg('err', 'JSON 读不了：' + String((e && e.message) || e).slice(0, 40), '')
      return toast('JSON 读不了', true)
    }
    if (!out || !out.count) { gProg('err', '没找到抽卡记录，检查一下文件对不对', ''); return toast('没找到抽卡记录，检查一下文件对不对', true) }
    const api0 = A()
    const curUid = (api0 && api0.state && api0.state.uid) || ''
    if (curUid) {
      if (out.gs && !out.gs.uid) out.gs.uid = String(curUid)
      if (out.sr && !out.sr.uid) out.sr.uid = String(curUid)
    }
    g.set({ gs: out.gs, sr: out.sr })
    gachaSave()
    gachaKind = 'detail'
    gachaImportMode = false
    gachaPool[game] = 'char'
    const other = game === 'sr' ? 'gs' : 'sr'
    const label = game === 'sr' ? '星铁' : '原神'
    if (!g.has(game) && g.has(other)) {
      toast('读到 ' + out.count + ' 条，不过都是' + (other === 'sr' ? '星铁' : '原神') + '的记录')
      return gachaCard()
    }
    toast('读到 ' + out.count + ' 条 ' + label + '记录')
    gachaCard()
  }

  async function gachaRender () {
    const g = G()
    const host = $('#p-frame')
    if (!g || !host) return
    const pool = gachaPool[game]
    gachaHtml = ''
    host.innerHTML = '<div class="p-note">正在算…</div>'
    try {
      const api = A()
      const pl = (api && api.state && api.state.player) || null
      const over = pl ? { name: pl.nickname || '', uid: pl.uid || '' } : null
      const html = gachaKind === 'stat'
        ? await g.statHtml(g.stores[game], game, pool, over)
        : await g.detailHtml(g.stores[game], game, pool, over)
      gachaHtml = html
      host.innerHTML = ''
      frameMount(host, html, gachaPoolName(pool))
    } catch (e) {
      host.innerHTML = '<div class="p-note">' + esc(String((e && e.message) || e)) + '</div>'
    }
  }

  async function saveGacha () {
    if (!gachaHtml) return toast('图还没画好', true)
    return exportShot(gachaHtml, 'gacha-' + game + '-' + gachaPool[game] + '-' + gachaKind)
  }

  function bind () {
    ensureCardHost()
    // 卡片里的三键 / 头像条：事件委托，重画多少次都有效
    const cardBox = $('#result')
    if (cardBox) cardBox.addEventListener('click', (ev) => {
      const gb = ev.target.closest('.vsw[data-row] button')
      if (gb) {
        const row = gb.closest('.vsw').dataset.row
        if (row === 'gkind') { gachaKind = gb.dataset.k; return gachaRender() }
        if (row === 'gpool') { gachaPool[game] = gb.dataset.k; return gachaRender() }
      }
      if (ev.target.closest('#g-cancel')) { gCancel = true; gProg('run', '正在中断…', ''); return }
      if (ev.target.closest('#g-save')) return saveGacha()
      if (ev.target.closest('#g-import')) { gachaImportMode = true; return gachaCard() }
      if (ev.target.closest('#g-clear')) {
        const g = G()
        gachaImportMode = false
        if (g) { g.clear(); try { localStorage.removeItem(LS_GACHA) } catch (e) {} }
        toast('记录清掉了')
        return gachaCard()
      }
      const vb = ev.target.closest('.vsw button[data-v]')
      if (vb) {
        const k = vb.dataset.v
        if (game === 'sr' && k === 'dmg') return toast('星铁的伤害面板还没接', true)
        cardMode = k
        return renderCard()
      }
      const cs = ev.target.closest('.csw')
      if (cs) {
        const name = cs.dataset.n
        const api = A()
        if (!name || !api) return
        if (api.state.selected === name) return
        api.selectEntry(name)
        return renderCard()
      }
      if (ev.target.closest('#p-save')) return saveShot()
      if (ev.target.closest('#p-refresh')) return renderCard()
    })
    $('#tabs').addEventListener('click', (ev) => {
      const b = ev.target.closest('button[data-g]')
      if (b) setGame(b.dataset.g === 'sr' ? 'sr' : 'gs')
    })
    const send = () => {
      const v = ($('#cmdInput').value || '').trim()
      if (!v) return
      if (/^\d{9}$/.test(v)) return query(v)
      const st = A() ? A().state : null
      const hit = ((st && st.entries) || []).find((e) => e.char.name === v || e.char.name.includes(v))
      if (hit) { A().selectEntry(hit.char.name); view = 'panel'; renderIndex(); return }
      if (/^\d+$/.test(v)) return toast('UID 要是 9 位数字', true)
      toast('没找到这个角色', true)
    }
    $('#sendBtn').addEventListener('click', send)
    $('#cmdInput').addEventListener('keydown', (ev) => { if (ev.key === 'Enter') send() })

    window.__shellOwnsCard = true

    renderChips()
    renderNamecard()
    renderIndex()
    const saved = (() => { try { return localStorage.getItem(LS_UID + 'gs') || '' } catch (e) { return '' } })()
    if (saved) { $('#cmdInput').value = saved; query(saved) } else {
      emptyCard('等待查询', 'STANDBY', ['输入 9 位 UID，读取角色面板。', '例：<u>209668948</u>'])
    }
  }

  if (window.__appReady) setTimeout(bind, 0)
  else window.addEventListener('app:ready', bind, { once: true })
  // 兜底：万一 app:ready 没派发（旧缓存等），3 秒后自己起
  setTimeout(() => { if (!$('#menu').childElementCount) bind() }, 3000)
})();
