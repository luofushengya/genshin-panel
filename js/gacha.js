/* 抽卡统计 —— 直接从 miao-plugin apps/gacha 逻辑移植到浏览器
   数据来自 UIGF（v2/v3/v4）导出文件，不上传服务器，全程本地解析 */
(function () {
  'use strict'

  var RES = 'assets/'
  var POOL_ID = { gs: { char: 301, weapon: 302, normal: 200, mix: 500 }, sr: { char: 11, weapon: 12, normal: 1 } }
  var POOL_KEY = { gs: { 200: 'normal', 301: 'char', 302: 'weapon', 500: 'mix' }, sr: { 1: 'normal', 11: 'char', 12: 'weapon' } }
  var POOL_NAME = {
    gs: { char: '角色活动祈愿', weapon: '武器活动祈愿', normal: '常驻祈愿', mix: '集录祈愿', all: '全部祈愿' },
    sr: { char: '角色活动跃迁', weapon: '光锥活动跃迁', normal: '常驻跃迁', all: '全部跃迁' }
  }
  var MODEL = {
    gs: {
      301: { base: 0.006, soft: 74, step: 0.06, hard: 90, upRate: 0.55 },
      302: { base: 0.007, soft: 63, step: 0.07, hard: 80, upRate: 0.75 },
      200: { base: 0.006, soft: 74, step: 0.06, hard: 90 },
      500: { base: 0.006, soft: 74, step: 0.06, hard: 90 }
    },
    sr: {
      11: { base: 0.006, soft: 74, step: 0.06, hard: 90, upRate: 0.5 },
      12: { base: 0.008, soft: 66, step: 0.07, hard: 80, upRate: 0.75 },
      1: { base: 0.006, soft: 74, step: 0.06, hard: 90 }
    }
  }
  var LEVELS = [
    { min: 99, title: '天运所归', desc: '天选之人，建议去买彩票', color: '#ff7a1f' },
    { min: 95, title: '终极欧皇', desc: '金光常伴左右', color: '#ff9f1f' },
    { min: 85, title: '大欧皇', desc: '运气远超常人', color: '#f5b72a' },
    { min: 70, title: '小欧皇', desc: '运气明显好于平均', color: '#e4c46a' },
    { min: 55, title: '小有运气', desc: '运气略好于平均', color: '#c9cf8a' },
    { min: 45, title: '平民', desc: '和理论期望相当', color: '#a8c1d8' },
    { min: 25, title: '小非酋', desc: '运气略差于平均', color: '#8f9bd6' },
    { min: 8, title: '大非酋', desc: '保底常客', color: '#9a76d8' },
    { min: 0, title: '终极非酋', desc: '抱抱，下次一定出金', color: '#b0526a' }
  ]
  var MIN_SAMPLE = 3
  var MAX_LOG = 100
  var MAX_VERSION = 40

  var STAT_MAP = {
    gs: { allNum: "总抽数", fiveNum: "五星", fourNum: "四星", wai: "歪", fiveAvg: "平均出金", upYs: "UP成本" },
    sr: { allNum: "总抽数", fiveNum: "五星", fourNum: "四星", wai: "歪", fiveAvg: "平均出金" }
  }
  var TOT_MAP = {
    gs: { totalNum: "总抽数", fiveNum: "五星", fourNum: "四星", c5Num: "五星角色", w5Num: "五星武器", c5UpNum: "UP角色", w5UpNum: "UP武器", upAvg: "平均UP" },
    sr: { totalNum: "总抽数", fiveNum: "五星", fourNum: "四星", c5Num: "五星角色", w5Num: "五星光锥", c5UpNum: "UP角色", w5UpNum: "UP光锥", upAvg: "平均UP" }
  }
  var KEY_MAP = {
    gs: { c5Num: '五星角色', c5UpNum: 'UP角色', w5Num: '五星武器', w5UpNum: 'UP武器', c4Num: '四星角色', w4Num: '四星武器' },
    sr: { c5Num: '五星角色', c5UpNum: 'UP角色', w5Num: '五星光锥', w5UpNum: 'UP光锥', c4Num: '四星角色', w4Num: '四星光锥' }
  }

  /* ---------------- 静态数据 ---------------- */
  var DB = null
  function loadDb () {
    if (DB) return Promise.resolve(DB)
    var j = function (u) { return fetch(u).then(function (r) { if (!r.ok) throw new Error(u + ' ' + r.status); return r.json() }) }
    return Promise.all(['data/chars.json', 'data/weapons.json', 'data/sr-chars.json', 'data/sr-lightcone.json', 'data/gacha-pool.json'].map(j))
      .then(function (r) {
        var gsChar = {}, gsWeapon = {}, srChar = {}, srLc = r[3]
        var chars = r[0].chars || r[0]
        Object.keys(chars).forEach(function (k) {
          var c = chars[k]
          if (c && c.name) gsChar[c.name] = c
        })
        var ws = r[1].weapons || r[1]
        Object.keys(ws).forEach(function (k) {
          var w = ws[k]
          if (w && w.name) gsWeapon[w.name] = w
        })
        Object.keys(r[2]).forEach(function (k) {
          var c = r[2][k]
          if (c && c.name) srChar[c.name] = c
        })
        DB = { gsChar: gsChar, gsWeapon: gsWeapon, srChar: srChar, srLc: srLc, pool: r[4] }
        return DB
      })
  }

  function shortName (name) {
    if (!name) return ''
    var n = name.replace(/[·•・]/g, '')
    return n.length <= 4 ? n : n.slice(0, 3)
  }

  function metaOf (name, kind, game, star) {
    var db = DB || { gsChar: {}, gsWeapon: {}, srChar: {}, srLc: {} }
    var m = { id: name, name: name, type: kind, star: star || 0, count: 0 }
    if (game === 'gs') {
      if (kind === 'char') {
        var c = db.gsChar[name]
        m.star = m.star || (c ? c.star : 5)
        m.abbr = (c && c.abbr) || shortName(name)
        m.img = 'meta-gs/character/' + name + '/imgs/face.webp'
      } else {
        var w = db.gsWeapon[name]
        m.star = m.star || (w ? w.star : 5)
        m.abbr = shortName(name)
        m.img = 'meta-gs/weapon/' + ((w && w.type) || 'sword') + '/' + name + '/icon.webp'
      }
    } else {
      if (kind === 'char') {
        var sc = db.srChar[name]
        m.star = m.star || (sc ? sc.star : 5)
        m.abbr = shortName(name)
        m.img = 'meta-sr/character/' + name + '/imgs/face.webp'
      } else {
        var lc = db.srLc[name]
        m.star = m.star || (lc ? lc.star : 5)
        m.abbr = shortName(name)
        m.img = lc ? ('../api/sricon?p=' + encodeURIComponent(lc.icon)) : 'gacha/imgs/no-avatar.webp'
      }
    }
    return m
  }

  /* ---------------- 卡池时间表 ---------------- */
  function pad (n) { return n < 10 ? '0' + n : '' + n }
  function fmt (t) {
    var d = new Date(t)
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds())
  }
  function ptime (s) {
    if (typeof s === 'number') return s
    if (!s) return 0
    var t = String(s).replace(' ', 'T')
    var v = Date.parse(t)
    return isNaN(v) ? 0 : v
  }
  function buildVersionList (game, isMix) {
    var db = DB || { pool: { gs: { pool: [], mix: [] }, sr: { pool: [] } } }
    var src = game === 'sr' ? db.pool.sr.pool : (isMix ? db.pool.gs.mix : db.pool.gs.pool)
    var list = (src || []).map(function (ds) {
      return { version: ds.version, half: ds.half, from: ds.from, to: ds.to, char5: ds.char5 || [], char4: ds.char4 || [], weapon5: ds.weapon5 || [], weapon4: ds.weapon4 || [], start: ptime(ds.from), end: ptime(ds.to) }
    })
    if (list.length) {
      var last = list[list.length - 1]
      list.push({ version: '新版本', half: '?', from: last.to, to: '2099-12-31 23:59:59', char5: [], char4: [], weapon5: [], weapon4: [], start: last.end, end: ptime('2099-12-31 23:59:59') })
    }
    return list
  }
  function getVersion (list, t) {
    for (var i = list.length - 1; i >= 0; i--) {
      if (t >= list[i].start && t <= list[i].end) return list[i]
    }
    return list.length ? list[list.length - 1] : { version: '未知', half: '', char5: [], weapon5: [], start: 0, end: 0 }
  }

  /* ---------------- 欧皇度 ---------------- */
  function conv (a, b, limit) {
    var n = Math.min(a.length + b.length - 1, limit + 1)
    var ret = []
    for (var i = 0; i < n; i++) ret[i] = 0
    for (var i2 = 0; i2 < a.length && i2 <= limit; i2++) {
      if (!a[i2]) continue
      for (var j = 0; j < b.length && i2 + j <= limit; j++) ret[i2 + j] += a[i2] * b[j]
    }
    return ret
  }
  // 单个五星所需抽数的概率分布（f[i] = 第 i 抽出金的概率）
  function getFiveDist (m) {
    var f = [0]
    var survive = 1
    for (var i = 1; i <= m.hard; i++) {
      var p = i >= m.hard ? 1 : Math.min(1, m.base + Math.max(0, i - m.soft + 1) * m.step)
      f[i] = survive * p
      survive *= 1 - p
    }
    return f
  }
  // 单个 UP 所需抽数：小保底不歪直接出，歪了再抽一个大保底
  function getUpDist (m) {
    var f = getFiveDist(m)
    var ff = conv(f, f, m.hard * 2)
    var out = []
    for (var i = 0; i < ff.length; i++) out[i] = (f[i] || 0) * m.upRate + ff[i] * (1 - m.upRate)
    return out
  }
  function expectOf (dist) {
    var s = 0
    for (var i = 0; i < dist.length; i++) s += (dist[i] || 0) * i
    return s
  }
  function normCdf (z) {
    var t = 1 / (1 + 0.2316419 * Math.abs(z))
    var d = 0.3989422804014327 * Math.exp(-z * z / 2)
    var p = d * t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))))
    return z > 0 ? 1 - p : p
  }
  function percentOf (dist, num, used) {
    if (!(num > 0) || !(used > 0)) return false
    if (num > 50) {
      var mean = expectOf(dist)
      var variance = 0
      for (var i = 0; i < dist.length; i++) variance += (dist[i] || 0) * (i - mean) * (i - mean)
      var z = (used - num * mean) / Math.sqrt(num * variance)
      return Math.min(100, Math.max(0, (1 - normCdf(z)) * 100))
    }
    var total = [1]
    for (var n = 0; n < num; n++) total = conv(total, dist, used)
    var below = 0
    for (var b = 0; b < used && b < total.length; b++) below += total[b]
    var equal = total[used] || 0
    return Math.min(100, Math.max(0, (1 - below - equal / 2) * 100))
  }
  function winPercent (num, win, rate) {
    if (!(num > 0)) return false
    var below = 0, equal = 0, c = 1
    for (var k = 0; k <= num; k++) {
      if (k > 0) c = c * (num - k + 1) / k
      var p = c * Math.pow(rate, k) * Math.pow(1 - rate, num - k)
      if (k < win) below += p
      else if (k === win) equal = p
    }
    return Math.min(100, Math.max(0, (below + equal / 2) * 100))
  }
  function luckOf (game, key, d) {
    var m = MODEL[game][POOL_ID[game][key]]
    if (!m) return null
    var isUpPool = !!m.upRate && key !== 'normal'
    var fiveDist = getFiveDist(m)
    var fiveExpect = expectOf(fiveDist)
    var fivePercent = percentOf(fiveDist, d.fiveNum, d.fiveUsed)
    if (fivePercent === false) return null
    var ret = {
      isUpPool: isUpPool,
      fiveAvg: (d.fiveUsed / d.fiveNum).toFixed(1),
      fiveExpect: fiveExpect.toFixed(1),
      fivePercent: fivePercent.toFixed(1)
    }
    var percent = fivePercent
    var sample = d.fiveNum
    if (isUpPool) {
      var upDist = getUpDist(m)
      var upPercent = percentOf(upDist, d.upNum, d.upUsed)
      if (upPercent === false) {
        isUpPool = ret.isUpPool = false
      } else {
        percent = upPercent
        sample = d.upNum
        var wp = winPercent(d.smallNum, d.smallWin, m.upRate)
        ret.upAvg = (d.upUsed / d.upNum).toFixed(1)
        ret.upExpect = expectOf(upDist).toFixed(1)
        ret.upRate = Math.round(m.upRate * 100)
        ret.winPercent = wp === false ? false : wp.toFixed(1)
      }
    }
    var level = null
    for (var i = 0; i < LEVELS.length; i++) { if (percent >= LEVELS[i].min) { level = LEVELS[i]; break } }
    if (!level) level = LEVELS[LEVELS.length - 1]
    var out = {}
    Object.keys(level).forEach(function (k) { out[k] = level[k] })
    Object.keys(ret).forEach(function (k) { out[k] = ret[k] })
    out.percent = percent.toFixed(1)
    out.fewSample = sample < MIN_SAMPLE
    return out
  }

  /* ---------------- UIGF 解析 ---------------- */
  function emptyGame () { return { uid: '', pools: { char: [], weapon: [], normal: [], mix: [] } } }
  function addRec (store, game, rec, forceType) {
    var gt = String(rec.gacha_type || forceType || '')
    var key = POOL_KEY[game][gt]
    if (!key) return 0
    var name = rec.name || rec.item_name || ''
    if (!name) return 0
    var kind = (rec.item_type === '角色') ? 'char' : 'weapon'
    store[game].pools[key].push({
      name: name,
      kind: kind,
      star: Number(rec.rank_type) || 0,
      time: ptime(rec.time),
      id: String(rec.id || (rec.time + name))
    })
    if (rec.uid && !store[game].uid) store[game].uid = String(rec.uid)
    return 1
  }

  function parse (input) {
    var obj = input
    if (typeof input === 'string') obj = JSON.parse(input)
    var store = { gs: emptyGame(), sr: emptyGame() }
    var count = 0
    function feed (game, list, forceType) {
      if (!Array.isArray(list)) return
      list.forEach(function (rec) { count += addRec(store, game, rec, forceType) })
    }
    if (Array.isArray(obj)) {
      // 裸记录数组：靠 gacha_type 判游戏
      obj.forEach(function (rec) {
        var gt = String(rec && rec.gacha_type || '')
        var game = POOL_KEY.gs[gt] ? 'gs' : (POOL_KEY.sr[gt] ? 'sr' : '')
        if (game) count += addRec(store, game, rec)
      })
    } else if (obj && (obj.hk4e || obj.hkrpg)) {
      if (obj.info && obj.info.uid) { store.gs.uid = store.sr.uid = String(obj.info.uid) }
      // v4：分池条目一般自带 gacha_type，缺失时用外层补
      ;(obj.hk4e || []).forEach(function (p) { feed('gs', p.list, p.gacha_type) })
      ;(obj.hkrpg || []).forEach(function (p) { feed('sr', p.list, p.gacha_type) })
    } else if (obj && Array.isArray(obj.list)) {
      if (obj.info && obj.info.uid) { store.gs.uid = store.sr.uid = String(obj.info.uid) }
      obj.list.forEach(function (rec) {
        var gt = String(rec && rec.gacha_type || '')
        var game = POOL_KEY.gs[gt] ? 'gs' : (POOL_KEY.sr[gt] ? 'sr' : '')
        if (game) count += addRec(store, game, rec)
      })
    }
    // 去重 + 排序（时间倒序）
    var out = { gs: emptyGame(), sr: emptyGame(), count: 0 }
    ;['gs', 'sr'].forEach(function (g) {
      out[g].uid = store[g].uid
      Object.keys(store[g].pools).forEach(function (k) {
        var seen = {}
        var list = store[g].pools[k].filter(function (r) {
          if (!r.time) return false
          if (seen[r.id]) return false
          seen[r.id] = 1
          return true
        }).sort(function (a, b) { return b.time - a.time })
        out[g].pools[k] = list
        out.count += list.length
      })
    })
    return out
  }

  /* ---------------- 记录分析（gacha-detail） ---------------- */
  function today () {
    var d = new Date()
    return pad(d.getMonth() + 1) + '-' + pad(d.getDate())
  }
  function analyse (store, game, key) {
    if (!DB) return null
    var recs = store.pools[key] || []
    if (!recs.length) return null
    var isMix = key === 'mix'
    var isUpPool = key === 'char' || key === 'weapon'
    var vlist = buildVersionList(game, isMix)
    var itemMap = {}
    var fiveLog = []
    var fiveNum = 0, fourNum = 0, fiveLogNum = 0, fourLogNum = 0, noFiveNum = 0, noFourNum = 0
    var wai = 0, allNum = 0, weaponNum = 0, weaponFourNum = 0, bigNum = 0
    var currVersion = null
    var typeCN = key === 'weapon' ? 'weapon' : 'char'
    recs.forEach(function (item) {
      if (!currVersion || !currVersion.start || item.time < currVersion.start) {
        currVersion = getVersion(vlist, item.time)
      }
      allNum++
      if (!itemMap[item.name]) itemMap[item.name] = metaOf(item.name, item.kind, game, item.star)
      var ds = itemMap[item.name]
      ds.count++
      if (ds.star === 4) {
        fourNum++
        if (noFourNum === 0) noFourNum = fourLogNum
        fourLogNum = 0
        if (ds.kind === 'weapon') weaponFourNum++
      }
      fourLogNum++
      if (ds.star === 5) {
        fiveNum++
        if (fiveLog.length > 0) fiveLog[fiveLog.length - 1].count = fiveLogNum
        else noFiveNum = fiveLogNum
        fiveLogNum = 0
        var isUp = false
        if (isUpPool) {
          var arr = typeCN === 'char' ? currVersion.char5 : currVersion.weapon5
          if (arr && arr.indexOf(ds.name) >= 0) isUp = true
          else wai++
        }
        fiveLog.push({
          id: ds.name,
          isUp: isUp,
          isNewPool: currVersion.version === '新版本',
          date: fmt(item.time).slice(5, 10)
        })
      }
      fiveLogNum++
    })
    if (fiveLog.length > 0) fiveLog[fiveLog.length - 1].count = fiveLogNum
    else noFiveNum = allNum
    if (key === 'weapon') weaponNum = fiveNum

    var fiveUsed = allNum - noFiveNum
    var upUsed = 0
    if (fiveNum > 0 && fiveNum > wai) {
      if (fiveLog.length > 0 && !fiveLog[0].isUp) upUsed = fiveUsed - (fiveLog[0].count || 0)
      else upUsed = fiveUsed
      if (upUsed < 0) upUsed = fiveUsed
    }
    var fiveAvg = fiveNum ? (fiveUsed / fiveNum).toFixed(2) : 0
    var fourAvg = fourNum ? ((allNum - noFourNum) / fourNum).toFixed(2) : 0
    var isvalidNum = 0
    if (fiveNum > 0 && fiveNum > wai) isvalidNum = (upUsed / (fiveNum - wai)).toFixed(2)
    var upYs = isvalidNum * 160
    upYs = upYs >= 10000 ? (upYs / 10000).toFixed(2) + 'w' : upYs.toFixed(0)

    /* 小保底 / 大保底：按时间正序，歪掉之后的下一金是大保底 */
    var smallNum = 0, smallWin = 0, maxUpStreak = 0, maxWaiStreak = 0
    if (isUpPool) {
      var isGuarantee = false, upStreak = 0, waiStreak = 0
      for (var i = fiveLog.length - 1; i >= 0; i--) {
        var ds2 = fiveLog[i]
        if (isGuarantee) {
          ds2.isBig = true
          bigNum++
        } else {
          smallNum++
          if (ds2.isUp) {
            smallWin++
            upStreak++
            waiStreak = 0
          } else {
            waiStreak++
            upStreak = 0
          }
          maxUpStreak = Math.max(maxUpStreak, upStreak)
          maxWaiStreak = Math.max(maxWaiStreak, waiStreak)
        }
        isGuarantee = !ds2.isUp
      }
    }
    var noWaiRate = smallNum > 0 ? (smallWin / smallNum * 100).toFixed(1) : 0

    var luck = luckOf(game, key, {
      fiveNum: fiveNum,
      fiveUsed: fiveUsed,
      upNum: fiveNum - wai,
      upUsed: upUsed,
      smallNum: smallNum,
      smallWin: smallWin
    })
    if (luck) {
      luck.smallNum = smallNum
      luck.smallWin = smallWin
      luck.bigNum = bigNum
      luck.noWaiRate = noWaiRate
      luck.maxUpStreak = maxUpStreak
      luck.maxWaiStreak = maxWaiStreak
      luck.hasNewPool = fiveLog.some(function (ds3) { return ds3.isNewPool })
    }

    if (noFiveNum > 0) {
      fiveLog.unshift({ id: '888', isUp: true, count: noFiveNum, date: today() })
      itemMap['888'] = { name: '已抽', star: 5, abbr: '已抽', img: 'gacha/imgs/no-avatar.webp' }
    }

    var shown = fiveLog.slice(0, MAX_LOG)
    return {
      items: itemMap,
      stat: {
        allNum: allNum,
        noFiveNum: noFiveNum,
        noFourNum: noFourNum,
        fiveNum: fiveNum,
        fourNum: fourNum,
        fiveAvg: fiveAvg,
        fourAvg: fourAvg,
        wai: wai,
        isvalidNum: isvalidNum,
        weaponNum: weaponNum,
        weaponFourNum: weaponFourNum,
        upYs: upYs
      },
      fiveLog: shown,
      hiddenNum: fiveLog.length - shown.length,
      shownNum: fiveLog.length > shown.length ? shown.length : fiveLog.length,
      luck: luck,
      maxFour: maxFourOf(itemMap),
      noWaiRate: noWaiRate,
      isMix: isMix
    }
  }
  function maxFourOf (map) {
    var best = { name: '无', count: 0 }
    Object.keys(map).forEach(function (k) {
      var ds = map[k]
      if (ds.star === 4 && ds.count > best.count) best = ds
    })
    return best
  }

  /* ---------------- 统计（gacha-stat） ---------------- */
  function stat (store, game, key) {
    if (!DB) return null
    var keys = key === 'all' ? ['char', 'weapon', 'normal', 'mix'] : [key]
    var recs = []
    keys.forEach(function (k) { recs = recs.concat(store.pools[k] || []) })
    if (!recs.length) return null
    recs.sort(function (a, b) { return b.time - a.time })
    var isMix = key === 'mix'
    var itemMap = {}
    var totalStat = {}
    var versionData = []
    var currVersion = null
    var hasVersion = key !== 'all' && key !== 'normal'
    recs.forEach(function (item) {
      if (!itemMap[item.name]) itemMap[item.name] = metaOf(item.name, item.kind, game, item.star)
      var ds = itemMap[item.name]
      var v = null
      if (hasVersion) {
        v = getVersion(buildVersionList(game, isMix), item.time)
      }
      if (!v) {
        v = { version: key === 'all' ? '全部统计' : '常驻池', half: '', from: '', to: '', char5: [] }
      }
      if (!currVersion || currVersion.version !== v.version || currVersion.half !== v.half) {
        currVersion = { version: v.version, half: v.half, from: v.from, to: v.to, name: vname(v), items: {}, stats: {} }
        versionData.push(currVersion)
      }
      var st = currVersion.stats
      var tk = (ds.kind === 'char' ? 'c' : 'w')
      var up = false
      if (hasVersion && ds.star === 5) {
        var arr = ds.kind === 'char' ? v.char5 : v.weapon5
        up = !!(arr && arr.indexOf(ds.name) >= 0)
      }
      st.totalNum = (st.totalNum || 0) + 1
      st.star5Num = (st.star5Num || 0) + (ds.star === 5 ? 1 : 0)
      st.star4Num = (st.star4Num || 0) + (ds.star === 4 ? 1 : 0)
      if (up) st.upNum = (st.upNum || 0) + 1
      if (ds.star === 5) {
        st[tk + '5Num'] = (st[tk + '5Num'] || 0) + 1
        if (up) st[tk + '5UpNum'] = (st[tk + '5UpNum'] || 0) + 1
      }
      if (ds.star === 4) st[tk + '4Num'] = (st[tk + '4Num'] || 0) + 1
      if (!currVersion.items[ds.name]) currVersion.items[ds.name] = { id: ds.name, num: 0, isUp: false }
      currVersion.items[ds.name].num++
      if (up) currVersion.items[ds.name].isUp = true
      totalStat['c5Num'] = (totalStat['c5Num'] || 0) + (ds.kind === 'char' && ds.star === 5 ? 1 : 0)
      totalStat['w5Num'] = (totalStat['w5Num'] || 0) + (ds.kind === 'weapon' && ds.star === 5 ? 1 : 0)
      totalStat['c4Num'] = (totalStat['c4Num'] || 0) + (ds.kind === 'char' && ds.star === 4 ? 1 : 0)
      totalStat['w4Num'] = (totalStat['w4Num'] || 0) + (ds.kind === 'weapon' && ds.star === 4 ? 1 : 0)
      totalStat['fiveNum'] = (totalStat['fiveNum'] || 0) + (ds.star === 5 ? 1 : 0)
      totalStat['fourNum'] = (totalStat['fourNum'] || 0) + (ds.star === 4 ? 1 : 0)
    })
    totalStat['totalNum'] = recs.length
    totalStat['star5Num'] = totalStat['fiveNum']
    totalStat['star4Num'] = totalStat['fourNum']
    totalStat['c5UpNum'] = versionData.reduce(function (a, v) { return a + (v.stats.c5UpNum || 0) }, 0)
    totalStat['w5UpNum'] = versionData.reduce(function (a, v) { return a + (v.stats.w5UpNum || 0) }, 0)
    totalStat['upNum'] = totalStat['c5UpNum'] + totalStat['w5UpNum']
    totalStat['fiveAvg'] = totalStat['fiveNum'] ? (recs.length / totalStat['fiveNum']).toFixed(1) : '0'
    totalStat['upAvg'] = totalStat['upNum'] ? (recs.length / totalStat['upNum']).toFixed(1) : '0'
    totalStat['avgUpNum'] = totalStat['upAvg']
    var shown = versionData.slice(0, MAX_VERSION)
    return {
      versionData: shown.map(function (v) {
        return { version: v.version, half: v.half, from: v.from, to: v.to, name: v.name, items: v.items, stats: v.stats }
      }),
      hiddenNum: versionData.length - shown.length,
      shownNum: versionData.length,
      itemMap: itemMap,
      totalStat: totalStat,
      isMix: isMix
    }
  }
  function vname (v) {
    if (!v || !v.char5 || !v.char5.length) return (v && v.version === "新版本") ? "新版本" : ""
    if (v.char5.length > 2) return v.char5.length + " 角色"
    return v.char5.map(function (n) { return metaOf(n, "char", "gs", 5).abbr }).join(" / ")
  }

  /* ---------------- 模板渲染 ---------------- */
  var tplCache = {}
  function loadTpl (name) {
    if (tplCache[name]) return Promise.resolve(tplCache[name])
    return Promise.all([fetch(RES + 'common/layout/elem.html').then(function (r) { return r.text() }), fetch(RES + 'gacha/' + name + '.html').then(function (r) { return r.text() })])
      .then(function (r) {
        var layout = r[0], tpl = r[1]
        var main = (tpl.match(/\{\{block 'main'\}\}([\s\S]*?)\{\{\/block\}\}/) || [])[1] || tpl
        var css = (tpl.match(/\{\{block 'css'\}\}([\s\S]*?)\{\{\/block\}\}/) || [])[1] || ''
        var out = layout
        out = out.replace(/\{\{block 'main'\}\}[\s\S]*?\{\{\/block\}\}/, function () { return main })
        out = out.replace(/\{\{block 'css'\}\}[\s\S]*?\{\{\/block\}\}/, function () { return css })
        out = out.replace(/\{\{block '[^']+'\}\}[\s\S]*?\{\{\/block\}\}/g, '')
        tplCache[name] = out
        return out
      })
  }

  var EXTRA_CSS = '<style id="__gx">'
    + '.ck-notice,.gacha-more{display:none!important}'
    + '.user-banner{background:linear-gradient(115deg,#2b2333 0%,#3a2c39 55%,#4a3a34 100%)!important}'
    + '.user-banner .face span{background-size:cover!important;background-position:center top!important}'
    + 'body{background:transparent!important}'
    + '</style>'
  function fixHtml (html) {
    html = html.replace(/assets\/\//g, 'assets/')
    var base = new URL('.', location.href).href
    html = html.replace(/<head([^>]*)>/, function (m, attrs) { return '<head' + attrs + '><base href="' + base + '">' })
    html = html.replace(/<\/head>/, EXTRA_CSS + '</head>')
    html = html.replace(/url\(assets\/\)/g, 'none')
    html = html.replace(/url\((assets\/[^)]+)\)/g, function (m, p) {
      if (/^[a-z][a-z0-9+.-]*:/i.test(p) || p.indexOf('?') >= 0) return m
      return 'url(' + p.split('/').map(encodeURIComponent).join('/') + ')'
    })
    return html
  }

  function faceData (store, game, over) {
    over = over || {}
    var face = game === 'sr' ? 'meta-sr/character/流萤/imgs/face.webp' : 'meta-gs/character/荧/imgs/face.webp'
    return {
      banner: over.banner || '',
      face: face,
      qFace: face,
      name: String(over.name || (game === 'sr' ? '开拓者' : '旅行者')).replace(/[<>]/g, ''),
      uid: over.uid || store.uid || ''
    }
  }

  function detailHtml (store, game, key, over) {
    return loadDb().then(function () {
      var gacha = analyse(store, game, key)
      if (!gacha) throw new Error('这个池子没有记录')
      return loadTpl('gacha-detail').then(function (tpl) {
        var data = {
          _res_path: RES,
          copyright: '匣中 · 抽卡统计',
          _miao_path: RES,
          sys: { scale: 'style="transform:scale(1.4);transform-origin:0 0;width:714px"' },
          uid: store.uid || '',
          game: game,
          bodyClass: '',
          type: key === 'weapon' ? 'weapon' : 'char',
          poolName: POOL_NAME[game][key] || '',
          face: faceData(store, game, over),
          elem: game === 'sr' ? 'sr' : 'hydro',
          gacha: gacha,
          statMap: STAT_MAP[game],
          keyMap: KEY_MAP[game],
          nameWidth: key === 'weapon' ? 110 : 90,
          max: key === 'weapon' ? 80 : 90
        }
        return fixHtml(template.render(tpl, data, { escape: false }))
      })
    })
  }

  function statHtml (store, game, key, over) {
    return loadDb().then(function () {
      var gacha = stat(store, game, key)
      if (!gacha) throw new Error('这个池子没有记录')
      return loadTpl('gacha-stat').then(function (tpl) {
        var data = {
          _res_path: RES,
          copyright: '匣中 · 抽卡统计',
          _miao_path: RES,
          sys: { scale: 'style="transform:scale(1.4);transform-origin:0 0;width:714px"' },
          uid: store.uid || '',
          game: game,
          bodyClass: '',
          poolName: POOL_NAME[game][key] || '',
          face: faceData(store, game, over),
          elem: game === 'sr' ? 'sr' : 'hydro',
          gacha: gacha,
          statMap: TOT_MAP[game],
          keyMap: KEY_MAP[game]
        }
        return fixHtml(template.render(tpl, data, { escape: false }))
      })
    })
  }

  window.__GACHA = {
    parse: parse,
    loadDb: loadDb,
    detailHtml: detailHtml,
    statHtml: statHtml,
    stores: { gs: emptyGame(), sr: emptyGame() },
    POOL_NAME: POOL_NAME,
    has: function (game) {
      var s = this.stores[game]
      if (!s) return false
      var n = 0
      Object.keys(s.pools).forEach(function (k) { n += s.pools[k].length })
      return n
    },
    set: function (store) { this.stores = store },
    clear: function () { this.stores = { gs: emptyGame(), sr: emptyGame() } }
  }
})();
