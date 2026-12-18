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
  function renderNamecard () {
    const c = CARD[game] || CARD.gs
    if (!$('#namecard')) return
    $('#ncLabel').textContent = c.label
    $('#ncSrv').textContent = c.srv
    $('#ncUid').textContent = c.uid
    $('#ncName').textContent = c.name
    $('#ncLv').textContent = c.lv
    $('#ncCardEn').textContent = c.en
    $('#ncSign').textContent = c.sign
    $('#ncStats').innerHTML = c.stats.map((x) => '<div><b>' + esc(x[0]) + '</b><span>' + esc(x[1]) + '</span></div>').join('')
    $('#ncEl').style.display = 'none'
    $('#ncPlateName').textContent = c.plate
    $('#ncPlateSub').textContent = c.plateSub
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
    view = v
    renderIndex()
    mountViewSwitch()
    const st = A() ? A().state : null
    if (v === 'help') return helpCard()
    if (v === 'codex') return codexCard()
    if (v === 'profile' || v === 'score' || v === 'dmg') return legacyView(v)
    if (v !== 'panel' && v !== 'codex' && v !== 'help') {
      view = 'panel'; renderIndex(); mountViewSwitch()
      return toast('这个板块还没接进来', true)
    }
    backLegacy()
    window.__shellOwnsCard = false
    const cur = st && st.selected ? A().getEntry(st.selected) : null
    if (cur && typeof window.renderPanelCard === 'function') { ensureCardHost(); window.renderPanelCard(cur); mountViewSwitch() }
    else if (st && st.entries && st.entries.length) { A().selectEntry(st.entries[0].char.name) }
    else emptyCard('等待查询', 'STANDBY', ['输入 9 位 UID，读取角色面板。', '例：<u>209668948</u>'])
  }

  /* ---------------- 头像下方：三个视图按键 ---------------- */
  const VIEW_BTNS = [
    { k: 'profile', t: '综合' },
    { k: 'score', t: '圣遗物' },
    { k: 'dmg', t: '伤害' }
  ]
  function mountViewSwitch () {
    const card = $('#panel-card .cb')
    if (!card) return
    const hero = $('.hero', card)
    let row = $('.vsw', card)
    if (!hero) { if (row) row.remove(); return }
    if (!row) {
      row = document.createElement('div')
      row.className = 'vsw'
      if (hero.nextSibling) card.insertBefore(row, hero.nextSibling)
      else card.appendChild(row)
    }
    const isSr = game === 'sr'
    row.innerHTML = VIEW_BTNS.map((b) => {
      const on = view === b.k ? ' on' : ''
      return '<button data-v="' + b.k + '" class="' + on.trim() + '"' + (isSr && b.k !== 'score' ? ' disabled' : '') + '>' + b.t + '</button>'
    }).join('')
    $$('button', row).forEach((btn) => {
      btn.addEventListener('click', () => {
        const k = btn.dataset.v
        const st = A() ? A().state : null
        if (!st || !st.selected) return toast('先输入 UID 查一次', true)
        if (isSr && k !== 'score') return toast('星铁目前只有评分图', true)
        legacyView(k)
      })
    })

    // 账号里所有角色，照源码的角色切换条
    const st2 = A() ? A().state : null
    const list = (st2 && st2.entries) || []
    let rs = $('.chswitch', card)
    if (!list.length) { if (rs) rs.remove(); return }
    if (!rs) {
      rs = document.createElement('div')
      rs.className = 'chswitch'
      if (row.nextSibling) card.insertBefore(rs, row.nextSibling)
      else card.appendChild(rs)
    }
    rs.innerHTML = list.map((x) => {
      const g2 = (x.game || game) === 'sr' ? 'sr' : 'gs'
      const src = typeof window.faceOf === 'function' ? window.faceOf(x.char.name, g2)
        : 'assets/meta-' + g2 + '/character/' + x.char.name + '/imgs/face.webp'
      const on = st2.selected === x.char.name ? ' on' : ''
      return '<div class="csw' + on + '" data-n="' + esc(x.char.name) + '"><img src="' + esc(encodeURI(src)) + '" alt="" loading="lazy"><span>' + esc(x.char.name) + '</span></div>'
    }).join('')
    $$('.csw', rs).forEach((el) => el.addEventListener('click', () => { if (A()) A().selectEntry(el.dataset.n) }))
  }


  /* ---------------- 旧渲染管线（综合 / 圣遗物 / 伤害 长图） ---------------- */
  const VIEW_META = {
    profile: { t: '综合面板', en: 'PROFILE BOARD' },
    score: { t: '圣遗物评分', en: 'ARTIFACT MARK' },
    dmg: { t: '伤害面板', en: 'DAMAGE BOARD' }
  }
  function backLegacy () {
    window.__shellOwnsCard = false
  }
  function legacyView (mode) {
    const api = A()
    const st = api ? api.state : null
    if (!st || !st.selected) { toast('先查 UID 再选角色', true); return }
    const meta = VIEW_META[mode] || VIEW_META.profile
    view = mode
    window.__shellOwnsCard = true
    renderIndex()
    mountViewSwitch()
    ensureCardHost()
    const html = (typeof window.__viewHtml === 'function' && window.__viewHtml(mode)) || ''
    const name = esc(st.selected || '')
    $('#panel-card').innerHTML = `<div class="card"><div class="ch"><div class="mark"><span>✦</span></div>
      <div><div class="t">${esc(meta.t)}</div><div class="en">${esc(meta.en)} · ${name}</div></div></div>
      <div class="cb"><div class="p-frame" id="p-frame"></div>
      <div class="p-fbar"><button id="p-save">存图 PNG</button><button id="p-back">← 回面板</button></div></div></div>`
    const host = $('#p-frame')
    if (html) {
      const fr = document.createElement('iframe')
      fr.id = 'p-iframe'
      fr.setAttribute('title', meta.t)
      fr.style.border = '0'
      fr.style.width = '960px'
      fr.style.transformOrigin = '0 0'
      fr.addEventListener('load', () => {
        try {
          const d = fr.contentDocument
          const h = Math.max(d.body.scrollHeight, d.documentElement.scrollHeight, 480)
          const H = Math.round(h * 1.4545) + 2
          fr.style.height = H + 'px'
          const w = host.clientWidth || 360
          const k = Math.min(1, w / 960)
          fr.style.transform = 'scale(' + k + ')'
          host.style.height = Math.round(H * k) + 'px'
          host.style.overflow = 'hidden'
        } catch (err) { /* ignore */ }
      })
      fr.srcdoc = html
      host.appendChild(fr)
    } else {
      host.innerHTML = '<div class="p-note" style="padding:26px 16px">这张图暂时出不来：' +
        (game === 'sr' ? '星铁目前只有评分图。' : '模板还没准备好，稍后再试。') + '</div>'
    }
    $('#p-save').addEventListener('click', () => {
      const fr = $('#p-iframe')
      if (!fr || !window.html2canvas) return toast('导出不可用', true)
      toast('正在出图…')
      window.html2canvas(fr.contentDocument.body, { scale: 2, backgroundColor: '#141018', useCORS: true })
        .then((c) => { const a = document.createElement('a'); a.download = name + '-' + meta.t + '.png'; a.href = c.toDataURL('image/png'); a.click() })
        .catch(() => toast('出图失败', true))
    })
    $('#p-back').addEventListener('click', () => openView('panel'))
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
        <p class="p-note" style="padding:0">原神走 <b>Enka.Network</b>，星铁走 <b>mihomo</b> 解析接口，均经本站同源代理转发。角色详情需在游戏内开启「显示角色详情」。</p>
        <div class="sub">SCORE / 评分</div>
        <p class="p-note" style="padding:0">算法取自 miao-plugin：权重 100 的词条理论最高 46.6 分，沙杯冠附加 25% 主词条分，按位置理论上限归一化到 66 分，主词条非最优按权重差扣减最多 50%。</p>
      </div></div>`
  }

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
      const cur = st.selected ? api.getEntry(st.selected) : null
      if (cur) setBg(cur.char.name, (cur.game || game) === 'sr')
    } catch (e) {
      emptyCard('接口不可达', 'LINK FAILED', [
        '代理暂时没响应，稍后重试。',
        '也可以刷新页面重新连接。'
      ])
    } finally {
      busy = false
      if (btn) { btn.disabled = false; btn.textContent = '查询' }
    }
  }

  /* ---------------- app.js 回调 ---------------- */
  window.__onPanel = (e) => {
    if (!e) return
    ensureCardHost()
    if (view === 'panel' && typeof window.renderPanelCard === 'function') { window.renderPanelCard(e); mountViewSwitch() }
    renderIndex()
    mountViewSwitch()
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
  function bind () {
    ensureCardHost()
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

    // 面板卡渲染完再挂视图按键（app.js 里还会二次渲染，必须包一层）
    const rawCard = window.renderPanelCard
    if (rawCard && !rawCard.__vsw) {
      const wrapped = function (e) { rawCard(e); if (view === 'panel' && e) mountViewSwitch() }
      wrapped.__vsw = true
      window.renderPanelCard = wrapped
    }

    renderChips()
    renderNamecard()
    renderIndex()
    mountViewSwitch()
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
