/* 原神面板评分 —— 前端逻辑
 * 评分算法与评分图模板来自 miao-plugin（喵喵插件），运行于 Yunzai 渲染约定之上。
 * 面板数据通过 Enka.Network 公开接口获取（浏览器端经 CORS 代理）。
 */
const $ = (s, r = document) => r.querySelector(s)
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s))

const POSITIONS = [
  { idx: 1, name: '生之花', mainKeys: ['hpPlus'] },
  { idx: 2, name: '死之羽', mainKeys: ['atkPlus'] },
  { idx: 3, name: '时之沙', mainKeys: ['hp', 'atk', 'def', 'mastery', 'recharge'] },
  { idx: 4, name: '空之杯', mainKeys: ['hp', 'atk', 'def', 'mastery', 'dmg', 'phy'] },
  { idx: 5, name: '理之冠', mainKeys: ['hp', 'atk', 'def', 'mastery', 'heal', 'cpct', 'cdmg'] }
]
const ELEMS = ['pyro', 'hydro', 'anemo', 'electro', 'dendro', 'cryo', 'geo']
const TITLE = {
  hp: '生命值百分比', atk: '攻击力百分比', def: '防御力百分比', mastery: '元素精通',
  recharge: '元素充能效率', heal: '治疗加成', cpct: '暴击率', cdmg: '暴击伤害',
  phy: '物理伤害加成', hpPlus: '生命值', atkPlus: '攻击力', dmg: '元素伤害加成',
  pyro: '火元素伤害加成', hydro: '水元素伤害加成', anemo: '风元素伤害加成',
  electro: '雷元素伤害加成', dendro: '草元素伤害加成', cryo: '冰元素伤害加成', geo: '岩元素伤害加成'
}
const MAIN_VALUE = {
  hpPlus: 4780, atkPlus: 311, hp: 46.6, atk: 46.6, def: 58.3, mastery: 187,
  recharge: 51.8, heal: 35.9, cpct: 31.1, cdmg: 62.2, phy: 58.3,
  pyro: 46.6, hydro: 46.6, anemo: 46.6, electro: 46.6, dendro: 46.6, cryo: 46.6, geo: 46.6
}
const ELEM_CN = { pyro: '火', hydro: '水', anemo: '风', electro: '雷', dendro: '草', cryo: '冰', geo: '岩', multi: '多' }
const WEAPON_CN = { sword: '单手剑', claymore: '双手剑', polearm: '长柄武器', bow: '弓', catalyst: '法器' }
const PROP_MAP = {
  FIGHT_PROP_HP: 'hpPlus', FIGHT_PROP_HP_PERCENT: 'hp',
  FIGHT_PROP_ATTACK: 'atkPlus', FIGHT_PROP_ATTACK_PERCENT: 'atk',
  FIGHT_PROP_DEFENSE: 'defPlus', FIGHT_PROP_DEFENSE_PERCENT: 'def',
  FIGHT_PROP_ELEMENT_MASTERY: 'mastery', FIGHT_PROP_CHARGE_EFFICIENCY: 'recharge',
  FIGHT_PROP_CRITICAL: 'cpct', FIGHT_PROP_CRITICAL_HURT: 'cdmg',
  FIGHT_PROP_HEAL_ADD: 'heal', FIGHT_PROP_PHYSICAL_ADD_HURT: 'phy',
  FIGHT_PROP_FIRE_ADD_HURT: 'pyro', FIGHT_PROP_WATER_ADD_HURT: 'hydro',
  FIGHT_PROP_WIND_ADD_HURT: 'anemo', FIGHT_PROP_ELEC_ADD_HURT: 'electro',
  FIGHT_PROP_GRASS_ADD_HURT: 'dendro', FIGHT_PROP_ICE_ADD_HURT: 'cryo',
  FIGHT_PROP_ROCK_ADD_HURT: 'geo'
}
const EQUIP_POS = { EQUIP_BRACER: 1, EQUIP_NECKLACE: 2, EQUIP_SHOES: 3, EQUIP_RING: 4, EQUIP_DRESS: 5 }

const DATA = { chars: {}, artifact: { sets: {}, parts: {} }, arti: null, weapons: {}, artiSetId: {}, charMeta: {}, weaponDesc: {}, srChars: {}, srArtifact: { sets: {} }, srArti: null }
const state = { game: 'gs', diag: { tries: [] }, uid: '', entries: [], selected: null, zoom: 1, frameH: 1200, tpl: null, tplProfile: null, tplDmg: null, view: 'native', busy: false, enemyLv: 103, enemyRes: 10, fetchedAt: 0, player: null, proxyTip: '' }

/* ---------------- 星铁（sr） ---------------- */
// mihomo 的遗器词条 type 带 Base 后缀，两种写法都要覆盖，漏一个整件遗器会被跳过
const SR_PROP = {
  HPDelta: 'hpPlus', HPAddedRatio: 'hp',
  AttackDelta: 'atkPlus', AttackAddedRatio: 'atk',
  DefenceDelta: 'defPlus', DefenceAddedRatio: 'def',
  SpeedDelta: 'speed', CriticalChance: 'cpct', CriticalDamage: 'cdmg',
  CriticalChanceBase: 'cpct', CriticalDamageBase: 'cdmg',
  SPRatioBase: 'recharge', StatusProbability: 'effPct', StatusResistance: 'effDef',
  StatusProbabilityBase: 'effPct', StatusResistanceBase: 'effDef',
  BreakDamageAddedRatioBase: 'stance', HealRatioBase: 'heal',
  BreakDamageAddedRatio: 'stance',
  PhysicalAddedRatio: 'dmg', FireAddedRatio: 'dmg', IceAddedRatio: 'dmg',
  ThunderAddedRatio: 'dmg', WindAddedRatio: 'dmg', QuantumAddedRatio: 'dmg', ImaginaryAddedRatio: 'dmg'
}
// 星铁这边没有「元素/武器类型」这套原神常量，用名字直接当显示值
const SR_ELEMS = ['物理', '火', '冰', '雷', '风', '量子', '虚数']
const SR_PATHS = ['毁灭', '巡猎', '智识', '同谐', '虚无', '存护', '丰饶', '记忆']

function charsOf () { return state.game === 'sr' ? DATA.srChars : DATA.chars }
function setsOf (game = state.game) { return game === 'sr' ? DATA.srArtifact.sets : DATA.artifact.sets }
function faceOf (name, game = state.game) {
  return game === 'sr'
    ? `assets/meta-sr/character/${name}/imgs/face.webp`
    : `assets/meta-gs/character/${name}/imgs/face.webp`
}

/* ---------------- 启动 ---------------- */
async function boot () {
  try {
    const [chars, artifact, arti, weapons, artiSetId, charMeta, weaponDesc, srChars, srArtifact, srArti] = await Promise.all([
      fetch('data/chars.json').then((r) => r.json()),
      fetch('data/artifact.json').then((r) => r.json()),
      fetch('data/arti-meta.json').then((r) => r.json()),
      fetch('data/weapons.json').then((r) => r.json()).catch(() => ({})),
      fetch('data/arti-setid.json').then((r) => r.json()).catch(() => ({})),
      fetch('data/char-meta.json').then((r) => r.json()).catch(() => ({})),
      fetch('data/weapon-desc.json').then((r) => r.json()).catch(() => ({})),
      fetch('data/sr-chars.json').then((r) => r.json()).catch(() => ({})),
      fetch('data/sr-artifact.json').then((r) => r.json()).catch(() => ({ sets: {} })),
      fetch('data/sr-arti-meta.json').then((r) => r.json()).catch(() => null)
    ])
    Object.assign(DATA, { chars, artifact, arti, weapons, artiSetId, charMeta, weaponDesc, srChars, srArtifact, srArti })
    // miao-core 打包时把元数据抽成了外部注入（原神 + 星铁都在这里），不注入星铁评分会报 undefined
    globalThis.__MIAO_DATA__ = { arti, artifact, srArti, srArtifact }
    state.tpl = await loadTemplate()
    state.tplProfile = await loadProfileTemplate()
    // 伤害面板 = 综合面板去掉圣遗物卡片、保留总分与词条统计，下面是伤害表 + Buff 列表
    state.tplDmg = await loadProfileTemplate('assets/character/profile-dmg.html')
    buildManualForms()
    bindEvent()
    updateCodexFilters()
    renderCodex()
    layoutFrame()
    window.__appReady = true
    window.dispatchEvent(new Event('app:ready'))
    if (!$('#uid-input')) return
    const preset = ($('#uid-input').value || '').trim()
    if (/^\d{9}$/.test(preset)) queryUid(preset).catch(() => {})
  } catch (e) {
    console.error(e)
    setStatus('err', '初始化失败')
    toast('初始化失败：' + e.message, true)
  }
}

/* ---------------- 模板 ---------------- */
async function loadTemplate () {
  const [layout, tpl] = await Promise.all([
    fetch('assets/common/layout/elem.html').then((r) => r.text()),
    fetch('assets/character/artis-mark.html').then((r) => r.text())
  ])
  const cssStart = tpl.indexOf("{{block 'css'}}")
  const cssEnd = tpl.indexOf('{{/block}}', cssStart)
  const css = tpl.slice(cssStart + "{{block 'css'}}".length, cssEnd)
  const mainStart = tpl.indexOf("{{block 'main'}}")
  const mainEnd = tpl.lastIndexOf('{{/block}}')
  const main = tpl.slice(mainStart + "{{block 'main'}}".length, mainEnd)
  return layout
    .replace(/\{\{block 'css'\}\}[\s\S]*?\{\{\/block\}\}/, css)
    .replace("{{block 'main'}}{{/block}}", main)
}

async function loadProfileTemplate (file) {
  const [layout, tpl] = await Promise.all([
    fetch('assets/common/layout/elem.html').then((r) => r.text()),
    fetch(file || 'assets/character/profile-detail.html').then((r) => r.text())
  ])
  const cssStart = tpl.indexOf("{{block 'css'}}")
  const cssEnd = tpl.indexOf('{{/block}}', cssStart)
  const css = tpl.slice(cssStart + "{{block 'css'}}".length, cssEnd)
  const mainStart = tpl.indexOf("{{block 'main'}}")
  const mainEnd = tpl.lastIndexOf('{{/block}}')
  const main = tpl.slice(mainStart + "{{block 'main'}}".length, mainEnd)
  return layout
    .replace(/\{\{block 'css'\}\}[\s\S]*?\{\{\/block\}\}/, css)
    .replace("{{block 'main'}}{{/block}}", main)
}

/* ---------------- 状态与提示 ---------------- */
function setStatus (kind, text) {
  const dot = $('#status-dot')
  if (dot) dot.className = 'status-dot' + (kind ? ' ' + kind : '')
  const st = $('#uid-status')
  if (st) st.textContent = text
  if (typeof window.__uiStatus === 'function') window.__uiStatus(kind, text)
}
function toast (msg, isErr = false) {
  if (typeof window.__uiToast === 'function') { window.__uiToast(msg, isErr); return }
  const el = $('#toast')
  if (!el) return
  el.textContent = msg
  el.className = 'toast show' + (isErr ? ' err' : '')
  clearTimeout(el._t)
  el._t = setTimeout(() => { el.className = 'toast' + (isErr ? ' err' : '') }, 2800)
}

/* ---------------- UID 查询 ---------------- */
function buildProxyUrl (tpl, uid) {
  let v = String(tpl || '').trim()
  if (!v) return ''
  if (v.includes('{uid}')) return v.replace(/\{uid\}/g, uid)
  if (v.includes('@uid')) return v.replace(/@uid/g, uid)
  // 没写占位符：已有 uid= 参数就替换，否则在末尾补一个
  if (/([?&])uid=/.test(v)) return v.replace(/([?&])uid=[^&]*/, `$1uid=${uid}`)
  return v + (v.includes('?') ? '&' : '?') + 'uid=' + uid
}

function proxyUrls (uid) {
  const enka = `https://enka.network/api/uid/${uid}`
  // 同源接口优先，任何人填 UID 直接查，不需要配代理
  return [
    `api/enka?uid=${uid}`,
    enka,
    `https://api.allorigins.win/raw?url=${encodeURIComponent(enka)}`,
    `https://api.codetabs.com/v1/proxy?quest=${encodeURIComponent(enka)}`
  ]
}

function customProxy () {
  try {
    const q = new URLSearchParams(location.search).get('proxy')
    if (q) { localStorage.setItem('enkaProxy', q); return q }
    return localStorage.getItem('enkaProxy') || ''
  } catch (e) { return '' }
}

async function fetchEnka (uid) {
  for (const url of proxyUrls(uid)) {
    const t0 = Date.now()
    try {
      const ctrl = new AbortController()
      const timer = setTimeout(() => ctrl.abort(), 15000)
      const res = await fetch(url, { signal: ctrl.signal, cache: 'no-store' })
      clearTimeout(timer)
      if (!res.ok) { state.diag.tries.push({ url, status: res.status, ms: Date.now() - t0 }); continue }
      const json = await res.json()
      const ok = !!(json && (json.avatarInfoList || json.playerInfo))
      state.diag.tries.push({ url, status: res.status, ok, keys: Object.keys(json || {}).slice(0, 6), ms: Date.now() - t0 })
      if (ok) return json
    } catch (e) {
      state.diag.tries.push({ url, err: String((e && e.message) || e), ms: Date.now() - t0 })
    }
  }
  throw new Error('接口不可达')
}

async function queryUid (uid = ($('#uid-input').value || '').trim()) {
  if (!/^\d{9}$/.test(uid)) {
    toast('请输入 9 位 UID', true)
    return
  }
  if (state.busy) return
  state.diag = { tries: [] }
  state.busy = true
  const btn = $('#btn-query')
  btn.disabled = true
  btn.textContent = '查询中'
  setStatus('busy', '正在拉取面板…')
  try {
    const isSr = state.game === 'sr'
    const payload = isSr ? await fetchSr(uid) : await fetchEnka(uid)
    // 先记住 uid：后面 parsePlayer -> scoreEntry 拼 lolomi 伤害图链接时要用到
    state.uid = uid
    const parsed = isSr ? parseSr(payload) : parsePlayer(payload)
      state.nickname = parsed.nickname || ''
    state.player = parsed.player || null
    state.level = parsed.level || ''
    if (!parsed.entries.length) {
      setStatus('err', '没有可读角色')
      toast('该 UID 没有公开角色详情，请在游戏内开启「显示角色详情」', true)
      return
    }
    state.uid = uid
    state.fetchedAt = Date.now()
    state.diag.entries = parsed.entries.length
    state.diag.nickname = parsed.nickname
    state.diag.hasPlayer = !!parsed.player
    state.entries = parsed.entries
    state.selected = parsed.entries[0].char.name
    setStatus('ok', `${parsed.nickname || '旅行者'} · Lv.${parsed.level || '?'} · ${parsed.entries.length} 角色`)
    renderRoster()
    renderMyRoster()
    selectEntry(state.selected)
  } catch (e) {
    state.diag.error = String((e && e.message) || e)
    setStatus('err', '接口不可达')
    toast('拉取失败：接口暂时不可达，可稍后重试', true)
  } finally {
    state.busy = false
    btn.disabled = false
    btn.textContent = '查询'
  }
}

function parsePlayer (payload) {
  const pi = payload.playerInfo || {}
  const nickname = pi.nickname
  const level = pi.level
  const entries = []
  ;(payload.avatarInfoList || []).forEach((av) => {
    const e = parseAvatar(av)
    if (e) { e.uid = payload.uid || ''; entries.push(e) }
  })
  entries.forEach(scoreEntry)
  entries.sort((a, b) => (b.total || 0) - (a.total || 0))
  const player = {
    game: 'gs',
    uid: payload.uid || '',
    region: payload.region || '',
    nickname: nickname || '',
    level: level || 0,
    worldLevel: pi.worldLevel || 0,
    sign: pi.signature || '',
    achv: pi.finishAchievementNum || 0,
    tower: pi.towerFloorIndex ? (pi.towerFloorIndex + '-' + (pi.towerLevelIndex || 0)) : '',
    chars: entries.length
  }
  return { nickname, level, entries, player }
}

function parseAvatar (av) {
  const id = String(av.avatarId)
  const info = DATA.chars[id]
  if (!info) return null
  const prop = av.propMap || {}
  const entry = {
    char: info,
    level: Number((prop['4001'] && prop['4001'].val) || 90),
    // 命座数 = 已解锁命座列表长度；propMap['1002'] 是「突破等级」(0-6)，不是命座，
    // 之前误用它会把所有人当成满命，伤害表和命座 buff 全错。
    cons: (av.talentIdList || []).length,
    mastery: Number((av.fightPropMap && av.fightPropMap['28']) || 0),
    skillDepotId: Number(av.skillDepotId || 0),
    fightPropMap: av.fightPropMap || {},
    skillLevelMap: av.skillLevelMap || {},
    talentIdList: av.talentIdList || [],
    weapon: { name: '', affix: 1 },
    artis: {},
    source: 'enka'
  }
  ;(av.equipList || []).forEach((eq) => {
    const flat = eq.flat || {}
    if (flat.itemType === 'ITEM_RELIQUARY') {
      const relic = parseRelic(eq)
      if (relic) entry.artis[relic.idx] = relic
    } else if (flat.itemType === 'ITEM_WEAPON') {
      const w = DATA.weapons[eq.itemId]
      const affixMap = (eq.weapon && eq.weapon.affixMap) || {}
      const refine = Math.max(0, ...Object.values(affixMap), 0) + 1
      const wStats = flat.weaponStats || []
      entry.weapon = {
        name: (w && w.name) || '',
        type: (w && w.type) || info.weapon || '',
        star: (w && w.star) || flat.rankLevel || 4,
        affix: Math.min(5, refine),
        level: Number((eq.weapon && eq.weapon.level) || 90),
        weaponStats: wStats
      }
    }
  })
  return entry
}

function parseRelic (eq) {
  const flat = eq.flat || {}
  const idx = EQUIP_POS[flat.equipType]
  if (!idx) return null
  const set = DATA.artiSetId[String(flat.setId)]
  if (!set) return null
  const mainStat = flat.reliquaryMainstat || {}
  const mainKey = PROP_MAP[mainStat.mainPropId]
  if (!mainKey) return null
  // 副词条按 key 合并：value 累加，upNum = 该词条出现（强化）次数，
  // eff = 等效词条数（每个数值 / attrMap 里该词条单次平均值），
  // miao 的 ArtisMark 用 eff 渲染词条那个小方块；不填就全是 '-'。
  const am = (DATA.arti && DATA.arti.attrMap) || {}
  const agg = new Map()
  for (const s of (flat.reliquarySubstats || [])) {
    const key = PROP_MAP[s.appendPropId]
    const val = Number(s.statValue) || 0
    if (!key || !(val > 0)) continue
    const cur = agg.get(key) || { key, value: 0, upNum: 0, eff: 0 }
    cur.value += val
    cur.upNum += 1
    const base = am[key] && am[key].value
    if (base) cur.eff += val / base
    agg.set(key, cur)
  }
  const attrs = [...agg.values()]
  return {
    idx,
    set,
    name: (DATA.artifact.sets[set] && DATA.artifact.sets[set].idxs && DATA.artifact.sets[set].idxs[idx]) || `${set}·${POSITIONS[idx - 1].name}`,
    level: Math.max(0, ((eq.reliquary && eq.reliquary.level) || 21) - 1),
    star: flat.rankLevel || 5,
    main: { key: mainKey, value: Number(mainStat.statValue) || MAIN_VALUE[mainKey] || 0 },
    attrs
  }
}

/* ---------------- 评分（miao-plugin 算法） ---------------- */
/* ---------------- 星铁：拉取与解析 ---------------- */
async function fetchSr (uid) {
  const custom = buildProxyUrl(customProxy() || '', uid)
  const urls = [
    `api/mihomo?uid=${uid}`,
    custom ? custom + (custom.includes('?') ? '&' : '?') + 'game=sr' : '',
    `https://api.mihomo.me/sr_info_parsed/${uid}?lang=chs`
  ].filter(Boolean)
  for (const url of urls) {
    const t0 = Date.now()
    try {
      const ctrl = new AbortController()
      const timer = setTimeout(() => ctrl.abort(), 25000)
      const res = await fetch(url, { signal: ctrl.signal, cache: 'no-store' })
      clearTimeout(timer)
      if (!res.ok) { state.diag.tries.push({ url, status: res.status, ms: Date.now() - t0 }); continue }
      const json = await res.json()
      const ok = !!(json && (json.player || json.characters))
      state.diag.tries.push({ url, status: res.status, ok, keys: Object.keys(json || {}).slice(0, 6), ms: Date.now() - t0 })
      if (ok) return json
    } catch (e) {
      state.diag.tries.push({ url, err: String((e && e.message) || e), ms: Date.now() - t0 })
    }
  }
  throw new Error('接口不可达')
}

// mihomo 的百分比字段 value 是小数（0.0648），要 ×100 才和 miao 的口径一致
function parseSrNum (v, isPct) {
  const n = Number(v) || 0
  return isPct ? +(n * 100).toFixed(1) : +(n).toFixed(1)
}

function parseSrChar (c) {
  const info = DATA.srChars[String(c.id)]
  if (!info) return null
  const entry = {
    game: 'sr', char: info,
    level: Number(c.level) || 80,
    cons: Number(c.rank) || 0,
    mastery: 0,
    weapon: {
      name: (c.light_cone && c.light_cone.name) || '',
      affix: Number(c.light_cone && c.light_cone.rank) || 1
    },
    artis: {},
    source: 'mihomo',
    raw: c
  }
  ;(c.relics || []).forEach((r) => {
    const idx = Number(r.type)
    if (!idx) return
    const set = r.set_name
    const mainAffix = r.main_affix || {}
    const mainKey = SR_PROP[mainAffix.type]
    if (!set || !mainKey) return
    const setInfo = DATA.srArtifact.sets[set]
    entry.artis[idx] = {
      idx, set, game: 'sr',
      name: (setInfo && setInfo.idxs && setInfo.idxs[idx]) || r.name || `${set}·${idx}`,
      level: Number(r.level) || 15,
      star: Number(r.rarity) || 5,
      main: { key: mainKey, value: parseSrNum(mainAffix.value, mainAffix.percent) },
      attrs: (r.sub_affix || []).map((x) => ({
        key: SR_PROP[x.type],
        value: parseSrNum(x.value, x.percent)
      })).filter((a) => a.key && a.value > 0)
    }
  })
  return entry
}

function parseSr (payload) {
  const p = payload.player || {}
  const entries = (payload.characters || []).map(parseSrChar).filter(Boolean)
  entries.forEach(scoreEntry)
  entries.sort((a, b) => (b.total || 0) - (a.total || 0))
  const sp = p.space_info || {}
  const mem = sp.memory_data || {}
  const player = {
    game: 'sr',
    uid: p.uid || '',
    region: '',
    nickname: p.nickname || '',
    level: p.level || 0,
    worldLevel: p.world_level || 0,
    sign: p.signature || '',
    achv: sp.achievement_count || 0,
    tower: mem.chaos_level ? (mem.chaos_level + '·' + (mem.chaos_star_count || 0) + '★') : '',
    chars: sp.avatar_count || entries.length
  }
  return { nickname: p.nickname, level: p.level, entries, player }
}

// 星铁的面板对象（给 artis-mark 的 sr 分支用）：6 件遗器、光锥、不跑原神那套属性汇总
function buildProfileSr (e) {
  const c = e.char
  const raw = e.raw || {}
  const SR_ATTR = { hp: 'hp', atk: 'atk', def: 'def', spd: 'speed', crit_rate: 'cpct',
    crit_dmg: 'cdmg', break_damage: 'dmg', effect_hit: 'effPct', effect_res: 'effDef', heal_scaling: 'heal' }
  const attr = {}
  ;(raw.attributes || []).forEach((x) => {
    const k = SR_ATTR[x.field]
    if (!k) return
    const v = x.display || String(x.value || '')
    attr[k] = v
    attr[k + 'Base'] = v
    attr[k + 'Plus'] = ''
  })
  // 技能图标走同源 sricon 代理，缺图也不会报错
  const icon = (p) => {
    if (!p) return ''
    // 行迹小节点（IconBreakUp/IconSpeed…）上游放在 icon/property/，mihomo 里写的是 icon/skill/
    const q = /(^|\/)Icon[A-Za-z]+\.png$/.test(p) ? p.replace(/^icon\/skill\//, 'icon/property/') : p
    return '../api/sricon?p=' + encodeURIComponent(q)
  }
  const SKILL_KEY = { Normal: 'a', BPSkill: 'e', Ultra: 'q', Ultimate: 'q', Talent: 't', MemoSkill: 'me', MemoTalent: 'mt' }
  const talent = {}
  const imgs = { splash: '' }
  ;(raw.skills || []).forEach((sk) => {
    const k = SKILL_KEY[sk.type]
    if (!k) return
    // 同一个类型可能出现多次（强化普攻/强化战技，等级是 0），按等级最高的那条为准
    const old = talent[k]
    if (old && old.level > (sk.level || 0)) return
    talent[k] = { level: sk.level, original: sk.level, max: sk.max_level }
    imgs[k] = icon(sk.icon)
  })
  ;(raw.rank_icons || []).forEach((p, i) => { imgs['cons' + (i + 1)] = icon(p) })
  // 行迹：skill_trees 前 4 条是大招/战技/普攻/天赋本体，第 5 条秘技，6~8 额外能力各带 3 个属性小节点
  const trees = raw.skill_trees || []
  const treeData = []
  if (trees[4]) treeData.push({ type: 'talent', img: icon(trees[4].icon), value: trees[4].level })
  const byParent = {}
  trees.forEach((t) => { if (t.parent) (byParent[t.parent] = byParent[t.parent] || []).push(t) })
  const walk = (t) => [t].concat((byParent[t.id] || []).flatMap(walk))
  trees.slice(5, 8).forEach((t) => {
    treeData.push(walk(t).map((x) => ({ img: icon(x.icon), value: x.level })))
  })
  // 模板里统一由 _imgUrl() 补 assets/ 前缀，这里不能再带；名字保持原文，
  // 由 buildViewHtml 那一步按路径分段做一次编码（预先编码会被二次编码成 %25…）
  const splash = (state.game === 'sr' ? 'meta-sr/' : 'meta-gs/') + 'character/' + c.name + '/imgs/splash.webp'
  imgs.splash = splash
  const lc = raw.light_cone || {}
  const weapon = {
    name: lc.name || (e.weapon && e.weapon.name) || '',
    sName: lc.name || '',
    level: lc.level || 80,
    affix: lc.rank || (e.weapon && e.weapon.affix) || 1,
    star: lc.rarity || 5,
    img: icon(lc.preview || lc.icon),
    splash: icon(lc.preview),
    desc: { desc: (lc.desc || '') },
    attrs: (() => {
      const m = {}
      ;(lc.attributes || []).forEach((x) => { if (m[x.field] === undefined) m[x.field] = x.display })
      return { hp: m.hp || '', atk: m.atk || '', def: m.def || '' }
    })()
  }
  const char = {
    id: c.id, name: c.name, abbr: c.abbr || c.name, star: c.star, elem: c.elem,
    weapon: e.weapon && e.weapon.name, game: 'sr', isGs: false, isSr: true,
    isTraveler: false, path: c.weapon || '',
    baseAttr: { hp: 1200, atk: 600, def: 500 },
    getArtisCfg () { return (MiaoCore.rulesSr && MiaoCore.rulesSr[c.name]) || false },
    displayName: c.name
  }
  const artisMap = e.artis
  const artis = {
    artis: artisMap, isGs: false, isSr: true,
    forEach (fn) { for (let i = 1; i <= 6; i++) if (artisMap[i] && artisMap[i].name) fn(artisMap[i], i) },
    getAllAttr () {
      const sum = {}
      const order = []
      for (let i = 1; i <= 6; i++) {
        const x = artisMap[i]
        if (!x || !x.attrs) continue
        x.attrs.forEach((v) => {
          if (!v.key) return
          if (!sum[v.key]) { sum[v.key] = 0; order.push(v.key) }
          sum[v.key] += Number(v.value) || 0
        })
      }
      let attrCfg = null
      try { attrCfg = MiaoCore.ArtisMarkCfg.getCfg(artis._profile).attrs || null } catch (e) {}
      const ret = order.map((key) => MiaoCore.ArtisMark.formatArti({ key, value: sum[key] }, attrCfg, false, 'sr'))
        .filter((x) => x && x.key && x.value)
      ret.sort((x, y) => (Number(y._mark) || 0) - (Number(x._mark) || 0))
      return ret
    },
    getSetData () {
      const setCount = {}
      Object.values(artisMap).forEach((x) => { if (x && x.set) setCount[x.set] = (setCount[x.set] || 0) + 1 })
      const sets = {}
      const names = []
      const imgs2 = []
      const abbrs = []
      const abbrs2 = []
      for (const set in setCount) {
        if (setCount[set] < 2) continue
        const count = setCount[set] >= 4 ? 4 : 2
        sets[set] = count
        const cfg = DATA.srArtifact.sets[set]
        names.push(set)
        abbrs.push((cfg && cfg.abbr) || set)
        imgs2.push(icon((cfg && cfg.icon) || ''))
        abbrs2.push((cfg && cfg.abbr) || set)
      }
      return { sets, names, imgs: imgs2, abbrs, abbrs2, star: 5 }
    }
  }
  const profile = {
    isProfile: true, game: 'sr', isGs: false, isSr: true, id: c.id, name: c.name,
    uid: state.uid, elem: c.elem, path: c.weapon || '', costumeSplash: splash,
    level: e.level, cons: e.cons, exCons: false,
    char, weapon, attr, talent,
    imgs, treeData, hsr_paths: c.weapon || '',
    artis, displayName: c.name, costume: '', costumeSplash: '',
    hasData: true
  }
  profile.getArtisMark = () => MiaoCore.ArtisMark.getMarkDetail(profile, true)
  artis._profile = profile
  return profile
}

function buildProfile (e) {
  const c = e.char
  const char = {
    id: c.id,
    name: c.name,
    abbr: c.abbr || c.name,
    star: c.star,
    elem: c.elem,
    weapon: c.weapon,
    game: 'gs',
    isGs: true,
    isSr: false,
    isTraveler: ['旅行者', '空', '荧'].includes(c.name),
    baseAttr: { hp: 15000, atk: 240, def: 750 },
    getArtisCfg () { return MiaoCore.rulesGs[c.name] || false },
    displayName: c.name
  }
  const artisMap = e.artis
  const artis = {
    artis: artisMap,
    isGs: true,
    forEach (fn) {
      for (let i = 1; i <= 5; i++) if (artisMap[i] && artisMap[i].name) fn(artisMap[i], i)
    },
    getSetData () {
      const setCount = {}
      const setStars = {}
      Object.values(artisMap).forEach((a) => {
        if (!a || !a.set) return
        setCount[a.set] = (setCount[a.set] || 0) + 1
        setStars[a.set] = Math.max(setStars[a.set] || 0, Number(a.star) || 5)
      })
      const sets = {}
      const names = []
      const imgs = []
      const abbrs = []
      const abbrs2 = []
      let star = 0
      for (const set in setCount) {
        if (setCount[set] >= 2) {
          const count = setCount[set] >= 4 ? 4 : 2
          sets[set] = count
          const s = DATA.artifact.sets[set]
          const abbr = (s && s.abbr) || set
          names.push(set)
          imgs.push(`assets/meta-gs/artifact/imgs/${set}/1.webp`)
          star = Math.max(star, setStars[set] || 5)
          abbrs.push(abbr + count)
          abbrs2.push(set + count)
        }
      }
      return {
        sets, names, imgs, star,
        abbrs: [...abbrs, ...abbrs2],
        name: (abbrs.length > 1 || (abbrs2[0] || '').length > 7) ? abbrs.slice(0, 2).join('+') : abbrs2[0],
        sName: abbrs.slice(0, 2).join('+')
      }
    },
    is (check) {
      const sets = artis.getSetData().abbrs || []
      return check.split(',').some((s) => sets.includes(s))
    },
    hasArtis () { return Object.keys(artisMap).length > 0 },
    // 汇总所有圣遗物副词条（按 key 累加），供综合面板右侧「词条统计」使用
    getAllAttr () {
      const sum = {}
      const order = []
      for (let i = 1; i <= 5; i++) {
        const a = artisMap[i]
        if (!a || !a.attrs) continue
        a.attrs.forEach((s) => {
          if (!s.key) return
          if (!sum[s.key]) { sum[s.key] = 0; order.push(s.key) }
          sum[s.key] += Number(s.value) || 0
        })
      }
      // 按加权分从高到低排序，重要的词条跑前面
      let attrCfg = null
      try { attrCfg = MiaoCore.ArtisMarkCfg.getCfg(artis._profile).attrs || null } catch (e) { /* ignore */ }
      const ret = order.map((key) => MiaoCore.ArtisMark.formatArti({ key, value: sum[key] }, attrCfg, false, 'gs'))
        .filter((x) => x && x.key && x.value)
      // 按加权分从高到低排序，重要的词条跑前面
      ret.sort((x, y) => (Number(y._mark) || 0) - (Number(x._mark) || 0))
      return ret
    }
  }
  const profile = {
    isProfile: true, isGs: true, game: 'gs',
    uid: state.uid, elem: c.elem,
    level: e.level, cons: e.cons, exCons: false,
    char, weapon: e.weapon || { name: '', affix: 1 },
    attr: { mastery: e.mastery || 0 },
    artis,
    displayName: c.name,
    name: c.name,
    abbr: c.abbr || c.name,
    costume: '',
    costumeSplash: `meta-gs/character/${c.name}/imgs/splash.webp`,
    imgs: { splash: `meta-gs/character/${c.name}/imgs/splash.webp` },
    hasData: true
  }
  profile.getArtisMark = () => MiaoCore.ArtisMark.getMarkDetail(profile, true)
  artis._profile = profile
  return profile
}

function buildProfileExtras (e, profile) {
  const c = e.char
  const fp = e.fightPropMap || {}
  const num = (k, d = 0) => { const v = Number(fp[k]); return isFinite(v) ? v : d }
  const pct = (v) => (v * 100).toFixed(1) + '%'
  const int = (v) => Math.round(v).toLocaleString('en-US')
  // 本套数据：1/4/7 = 基础生命/攻击/防御，2000/2001/2002 = 最终值
  // 兼容标准 Enka：无 2000 时退回 4/5/6 作为最终值
  const elemKeyMap = { pyro: '40', electro: '41', hydro: '42', dendro: '43', anemo: '44', geo: '45', cryo: '46' }
  const hasFinal = fp['2000'] != null
  const hpFinal = hasFinal ? num('2000') : num('4')
  const atkFinal = hasFinal ? num('2001') : num('5')
  const defFinal = hasFinal ? num('2002') : num('6')
  const hpBase = num('1') || num('2000')
  const atkBase = num('4') || num('2001')
  const defBase = num('7') || num('2002')
  const elemPct = num(elemKeyMap[c.elem] || '40')
  const attr = {
    hp: { v: int(hpFinal), base: int(hpBase), plus: int(Math.max(0, hpFinal - hpBase)) },
    atk: { v: int(atkFinal), base: int(atkBase), plus: int(Math.max(0, atkFinal - atkBase)) },
    def: { v: int(defFinal), base: int(defBase), plus: int(Math.max(0, defFinal - defBase)) },
    mastery: { v: int(num('28')), base: '0', plus: int(num('28')) },
    cpct: { v: pct(num('20')), base: '5.0%', plus: pct(Math.max(0, num('20') - 0.05)) },
    cdmg: { v: pct(num('22')), base: '50.0%', plus: pct(Math.max(0, num('22') - 0.5)) },
    recharge: { v: pct(num('23')), base: '100.0%', plus: pct(Math.max(0, num('23') - 1)) },
    dmg: { v: pct(elemPct), base: '0.0%', plus: pct(elemPct) }
  }
  profile.attr = { mastery: e.mastery || 0 }
  for (const k in attr) {
    profile.attr[k] = attr[k].v
    profile.attr[k + 'Base'] = attr[k].base
    profile.attr[k + 'Plus'] = attr[k].plus
  }
  // 天赋图标 + 等级：用 talentId 映射 skillLevelMap，用 talentCons 决定 e/q 图标
  const cm = DATA.charMeta[c.name] || {}
  const talentId = cm.talentId || {}
  const talentCons = cm.talentCons || {}
  const lvByType = { a: 1, e: 1, q: 1 }
  for (const sid in talentId) {
    const t = talentId[sid]
    const lv = Number(e.skillLevelMap && e.skillLevelMap[sid])
    if (t && lv) lvByType[t] = lv
  }
  const imgDir = `meta-gs/character/${c.name}/icons/`
  const talentImg = (type, fallback) => {
    const cons = Number(talentCons[type]) || 0
    if (cons > 0) return `${imgDir}cons-${cons}.webp`
    return `${imgDir}${fallback}`
  }
  profile.imgs = Object.assign({}, profile.imgs, {
    a: 'common/item/atk-' + (c.weapon || 'sword') + '.webp',
    e: talentImg('e', 'talent-e.webp'),
    q: talentImg('q', 'talent-q.webp')
  })
  for (let i = 1; i <= 6; i++) profile.imgs['cons' + i] = `${imgDir}cons-${i}.webp`
  profile.talent = {
    a: { level: lvByType.a, original: lvByType.a },
    e: { level: lvByType.e, original: lvByType.e },
    q: { level: lvByType.q, original: lvByType.q }
  }
  // 武器：图标 + 主词条（对照 miao-profile 的 weapon.attrs 键名）
  const w = e.weapon || {}
  const wIcon = w.name ? `meta-gs/weapon/${w.type}/${w.name}/icon.webp` : ''
  const WKEY = {
    FIGHT_PROP_BASE_ATTACK: 'atkBase',
    FIGHT_PROP_ATTACK_PERCENT: 'atkPct', FIGHT_PROP_HP_PERCENT: 'hpPct', FIGHT_PROP_DEFENSE_PERCENT: 'defPct',
    FIGHT_PROP_ATTACK: 'atk', FIGHT_PROP_HP: 'hp', FIGHT_PROP_DEFENSE: 'def',
    FIGHT_PROP_ELEMENT_MASTERY: 'mastery', FIGHT_PROP_CHARGE_EFFICIENCY: 'recharge',
    FIGHT_PROP_CRITICAL: 'cpct', FIGHT_PROP_CRITICAL_HURT: 'cdmg',
    FIGHT_PROP_HEAL_ADD: 'heal', FIGHT_PROP_PHYSICAL_ADD_HURT: 'phy',
    FIGHT_PROP_FIRE_ADD_HURT: 'dmg', FIGHT_PROP_WATER_ADD_HURT: 'dmg',
    FIGHT_PROP_WIND_ADD_HURT: 'dmg', FIGHT_PROP_ELEC_ADD_HURT: 'dmg',
    FIGHT_PROP_GRASS_ADD_HURT: 'dmg', FIGHT_PROP_ICE_ADD_HURT: 'dmg', FIGHT_PROP_ROCK_ADD_HURT: 'dmg'
  }
  const PCT_W = { atkPct: 1, hpPct: 1, defPct: 1, cpct: 1, cdmg: 1, recharge: 1, heal: 1, phy: 1, dmg: 1 }
  const wattrs = {}
  ;(w.weaponStats || []).forEach((s) => {
    const k = WKEY[s.appendPropId]
    if (!k) return
    const v = Number(s.statValue) || 0
    wattrs[k] = PCT_W[k] ? (v).toFixed(1) + '%' : int(v)
  })
  if (!wattrs.atkBase) wattrs.atkBase = ''
  // 武器简介（来自 data/weapon-desc.json）：一句话描述 + 技能名 + 技能文案
  const wDesc = (DATA.weaponDesc || {})[w.name] || null
  profile.weapon = Object.assign({}, profile.weapon, {
    name: w.name || '',
    sName: w.name || '',
    img: wIcon,
    splash: wIcon,
    star: w.star || 4,
    leve: w.level || 90,
    level: w.level || 90,
    affix: w.affix || 1,
    attrs: wattrs,
    desc: wDesc ? { desc: wDesc.desc || '', affixTitle: wDesc.affixTitle || '', affixText: wDesc.affixText || '' } : {}
  })
  // 伤害计算图：走同源的 api/lolomi 路由（lolomi.cn 只允许自家 Referer）
  const uid = String(state.uid || e.uid || '').trim()
  if (/^\d{9}$/.test(uid) && w.name) {
    e.dmgImage = `api/lolomi?uid=${uid}&char=${encodeURIComponent(c.name)}&view=` + encodeURIComponent('伤害')
  }
  return profile
}

function scoreEntry (e) {
  try {
    const isSr = e.game === 'sr'
    const profile = isSr ? buildProfileSr(e) : buildProfile(e)
    const cfg = MiaoCore.ArtisMarkCfg.getCfg(profile)
    const detail = profile.getArtisMark()
    // 词条统计（综合面板右侧）：汇总五件圣遗物副属性，补满 9 格保证排版整齐
    let allAttr = profile.artis.getAllAttr() || []
    allAttr = allAttr.slice(0, 9)
    for (let i = allAttr.length; i < 9; i++) allAttr[i] = {}
    detail.allAttr = allAttr
    // 词条统计的 value 是纯数字（"50.1"），模板直接拼 +{{value}}，
    // 百分号类词条（暴击率/爆伤/充能/大生命…）要补上 %，否则看着像漏了数字。
    // 元素伤害类词条 key 是 anemo/pyro…，格式统一按 dmg 配置走。
    const fmtAttr = (it) => {
      if (!it || !it.key || it.value == null) return it
      const am = (DATA.arti && DATA.arti.attrMap) || {}
      const cfg = am[it.key] || (/^(anemo|geo|electro|dendro|hydro|pyro|cryo|phy|physical)$/.test(it.key) ? am.dmg : null)
      if (cfg && cfg.format === 'pct' && !/%$/.test(String(it.value))) it.value = String(it.value) + '%'
      return it
    }
    allAttr.forEach(fmtAttr)
    // 词条统计行开头那个小方块也是 eff（等效词条数），由五件圣遗物副词条汇总，
    // 不填会全部显示 '-'；miao 展示时是 eff / 0.85，保留一位小数。
    const effMap = {}
    for (const pos in (e.artis || {})) {
      const a = e.artis[pos]
      for (const it of ((a && a.attrs) || [])) {
        const cur = effMap[it.key] || (effMap[it.key] = { eff: 0, upNum: 0 })
        cur.eff += it.eff || 0
        cur.upNum += it.upNum || 0
      }
    }
    allAttr.forEach((it) => {
      if (!it || !it.key || !effMap[it.key]) return
      it.upNum = effMap[it.key].upNum
      it.eff = (effMap[it.key].eff / 0.85).toFixed(1)
    })
    e.profile = profile
    if (!isSr) buildProfileExtras(e, profile)
    e.cfg = cfg
    e.detail = detail
    e.total = detail.mark
    e.grade = detail.markClass
    e.rule = cfg.classTitle
    e.items = detail.artis
  } catch (err) {
    console.warn('score fail', e.char.name, err)
    e.total = 0
    e.grade = '-'
    e.rule = '评分失败'
    e.detail = null
  }
}

/* ---------------- 列表与选择 ---------------- */
function renderRoster () {
  const list = $('#roster-list')
  const kw = ($('#roster-search').value || '').trim()
  const sort = $('#roster-sort').value
  let items = state.entries.slice()
  if (kw) items = items.filter((e) => e.char.name.includes(kw) || (e.char.abbr || '').includes(kw))
  if (sort === 'level') items.sort((a, b) => b.level - a.level)
  else if (sort === 'star') items.sort((a, b) => b.char.star - a.char.star || (b.total || 0) - (a.total || 0))
  else items.sort((a, b) => (b.total || 0) - (a.total || 0))
  $('#roster-count').textContent = state.entries.length
  list.innerHTML = items.map((e) => {
    const c = e.char
    const active = state.selected === c.name ? ' active' : ''
    return `<li class="roster-item${active}" data-name="${c.name}" tabindex="0">
      <img src="${faceOf(c.name, e.game || state.game)}" alt="" loading="lazy" onerror="this.style.visibility='hidden'">
      <div class="ri-main">
        <b>${c.name}</b>
        <small>Lv.${e.level} · ${(e.game || state.game) === 'sr' ? `${c.elem || ''} · ${c.weapon || ''}` : `${ELEM_CN[c.elem] || '多'} · ${WEAPON_CN[c.weapon] || ''}`}</small>
      </div>
      <span class="ri-grade g-${e.grade}">${e.grade}</span>
    </li>`
  }).join('')
  if (!items.length) {
    list.innerHTML = `<li class="empty">${state.entries.length ? '没有匹配的角色' : '先在上方输入 UID 查询'}</li>`
  }
  $$('.roster-item', list).forEach((li) => {
    li.addEventListener('click', () => selectEntry(li.dataset.name))
    li.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') selectEntry(li.dataset.name) })
  })
}

function renderMyRoster () {
  const table = $('#myroster-table')
  const tbody = table.querySelector('tbody')
  const empty = $('#roster-empty')
  $('#myroster-count').textContent = state.entries.length
  if (!state.entries.length) {
    empty.classList.remove('hidden')
    table.style.display = 'none'
    tbody.innerHTML = ''
    return
  }
  empty.classList.add('hidden')
  table.style.display = ''
  const rows = state.entries.slice().sort((a, b) => (b.total || 0) - (a.total || 0))
  tbody.innerHTML = rows.map((e) => {
    const items = (e.items ? [1, 2, 3, 4, 5, 6].map((i) => e.items[i]).filter(Boolean).map((x) => `${x.mark}${x.markClass}`) : []).join(' / ')
    const w = e.weapon && e.weapon.name ? `${e.weapon.name}${e.weapon.affix > 1 ? ` R${e.weapon.affix}` : ''}` : '—'
    return `<tr data-name="${e.char.name}">
      <td><div class="cell-char"><img src="${faceOf(e.char.name, e.game || state.game)}" alt="" loading="lazy" onerror="this.style.visibility='hidden'">${e.char.name}</div></td>
      <td>Lv.${e.level}</td><td>${e.cons}命</td><td>${w}</td>
      <td><b>${e.total}</b></td><td><span class="ri-grade g-${e.grade}">${e.grade}</span></td>
      <td class="cell-items">${items || '—'}</td>
    </tr>`
  }).join('')
  $$('tr[data-name]', tbody).forEach((tr) => {
    tr.style.cursor = 'pointer'
    tr.addEventListener('click', () => { viewTo('score'); selectEntry(tr.dataset.name) })
  })
}

function getEntry (name) {
  return state.entries.find((e) => e.char.name === name) || null
}

function selectEntry (name) {
  const e = getEntry(name)
  if (!e) return
  state.selected = name
  $$('.roster-item').forEach((li) => li.classList.toggle('active', li.dataset.name === name))
  $('#char-face').src = faceOf(e.char.name, e.game || state.game)
  $('#char-face').onerror = () => { $('#char-face').style.visibility = 'hidden' }
  $('#char-face').style.visibility = 'visible'
  $('#char-name').textContent = e.char.name
  const w = e.weapon && e.weapon.name ? `${e.weapon.name} R${e.weapon.affix}` : '武器未识别'
  $('#char-meta').textContent = `Lv.${e.level} · ${(e.game || state.game) === 'sr' ? `星魂${e.cons}` : `${e.cons}命`} · ${w}`
  $('#stat-total').textContent = e.total != null ? e.total : '—'
  const gradeEl = $('#stat-grade')
  gradeEl.textContent = e.grade || '—'
  gradeEl.className = 'grade-text grade-' + (e.grade || 'X')
  $('#stat-rule').textContent = e.rule || '—'
  renderScoreImage(e)
  if (typeof renderPanelCard === 'function' && !window.__shellOwnsCard) renderPanelCard(e)
  if (typeof window.__onPanel === 'function') window.__onPanel(e)
  // 伤害表：已算过的直接随上面这次渲染带出去；没算过的后台算好再补一次渲染
  if (!e.dmgCalc) {
    computeDmg(e).then((dmg) => {
      if (dmg && state.selected === name) renderCurrentView(e)
    })
  }
}

/* ---------------- 伤害计算引擎（miao 引擎，懒加载） ---------------- */
// js/miao-dmg.js 是 miao-plugin 的 DmgAttr/DmgCalc/DmgBuffs 打包件（含 129 角色
// calc + 天赋倍率表 + 武器/圣遗物 buff 表），gzip 后约 193KB。只在第一次要看
// 综合面板伤害表时才拉，不拖累首页。
let dmgEnginePromise = null
function ensureDmgEngine () {
  if (globalThis.MiaoDmg && globalThis.MiaoDmg.buildDmg) return Promise.resolve(globalThis.MiaoDmg)
  if (!dmgEnginePromise) {
    dmgEnginePromise = new Promise((resolve, reject) => {
      const s = document.createElement('script')
      s.src = 'js/miao-dmg.js'
      s.async = true
      s.onload = () => (globalThis.MiaoDmg && globalThis.MiaoDmg.buildDmg ? resolve(globalThis.MiaoDmg) : reject(new Error('伤害引擎未就绪')))
      s.onerror = () => { dmgEnginePromise = null; reject(new Error('伤害引擎加载失败')) }
      document.head.appendChild(s)
    })
  }
  return dmgEnginePromise
}

async function computeDmg (e) {
  // 星铁没这套伤害引擎（miao 的 DmgCalc 只有原神），直接跳过
  if (!e || state.game === 'sr' || e.game === 'sr') return null
  if (!e.profile || !e.char) return null
  const p = e.profile
  const enemyLv = +state.enemyLv || 103
  const enemyRes = state.enemyRes == null ? 10 : +state.enemyRes
  const setKeys = e.artis ? Object.keys(e.artis).map((k) => (e.artis[k] && e.artis[k].set) || '').join(',') : ''
  const key = JSON.stringify([e.char.name, e.skillDepotId, p.level, p.cons, p.weapon && p.weapon.name, p.weapon && p.weapon.affix, p.talent, p.attr, setKeys, enemyLv, enemyRes])
  if (e._dmgKey === key && e.dmgCalc) return e.dmgCalc
  let eng
  try { eng = await ensureDmgEngine() } catch (err) { console.warn(err); return null }
  // 旅行者按元素切计算模组（skillDepotId: 501风 502岩 503雷 504草 505水 506火 507冰）
  let charName = e.char.name
  if (/^(旅行者|空|荧)$/.test(charName)) {
    const TEL = { 501: 'anemo', 502: 'geo', 503: 'electro', 504: 'dendro', 505: 'hydro', 506: 'pyro', 507: 'cryo' }
    const tEl = TEL[+e.skillDepotId]
    if (!tEl) { e.dmgCalc = null; e._dmgKey = key; return null }
    charName = '旅行者/' + tEl
  }
  let res = null
  try {
    res = eng.buildDmg(p, {
      name: charName,
      elem: ELEM_CN[e.char.elem] || e.char.elem,
      weaponTypeName: WEAPON_CN[e.char.weapon] || ''
    }, { enemyLv, res: enemyRes })
  } catch (err) {
    console.warn('dmg calc fail', e.char.name, err)
    res = null
  }
  if (!res || !res.dmgData || !res.dmgData.length) { e.dmgCalc = null; e._dmgKey = key; return null }
  // 清洗伤害行：
  // ① dmg/avg 都不是有效数字的行（护盾量、提升值算不出来）直接丢掉，免得整行 undefined；
  // ② 只有 avg 的行（治疗量、基础伤害提升值这类非伤害量）把 dmg 置空，
  //    让模板走合并单元格只显示一个数，不在「暴击伤害」列留个 '-'；
  // ③ 提升值/加成/减抗这类本来是百分比的，没有单位就补 %。
  const numOf = (v) => (/^\s*-?[\d,.]+\s*%?\s*$/.test(String(v))) ? parseFloat(String(v).replace(/[,%]/g, '')) : NaN
  const rows = []
  for (const row of res.dmgData) {
    const dOk = !isNaN(numOf(row.dmg))
    const aOk = !isNaN(numOf(row.avg))
    if (!dOk && !aOk) continue
    let unit = row.unit || ''
    const title = String(row.title || '')
    if (!unit && /(提升值|加成|减抗|增伤|比例|效率|转化)/.test(title)) unit = '%'
    rows.push(dOk ? Object.assign({}, row, { unit }) : Object.assign({}, row, { dmg: '', unit }))
  }
  if (!rows.length) { e.dmgCalc = null; e._dmgKey = key; return null }
  e.dmgCalc = {
    dmgData: rows,
    enemyLv: res.enemyLv,
    enemyName: res.enemyName,
    enemyRes: state.enemyRes,
    createdBy: res.createdBy,
    // calcAttr 回来的 buff 文案；精通为 0 时那条「元素精通：蒸发伤害提高0.0%」没意义，滤掉
    buffs: (res.buffTitles || []).filter((t) => !/元素精通：[^，]*0\.0%/.test(t)),
    // 模板里 Buff 列表是两列，按第一个全角冒号拆成 [名称, 说明]
    dmgMsg: (res.buffTitles || []).filter((t) => !/元素精通：[^，]*0\.0%/.test(t)).map((t) => {
      const k = t.indexOf('：')
      return k > 0 ? [t.slice(0, k), t.slice(k + 1)] : [t, '']
    })
  }
  e._dmgKey = key
  return e.dmgCalc
}


/* ---------------- 面板渲染 ---------------- */
let rafId = 0

/* 单独产出某视图的完整 HTML（给新外壳 js/term.js 用，不碰老 DOM） */
function buildViewHtml (mode, e) {
  const isSr = state.game === 'sr'
  const isProfile = mode === 'profile'
  const isDmg = mode === 'dmg' && !isSr
  const tpl = isDmg ? state.tplDmg : (isProfile ? state.tplProfile : state.tpl)
  if (!tpl || !e || !e.detail) return null
  const p = e.profile || {}
  const data = {
      _res_path: 'assets/',
      _miao_path: 'assets/',
      _imgUrl: (img = '') => (/^[a-z][a-z0-9+.-]*:/i.test(img) ? img : `assets/${img}`),
      elem: e.char.elem,
      element: e.char.elem,
      mode: (isProfile || isDmg) ? 'profile' : 'default',
      game: state.game,
      uid: state.uid || '手动录入',
      splash: p.costumeSplash,
      imgs: p.imgs,
      data: p,
      attr: p.attr,
      weapon: p.weapon,
      talent: p.talent,
      costume: '',
      artisDetail: e.detail,
      artisKeyTitle: MiaoCore.ArtisMark.getKeyTitleMap(state.game),
      mark: (w) => (w > 0 ? (46.6 * w / 100).toFixed(1) : '-'),
      attrMap: isSr ? ((DATA.srArti && DATA.srArti.attrMap) || {}) : DATA.arti.attrMap,
      charCfg: e.cfg,
      dmgCalc: e.dmgCalc || {},
      dmgImage: e.dmgImage || '',
      sys: { scale: 'style="transform:scale(1.4545);transform-origin:0 0;width:660px"' },
      copyright: 'Powered by miao-plugin · Yunzai-Bot · yenai-plugin'
    }
    let html
    try {
      html = template.render(tpl, data)
      // srcdoc iframe 在部分手机 WebView 里 base 会退化成 about:srcdoc，
      // 导致 assets/... 相对路径解析失败（文字在但图片全裂）。显式钉住基准 URL。
      html = html.replace(/<head([^>]*)>/, (m, attrs) => `<head${attrs}><base href="${new URL('.', location.href).href}">`)
      // 模板里的图片路径是中文（assets/meta-gs/character/胡桃/...），
      // 先在上线前编码一遍，避免某些浏览器对非 ASCII 路径处理不一致。
      html = html.replace(/url\((assets\/[^)]+)\)/g, (m, p) => {
        if (/^[a-z][a-z0-9+.-]*:/i.test(p) || p.indexOf('?') >= 0) return m
        const enc = p.split('/').map(encodeURIComponent).join('/')
        return `url(${enc})`
      })
    } catch (err) {
      console.error(err)
      return null
    }
  return html
}
window.__viewHtml = function (mode) {
  const e = state.selected ? getEntry(state.selected) : null
  try { return buildViewHtml(mode, e) } catch (err) { console.error(err); return null }
}

function renderCurrentView (e) {
  cancelAnimationFrame(rafId)
  rafId = requestAnimationFrame(() => {
    const isSr = state.game === 'sr'
    const isNative = state.view === 'native' && !isSr
    const cardBox = $('#panel-card'), frameBox = $('#frame-box')
    // 新版外壳自己管卡片（__shellOwnsCard），这里再改 display 会把它直接隐藏掉
    if (!window.__shellOwnsCard) {
      if (cardBox && !window.__shellOwnsCard) cardBox.style.display = isNative ? '' : 'none'
      if (frameBox) frameBox.style.display = isNative ? 'none' : ''
    }
    if (isNative && !window.__shellOwnsCard && typeof renderPanelCard === 'function') renderPanelCard(e)
    const isProfile = state.view === 'profile' && !isSr
    const isDmg = state.view === 'dmg' && !isSr
    const tpl = isDmg ? state.tplDmg : (isProfile ? state.tplProfile : state.tpl)
    if (!tpl || !e || !e.detail) {
      const frame = $('#preview-frame')
      frame.srcdoc = '<body style="background:#0b0d10;color:#59616a;font:13px/1.7 sans-serif;display:grid;place-items:center;height:100vh;margin:0">该角色缺少可评分数据</body>'
      return
    }
    const p = e.profile || {}
    const data = {
      _res_path: 'assets/',
      _miao_path: 'assets/',
      _imgUrl: (img = '') => (/^[a-z][a-z0-9+.-]*:/i.test(img) ? img : `assets/${img}`),
      elem: e.char.elem,
      element: e.char.elem,
      mode: (isProfile || isDmg) ? 'profile' : 'default',
      game: state.game,
      uid: state.uid || '手动录入',
      splash: p.costumeSplash,
      imgs: p.imgs,
      data: p,
      attr: p.attr,
      weapon: p.weapon,
      talent: p.talent,
      costume: '',
      artisDetail: e.detail,
      artisKeyTitle: MiaoCore.ArtisMark.getKeyTitleMap(state.game),
      mark: (w) => (w > 0 ? (46.6 * w / 100).toFixed(1) : '-'),
      attrMap: isSr ? ((DATA.srArti && DATA.srArti.attrMap) || {}) : DATA.arti.attrMap,
      charCfg: e.cfg,
      dmgCalc: e.dmgCalc || {},
      dmgImage: e.dmgImage || '',
      sys: { scale: 'style="transform:scale(1.4545);transform-origin:0 0;width:660px"' },
      copyright: 'Powered by miao-plugin · Yunzai-Bot · yenai-plugin'
    }
    let html
    try {
      html = template.render(tpl, data)
      // srcdoc iframe 在部分手机 WebView 里 base 会退化成 about:srcdoc，
      // 导致 assets/... 相对路径解析失败（文字在但图片全裂）。显式钉住基准 URL。
      html = html.replace(/<head([^>]*)>/, (m, attrs) => `<head${attrs}><base href="${new URL('.', location.href).href}">`)
      // 模板里的图片路径是中文（assets/meta-gs/character/胡桃/...），
      // 先在上线前编码一遍，避免某些浏览器对非 ASCII 路径处理不一致。
      html = html.replace(/url\((assets\/[^)]+)\)/g, (m, p) => {
        if (/^[a-z][a-z0-9+.-]*:/i.test(p)) return m
        const enc = p.split('/').map(encodeURIComponent).join('/')
        return `url(${enc})`
      })
    } catch (err) {
      console.error(err)
      toast('渲染失败：' + err.message, true)
      return
    }
    const frame = $('#preview-frame')
    frame.onload = () => {
      try {
        const doc = frame.contentDocument
        const h = Math.max(doc.body.scrollHeight, doc.documentElement.scrollHeight, 900)
        state.frameH = Math.round(h * 1.4545) + 2
        frame.style.height = state.frameH + 'px'
        layoutFrame()
      } catch (err) { /* ignore */ }
    }
    frame.srcdoc = html
  })
}

function renderScoreImage (e) { renderCurrentView(e) }

function layoutFrame () {
  const box = $('#frame-box')
  const frame = $('#preview-frame')
  if (!box || !frame) return
  let stage = box.querySelector('.frame-stage')
  if (!stage) {
    stage = document.createElement('div')
    stage.className = 'frame-stage'
    box.appendChild(stage)
    stage.appendChild(frame)
  }
  const pad = 12
  const host = box.parentElement ? box.parentElement.clientWidth : window.innerWidth
  const base = Math.min(host || window.innerWidth, window.innerWidth) - pad * 2 - 2
  const fit = Math.min(1, Math.max(0.18, base / 992))
  const s = +(fit * state.zoom).toFixed(3)
  frame.style.transform = `scale(${s})`
  frame.style.width = '992px'
  const h = state.frameH
  frame.style.height = h + 'px'
  stage.style.width = Math.round(992 * s) + 'px'
  stage.style.height = Math.round(h * s) + 'px'
}

/* ---------------- 导出 PNG ---------------- */
async function downloadPng () {
  const frame = $('#preview-frame')
  const doc = frame.contentDocument
  if (!doc) return
  const target = doc.querySelector('.container')
  if (!target) { toast('没有可导出的评分图', true); return }
  const btn = $('#btn-png')
  btn.disabled = true
  const old = btn.textContent
  btn.textContent = '导出中'
  try {
    await doc.fonts.ready
    const body = doc.body
    const style = body.getAttribute('style') || ''
    body.style.transform = 'none'
    await new Promise((r) => setTimeout(r, 120))
    const canvas = await html2canvas(target, {
      backgroundColor: null, scale: 2, useCORS: true, logging: false,
      width: target.scrollWidth, height: target.scrollHeight, windowWidth: 900
    })
    body.setAttribute('style', style)
    const a = document.createElement('a')
    a.download = `原神评分-${state.selected || 'panel'}.png`
    a.href = canvas.toDataURL('image/png')
    a.click()
    toast('已导出 PNG')
  } catch (err) {
    console.error(err)
    toast('导出失败：' + err.message, true)
  } finally {
    btn.disabled = false
    btn.textContent = old
  }
}

/* ---------------- 手动录入 ---------------- */
function subKeyOptions () {
  return DATA.arti.subAttr.map((k) => `<option value="${k}">${titleOf(k)}</option>`).join('')
}
function titleOf (key) {
  return TITLE[key] || (DATA.arti.attrMap[key] && DATA.arti.attrMap[key].title) || key
}
function mainOptions (idx) {
  const keys = idx === 4 ? ['hp', 'atk', 'def', 'mastery', ...ELEMS, 'phy'] : POSITIONS[idx - 1].mainKeys
  return keys.map((k) => `<option value="${k}">${titleOf(k)}</option>`).join('')
}

function buildManualForms () {
  const charSel = $('#char-select')
  charSel.innerHTML = Object.values(DATA.chars)
    .sort((a, b) => b.star - a.star || a.name.localeCompare(b.name, 'zh'))
    .map((c) => `<option value="${c.id}">${c.name} · ${'★'.repeat(c.star)}</option>`).join('')

  $('#weapon-list').innerHTML = Object.values(DATA.weapons).map((w) => `<option value="${w.name}">`).join('')

  const wrap = $('#arti-forms')
  wrap.innerHTML = POSITIONS.map((pos) => {
    const setOpts = Object.values(DATA.artifact.sets)
      .sort((a, b) => a.name.localeCompare(b.name, 'zh'))
      .map((s) => `<option value="${s.name}">${s.name}</option>`).join('')
    const subRows = [0, 1, 2, 3].map((i) => `
      <div class="sub-grid">
        <select class="sub-key" data-idx="${pos.idx}" data-i="${i}"><option value="">（空）</option>${subKeyOptions()}</select>
        <input class="sub-val" data-idx="${pos.idx}" data-i="${i}" type="number" step="0.1" placeholder="数值" disabled>
      </div>`).join('')
    return `<div class="arti-block" data-idx="${pos.idx}">
      <div class="arti-head">
        <div class="pos-name">${pos.name}<span>5★</span></div>
        <div class="grade" data-grade="${pos.idx}"></div>
      </div>
      <div class="main-grid">
        <select class="arti-set" data-idx="${pos.idx}">${setOpts}</select>
        <select class="main-key" data-idx="${pos.idx}">${mainOptions(pos.idx)}</select>
        <input class="arti-level" data-idx="${pos.idx}" type="number" value="20" min="0" max="20">
      </div>
      <div class="sub-title">副词条（百分比按原值填，如暴击率 3.9）</div>
      ${subRows}
    </div>`
  }).join('')

  const hot = ['绝缘之旗印', '炽烈的炎之魔女', '昔日宗室之仪', '翠绿之影', '角斗士的终幕礼', '沉沦之心', '追忆之注连', '饰金之梦', '乐园遗落之花', '黄金剧团', '逐影猎人', '花海甘露之光', '沙上楼阁史话', '辰砂往生录', '来歆余响']
  $$('.arti-set').forEach((sel) => {
    const opts = Array.from(sel.options)
    const top = hot.map((n) => opts.find((o) => o.value === n)).filter(Boolean)
    const rest = opts.filter((o) => !hot.includes(o.value))
    sel.innerHTML = ''
    top.concat(rest).forEach((o) => sel.appendChild(o))
  })

  $$('.sub-key').forEach((sel) => {
    sel.addEventListener('change', () => {
      const valInput = $(`.sub-val[data-idx="${sel.dataset.idx}"][data-i="${sel.dataset.i}"]`)
      if (!sel.value) { valInput.value = ''; valInput.disabled = true; return }
      valInput.disabled = false
      const cfg = DATA.arti.attrMap[sel.value]
      valInput.value = cfg ? +cfg.value.toFixed(2) : ''
    })
  })
}

function openManual (entry) {
  const sel = $('#char-select')
  const target = entry || getEntry(state.selected)
  if (target) {
    sel.value = target.char.id
    $('#char-level').value = target.level
    $('#char-cons').value = target.cons
    $('#attr-mastery').value = target.mastery || 0
    $('#weapon-name').value = (target.weapon && target.weapon.name) || ''
    $('#weapon-affix').value = (target.weapon && target.weapon.affix) || 1
    fillForms(target.artis || {})
  } else {
    loadSampleToForms()
  }
  const dlg = $('#manual-dialog')
  if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '')
}

function fillForms (artis) {
  for (let i = 1; i <= 5; i++) {
    const a = artis[i]
    const setSel = $(`.arti-set[data-idx="${i}"]`)
    const mk = $(`.main-key[data-idx="${i}"]`)
    const lv = $(`.arti-level[data-idx="${i}"]`)
    if (a) {
      if (setSel && DATA.artifact.sets[a.set]) setSel.value = a.set
      if (mk && a.main) mk.value = a.main.key
      if (lv) lv.value = a.level
    }
    for (let s = 0; s < 4; s++) {
      const ks = $(`.sub-key[data-idx="${i}"][data-i="${s}"]`)
      const vs = $(`.sub-val[data-idx="${i}"][data-i="${s}"]`)
      const at = a && a.attrs ? a.attrs[s] : null
      if (ks) ks.value = at ? at.key : ''
      if (vs) { vs.disabled = !at; vs.value = at ? at.value : '' }
    }
  }
}

function collectManual () {
  const charId = $('#char-select').value || Object.keys(DATA.chars)[0]
  const char = DATA.chars[charId]
  const artis = {}
  POSITIONS.forEach((pos) => {
    const setSel = $(`.arti-set[data-idx="${pos.idx}"]`)
    if (!setSel) return
    const set = setSel.value
    const mainKey = $(`.main-key[data-idx="${pos.idx}"]`).value
    const level = +$(`.arti-level[data-idx="${pos.idx}"]`).value || 0
    const attrs = []
    for (let i = 0; i < 4; i++) {
      const k = $(`.sub-key[data-idx="${pos.idx}"][data-i="${i}"]`).value
      const v = parseFloat($(`.sub-val[data-idx="${pos.idx}"][data-i="${i}"]`).value)
      if (k && !isNaN(v) && v > 0) attrs.push({ key: k, value: v })
    }
    artis[pos.idx] = {
      idx: pos.idx, set, level, star: 5,
      name: (DATA.artifact.sets[set] && DATA.artifact.sets[set].idxs && DATA.artifact.sets[set].idxs[pos.idx]) || `${set}·${pos.name}`,
      main: { key: mainKey, value: MAIN_VALUE[mainKey] || 0 },
      attrs
    }
  })
  return {
    char,
    level: +$('#char-level').value || 90,
    cons: +$('#char-cons').value || 0,
    mastery: +$('#attr-mastery').value || 0,
    weapon: { name: $('#weapon-name').value.trim(), affix: +$('#weapon-affix').value || 1 },
    artis,
    source: 'manual'
  }
}

function applyManual () {
  const entry = collectManual()
  scoreEntry(entry)
  const idx = state.entries.findIndex((e) => e.char.name === entry.char.name)
  if (idx >= 0) state.entries[idx] = entry
  else state.entries.push(entry)
  state.selected = entry.char.name
  renderRoster()
  renderMyRoster()
  selectEntry(entry.char.name)
  const dlg = $('#manual-dialog')
  if (dlg.close) dlg.close()
  toast(`已生成 ${entry.char.name} 的评分`)
}

function loadSampleToForms () {
  const hutao = Object.values(DATA.chars).find((c) => c.name === '胡桃')
  if (hutao) $('#char-select').value = hutao.id
  $('#char-level').value = 90
  $('#char-cons').value = 1
  $('#weapon-name').value = '护摩之杖'
  $('#weapon-affix').value = 1
  $('#attr-mastery').value = 60
  const sample = [
    { idx: 1, set: '炽烈的炎之魔女', main: 'hpPlus', subs: [['cpct', 3.9], ['cdmg', 7.8], ['hp', 5.3], ['mastery', 40]] },
    { idx: 2, set: '炽烈的炎之魔女', main: 'atkPlus', subs: [['cpct', 6.6], ['cdmg', 14], ['hp', 10.5], ['mastery', 33]] },
    { idx: 3, set: '炽烈的炎之魔女', main: 'mastery', subs: [['cpct', 7.4], ['cdmg', 13.2], ['hp', 11.1], ['atk', 5.8]] },
    { idx: 4, set: '炽烈的炎之魔女', main: 'pyro', subs: [['cpct', 6.6], ['cdmg', 15.5], ['hp', 9.9], ['recharge', 4.5]] },
    { idx: 5, set: '昔日宗室之仪', main: 'cdmg', subs: [['cpct', 7], ['hp', 9.3], ['mastery', 35], ['atk', 8.7]] }
  ]
  const map = {}
  sample.forEach((s) => {
    map[s.idx] = {
      idx: s.idx, set: s.set, level: 20, star: 5,
      main: { key: s.main, value: MAIN_VALUE[s.main] || 0 },
      attrs: s.subs.map(([k, v]) => ({ key: k, value: v }))
    }
  })
  fillForms(map)
}

/* ---------------- 代理设置 ---------------- */
function bindProxyDialog () {
  const dlg = $('#proxy-dialog')
  const input = $('#proxy-input')
  const tip = $('#proxy-test')
  $('#btn-proxy').addEventListener('click', () => {
    input.value = customProxy() || ''
    tip.textContent = customProxy() ? '当前代理：' + customProxy() : '当前使用同源代理 / 公共通道'
    if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '')
  })
  $('#btn-proxy-clear').addEventListener('click', () => {
    try { localStorage.removeItem('enkaProxy') } catch (e) {}
    input.value = ''
    tip.textContent = '已清除，刷新后回落到默认通道'
  })
  $('#btn-proxy-save').addEventListener('click', async () => {
    let v = input.value.trim()
    if (!v) { tip.textContent = '请填入 Worker 地址'; return }
    if (!/^https?:\/\//.test(v)) { tip.textContent = '地址需以 http(s):// 开头'; return }
    try { localStorage.setItem('enkaProxy', v) } catch (e) {}
    tip.textContent = '正在测试…'
    const uid = ($('#uid-input').value || '').trim() || '209668948'
    try {
      const res = await fetch(buildProxyUrl(v, uid), { cache: 'no-store' })
      const json = await res.json()
      const n = (json.avatarInfoList || []).length
      tip.textContent = res.ok ? `连通正常，返回 ${n} 个角色` : `返回状态 ${res.status}（${(json.error || '')}）`
    } catch (e) {
      tip.textContent = '测试失败：' + e.message + '（可先保存，稍后再试）'
    }
  })
}

/* ---------------- 图鉴 ---------------- */
function renderCodex () {
  const grid = $('#codex-grid')
  const kw = ($('#codex-search').value || '').trim()
  const elem = $('#codex-elem').value
  const weapon = $('#codex-weapon').value
  const list = Object.values(charsOf()).filter((c) => {
    if (kw && !c.name.includes(kw) && !(c.abbr || '').includes(kw)) return false
    if (elem && c.elem !== elem) return false
    if (weapon && c.weapon !== weapon) return false
    return true
  }).sort((a, b) => b.star - a.star || a.name.localeCompare(b.name, 'zh'))
  $('#codex-count').textContent = list.length
  grid.innerHTML = list.map((c) => `
    <button class="codex-card" data-id="${c.id}">
      <img src="${faceOf(c.name)}" alt="" loading="lazy" onerror="this.style.visibility='hidden'">
      <span class="cc-text"><b>${c.name}</b><small>${'★'.repeat(c.star)} · ${state.game === 'sr' ? `${c.elem || ''} · ${c.weapon || ''}` : `${ELEM_CN[c.elem] || '多'} · ${WEAPON_CN[c.weapon] || ''}`}</small></span>
    </button>`).join('')
  $$('.codex-card', grid).forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.id
      const c = charsOf()[id]
      if (!c) return
      if (state.entries.some((e) => e.char.name === c.name)) {
        viewTo('score')
        selectEntry(c.name)
      } else {
        openManual({ char: c, level: 90, cons: 0, mastery: 0, weapon: { name: '', affix: 1 }, artis: {} })
      }
    })
  })
}

/* ---------------- 视图切换与事件 ---------------- */
function viewTo (name) {
  $$('.view').forEach((v) => v.classList.toggle('active', v.id === 'view-' + name))
  $$('.rail-item').forEach((b) => b.classList.toggle('active', b.dataset.view === name))
  if (name === 'score') layoutFrame()
  window.scrollTo({ top: 0, behavior: 'instant' })
}

/* ---------------- 游戏切换（原神 / 星铁） ---------------- */
function updateCodexFilters () {
  const elem = $('#codex-elem')
  const weapon = $('#codex-weapon')
  if (!elem || !weapon) return
  if (state.game === 'sr') {
    elem.innerHTML = '<option value="">元素</option>' + SR_ELEMS.map((e) => `<option value="${e}">${e}</option>`).join('')
    weapon.innerHTML = '<option value="">命途</option>' + SR_PATHS.map((w) => `<option value="${w}">${w}</option>`).join('')
  } else {
    elem.innerHTML = '<option value="">元素</option>' + ELEMS.map((e) => `<option value="${e}">${ELEM_CN[e]}</option>`).join('')
    weapon.innerHTML = '<option value="">武器</option>' + Object.keys(WEAPON_CN).map((w) => `<option value="${w}">${WEAPON_CN[w]}</option>`).join('')
  }
}

function setGame (game) {
  if (state.game === game) return
  state.game = game
  state.uid = ''
  state.entries = []
  state.selected = null
  state.view = 'score'
  document.body.dataset.game = game
  state.dmgCalc = null
  $$('.game-switch button').forEach((b) => b.classList.toggle('active', b.dataset.game === game))
  const inp = $('#uid-input')
  inp.value = ''
  inp.placeholder = game === 'sr' ? '输入 9 位星铁 UID' : '输入 9 位 UID'
  const manual = $('#btn-manual')
  if (manual) {
    manual.disabled = game === 'sr'
    manual.title = game === 'sr' ? '星铁版暂只支持 UID 查询' : ''
  }
  // 综合面板 / 伤害面板是原神专用，星铁只留评分图
  const vs = $('#view-switch')
  if (vs) vs.style.display = game === 'sr' ? 'none' : ''
  const dcfg = $('#dmg-cfg')
  if (dcfg) dcfg.style.display = 'none'
  const note = $('#canvas-note'), pnote = $('#profile-note'), dnote = $('#dmg-note'), nat = $('#panel-note')
  if (nat) nat.style.display = game === 'sr' ? 'none' : ''
  if (note) { note.style.display = ''; note.textContent = game === 'sr' ? '星铁评分图由 miao-plugin 的星铁遗器评分规则渲染，数据来自 mihomo。' : '评分图由 miao-plugin 的 artis-mark 模板与算法渲染。' }
  if (pnote) pnote.style.display = 'none'
  if (dnote) dnote.style.display = 'none'
  const frame = $('#preview-frame')
  if (frame) frame.srcdoc = `<body style="background:#0b0d10;color:#59616a;font:13px/1.7 sans-serif;display:grid;place-items:center;height:100vh;margin:0">${game === 'sr' ? '输入星铁 UID 开始查询' : '输入 UID 开始查询'}</body>`
  $('#char-name').textContent = '—'
  $('#char-meta').textContent = '未选择角色'
  $('#char-face').removeAttribute('src')
  $('#stat-total').textContent = '—'
  $('#stat-grade').textContent = '—'
  $('#stat-grade').className = 'grade-text'
  $('#stat-rule').textContent = '—'
  setStatus('', game === 'sr' ? '星铁 · 未查询' : '未查询')
  renderRoster(); renderMyRoster(); updateCodexFilters(); renderCodex()
}

function bindEvent () {
  const rail = $('#rail')
  if (rail) $$('.rail-item', rail).forEach((b) => b.addEventListener('click', () => viewTo(b.dataset.view)))

  $('#uid-form').addEventListener('submit', (ev) => { ev.preventDefault(); queryUid() })
  $$('#game-switch button').forEach((b) => b.addEventListener('click', () => setGame(b.dataset.game)))
  bindProxyDialog()
  $('#btn-manual').addEventListener('click', () => openManual(null))
  if (typeof renderPanelCard === 'function') renderPanelCard(null)
  $('#btn-png').addEventListener('click', downloadPng)
  $('#btn-zoom-in').addEventListener('click', () => { state.zoom = Math.min(2, state.zoom + 0.15); layoutFrame() })
  $('#btn-zoom-out').addEventListener('click', () => { state.zoom = Math.max(0.5, state.zoom - 0.15); layoutFrame() })
  $$('#view-switch .vs-btn').forEach((b) => b.addEventListener('click', () => {
    const mode = b.dataset.mode
    if (mode === state.view) return
    state.view = mode
    $$('#view-switch .vs-btn').forEach((x) => x.classList.toggle('active', x === b))
    const note = $('#canvas-note'), pnote = $('#profile-note'), dnote = $('#dmg-note'), dcfg = $('#dmg-cfg'), nat = $('#panel-note')
    if (nat) nat.style.display = mode === 'native' ? '' : 'none'
    if (note) note.style.display = mode === 'score' ? '' : 'none'
    if (pnote) pnote.style.display = mode === 'profile' ? '' : 'none'
    if (dnote) dnote.style.display = mode === 'dmg' ? '' : 'none'
    if (dcfg) dcfg.style.display = (mode === 'profile' || mode === 'dmg') ? '' : 'none'
    if (state.selected) selectEntry(state.selected)
  }))
  // 伤害表条件：改敌人等级/抗性后就重算（当前角色）
  ;['#dmg-enemy-lv', '#dmg-enemy-res'].forEach((sel) => {
    const el = $(sel)
    if (!el) return
    el.addEventListener('change', () => {
      state.enemyLv = Math.max(1, Math.min(120, +$('#dmg-enemy-lv').value || 103))
      const rv = +$('#dmg-enemy-res').value
      state.enemyRes = isNaN(rv) ? 10 : Math.max(-100, Math.min(200, rv))
      if (state.selected) selectEntry(state.selected)
    })
  })
  $('#roster-search').addEventListener('input', renderRoster)
  $('#roster-sort').addEventListener('change', renderRoster)
  $('#btn-apply-manual').addEventListener('click', applyManual)
  $('#btn-sample').addEventListener('click', loadSampleToForms)
  ;['#codex-search', '#codex-elem', '#codex-weapon'].forEach((s) => {
    $(s).addEventListener('input', renderCodex)
    $(s).addEventListener('change', renderCodex)
  })
  $('#btn-parse-enka').addEventListener('click', () => {
    let payload
    try {
      payload = JSON.parse($('#enka-json').value)
    } catch (e) {
      toast('JSON 解析失败', true)
      return
    }
    const parsed = parsePlayer(payload)
    if (!parsed.entries.length) { toast('没有可解析的角色', true); return }
    state.diag.entries = parsed.entries.length
    state.diag.nickname = parsed.nickname
    state.diag.hasPlayer = !!parsed.player
    state.entries = parsed.entries
    state.selected = parsed.entries[0].char.name
    state.uid = payload.uid || state.uid
    renderRoster(); renderMyRoster()
    if ($('#manual-dialog').close) $('#manual-dialog').close()
    selectEntry(state.selected)
    setStatus('ok', `${parsed.nickname || '导入'} · ${parsed.entries.length} 角色`)
  })
  window.addEventListener('resize', () => layoutFrame())
  if (window.matchMedia) {
    const mq = window.matchMedia('(max-width: 860px)')
    if (mq.addEventListener) mq.addEventListener('change', () => layoutFrame())
  }
}

document.addEventListener('DOMContentLoaded', boot)

/* ---------------- 对外接口（终端风格外壳 js/term.js 使用） ---------------- */
window.__APP__ = {
  state, DATA, toast, faceOf, queryUid, selectEntry, getEntry,
  buildProxyUrl, proxyUrls, fetchEnka, fetchSr, parsePlayer, parseSr, scoreEntry,
  charsOf, renderPanelCard: (e) => (typeof renderPanelCard === 'function' ? renderPanelCard(e) : null)
}
