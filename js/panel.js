/* 星盘 · 原生角色面板
   —— 按「终端」风把一次查询结果排成卡片：圆形头像弧光 + 面板属性 + 圣遗物评分。
   数据全部来自 app.js 已经算好的 e（profile / detail / total / grade），不重复算分。 */
(function () {
  const POS_GS = ['生之花', '死之羽', '时之沙', '空之杯', '理之冠']
  const POS_SR = ['头部', '手部', '躯干', '脚部', '位面球', '连结绳']

  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
  const num = (v) => {
    if (v == null) return 0
    const n = parseFloat(String(v).replace(/[,%]/g, ''))
    return isFinite(n) ? n : 0
  }
  const clamp = (v, max) => Math.max(0, Math.min(1, max ? v / max : 0))
  const meter = (k, val, pctVal) => `<div class="meter"><div class="l"><span>${esc(k)}</span><b>${esc(val)}</b></div><div class="t"><i style="width:${(pctVal * 100).toFixed(1)}%"></i></div></div>`
  const MAIN_T = {
    hp: '生命值', hpPct: '生命值%', atk: '攻击力', atkPct: '攻击力%', def: '防御力', defPct: '防御力%',
    mastery: '元素精通', cpct: '暴击率', cdmg: '暴击伤害', recharge: '元素充能效率', heal: '治疗加成',
    dmg: '元素伤害加成', phy: '物理伤害加成', shield: '护盾强效'
  }
  const ELEM_DMG = { pyro: '火伤加成', hydro: '水伤加成', anemo: '风伤加成', electro: '雷伤加成', dendro: '草伤加成', cryo: '冰伤加成', geo: '岩伤加成', physical: '物伤加成', phy: '物伤加成' }
  const ALIAS = { critrate: 'cpct', critdmg: 'cdmg', healeadd: 'heal', healadd: 'heal', elemreaction: 'mastery', elemMastery: 'mastery', energyrecharge: 'recharge', chargeeff: 'recharge' }
  const normKey = (k) => {
    if (!k) return ''
    let x = String(k).replace(/^FIGHT_PROP_/i, '').trim()
    x = x.replace(/Plus$/i, '').replace(/Base$/i, '')
    x = x.charAt(0).toLowerCase() + x.slice(1)
    x = x.replace(/_([a-z])/g, (m, c) => c.toUpperCase())
    return ALIAS[x] || ALIAS[x.toLowerCase()] || x
  }
  const PCT_SET = ['hpPct', 'atkPct', 'defPct', 'cpct', 'cdmg', 'recharge', 'heal', 'dmg', 'phy', 'shield']
  const mainLabel = (m) => {
    if (!m || !m.key) return '—'
    const key = normKey(m.key)
    let base = MAIN_T[key] || ELEM_DMG[key] || key
    if (!MAIN_T[key] && !ELEM_DMG[key] && !/[%]/.test(base)) base = base.replace(/([a-z])$/, '$1').toUpperCase()
    let v = m.value == null ? '' : String(m.value).replace(/\.0$/, '')
    if (v && !/%/.test(v) && PCT_SET.includes(key)) v += '%'
    return base.replace(/%$/, '') + (v ? ' ' + v : '')
  }
  const kvRow = (k, v, tag) => `<div class="r"><span class="k">${esc(k)}</span><span class="v">${esc(v)}${tag ? `<u>${esc(tag)}</u>` : ''}</span></div>`

  function keyTitles (game) {
    try { return MiaoCore.ArtisMark.getKeyTitleMap(game) || {} } catch (e) { return {} }
  }

  function renderPanelCard (e) {
    const box = document.getElementById('panel-card')
    if (!box) return
    if (!e || !e.detail) {
      box.innerHTML = `<div class="card"><div class="ch"><div class="mark"><span>✧</span></div><div><div class="t">未选择角色</div><div class="en">STANDBY</div></div></div>
        <div class="cb"><p class="p-empty">${state.game === 'sr' ? '输入星铁 UID 后，这里显示角色的遗器评分' : '输入 UID 后，这里显示角色的面板与圣遗物评分'}</p></div></div>`
      return
    }
    const isSr = (e.game || state.game) === 'sr'
    const p = e.profile || {}
    const c = e.char
    const eyes = keyTitles(isSr ? 'sr' : 'gs')
    const posName = isSr ? POS_SR : POS_GS
    const items = e.items || {}
    const grade = e.grade || '-'
    const total = e.total != null ? e.total : '-'
    const setData = (() => { try { return p.artis ? p.artis.getSetData() : {} } catch (err) { return {} } })()
    const setNames = (setData.names || []).join(' / ') || '—'
    const setsAbbr = Object.keys(setData.sets || {}).map((n) => `${n} ×${setData.sets[n]}`).join(' + ') || '—'
    const weap = p.weapon || {}

    /* ---- 头像 + 评级 ---- */
    const face = typeof faceOf === 'function' ? faceOf(c.name, isSr ? 'sr' : 'gs') : `assets/meta-gs/character/${c.name}/imgs/face.webp`
    const elemCn = isSr ? (c.elem || '') : ({ pyro: '火', hydro: '水', anemo: '风', electro: '雷', dendro: '草', cryo: '冰', geo: '岩', multi: '多' }[c.elem] || '多')
    const weaponCn = isSr ? (c.weapon || '') : ({ sword: '单手剑', claymore: '双手剑', polearm: '长柄武器', bow: '弓', catalyst: '法器' }[c.weapon] || '')
    const enLine = [elemCn, weaponCn, `Lv.${e.level || '-'}`, isSr ? `星魂${e.cons || 0}` : `${e.cons || 0}命`].filter(Boolean).join(' · ')
    const talent = p.talent ? `${p.talent.a?.level || '-'} / ${p.talent.e?.level || '-'} / ${p.talent.q?.level || '-'}` : ''

    let hero = `<div class="hero">
      <div class="av">
        <div class="av-glow"></div>
        <svg class="av-arc" viewBox="0 0 132 132"><circle cx="66" cy="66" r="64"/></svg>
        <svg class="av-arc two" viewBox="0 0 132 132"><circle cx="66" cy="66" r="64"/></svg>
        <div class="av-core"><img src="${esc(encodeURI(face))}" alt="" loading="lazy" onerror="this.style.opacity=.25"></div>
        <div class="av-el">${esc(elemCn.slice(0, 1))}</div>
        <div class="av-plate"><div class="n">${esc(c.name)}</div><div class="e">${esc(isSr ? 'HSR' : 'GENSHIN')}</div></div>
      </div>
      <div class="hero-right">
        <div class="grade-big"><span class="g-${esc(grade)}">${esc(grade)}</span><small>ARTIFACT SCORE</small></div>
        <div class="rule">${esc(e.rule || '')}</div>
        <div class="tagline">${esc(enLine)}${talent ? ` · 天赋 ${esc(talent)}` : ''}</div>`

    /* ---- 六维条：只用真实面板里有的数 ---- */
    const a = p.attr || {}
    if (!isSr && a.cpct) {
      hero += `<div class="hero-bars">
        ${meter('暴击率', a.cpct, clamp(num(a.cpct), 100))}
        ${meter('暴击伤害', a.cdmg, clamp(num(a.cdmg), 300))}
        ${meter('元素充能', a.recharge, clamp(num(a.recharge) - 100, 150))}
        ${meter('元素精通', a.mastery, clamp(num(a.mastery), 300))}
        ${meter('伤害加成', a.dmg, clamp(num(a.dmg), 120))}
        ${meter('圣遗物均分', (num(total) / 5).toFixed(1), clamp(num(total) / 5, 66))}
      </div>`
    }
    hero += `</div></div>`

    /* ---- 属性表 ---- */
    let attrHtml = ''
    if (!isSr && a.hp) {
      attrHtml = `<div class="sub">ATTRIBUTES / 面板属性</div><div class="kv">
        ${kvRow('生命值', a.hp)}
        ${kvRow('攻击力', a.atk)}
        ${kvRow('防御力', a.def)}
        ${kvRow('元素精通', a.mastery)}
        ${kvRow('暴击率', a.cpct)}
        ${kvRow('暴击伤害', a.cdmg)}
        ${kvRow('元素充能', a.recharge)}
        ${kvRow('伤害加成', a.dmg)}
      </div>`
    } else if (isSr) {
      attrHtml = `<div class="sub">OVERVIEW / 概览</div><div class="kv">
        ${kvRow('总分', total)}
        ${kvRow('评级', grade)}
        ${kvRow('遗器件数', Object.keys(items).filter((k) => items[k]).length + ' 件')}
        ${kvRow('星魂', e.cons || 0)}
      </div>`
    }

    /* ---- 圣遗物逐件评分 ---- */
    const idxs = Object.keys(items).map(Number).sort((x, y) => x - y).filter((i) => items[i] && items[i].main)
    let artiHtml = '<div class="sub">ARTIFACTS / 圣遗物评分</div>'
    idxs.forEach((i) => {
      const it = items[i]
      const nm = it.setName || it.name || posName[i - 1] || ''
      const sub = `${posName[i - 1] || ''} · ${mainLabel(it.main)} · +${it.level != null ? it.level : 0}`
      const im = it.img ? `<img class="im" src="${esc(encodeURI('assets/' + it.img))}" alt="" loading="lazy" onerror="this.style.visibility='hidden'">` : ''
      artiHtml += `<div class="lst"><span class="mk">${String(i).padStart(2, '0')}</span>${im}
        <div class="tx">${esc(nm)}<small>${esc(sub)}</small></div>
        <span class="rv2"><span class="g-${esc(it.markClass || '')}" style="border:0">${esc(it.mark)}</span><em>${esc(it.markClass || '')}</em></span></div>`
    })
    if (artiHtml.indexOf('class="lst"') < 0) artiHtml += '<p class="p-empty">没有可评分的圣遗物</p>'

    /* ---- 套装 + 词条统计 ---- */
    let setHtml = `<div class="sub">SETS / 套装与词条</div>
      <div class="duo">
        <div class="b"><div class="k">SET / 套装</div><div class="v" style="font-size:12px;font-family:var(--sans)">${esc(setNames)}</div><div class="s">${esc(setsAbbr)}</div></div>
        <div class="b"><div class="k">SCORE / 总分</div><div class="v">${esc(total)}</div><div class="s">${esc(grade)} · 五件合计</div></div>
      </div>`
    const allAttr = ((e.detail && e.detail.allAttr) || []).filter((x) => x && x.key)
    if (allAttr.length) {
      setHtml += '<div class="lst" style="display:block;padding:2px 0 0">'
      allAttr.slice(0, 6).forEach((it) => {
        const title = eyes[it.key] || it.key
        const eff = it.eff != null ? it.eff : ''
        const effNum = num(eff)
        setHtml += `<div class="meter" style="margin:11px 0 0"><div class="l"><span>${esc(title)}${eff ? ` · ${esc(eff)} 词条` : ''}</span><b>${esc(it.value)}</b></div><div class="t"><i style="width:${Math.min(100, effNum / 8 * 100).toFixed(0)}%"></i></div></div>`
      })
      setHtml += '</div>'
    }

    /* ---- 武器 ---- */
    let weapHtml = ''
    if (weap.name) {
      const wattrs = Object.keys(weap.attrs || {}).filter((k) => weap.attrs[k]).slice(0, 3)
        .map((k) => `${({ atkBase: '基础攻击', atkPct: '攻击力', hpPct: '生命值', defPct: '防御力', cpct: '暴击率', cdmg: '暴击伤害', recharge: '充能', mastery: '精通', dmg: '伤害', phy: '物伤' }[k] || k)} ${weap.attrs[k]}`).join(' · ')
      weapHtml = `<div class="sub">WEAPON / 武器</div>
        <div class="lst"><span class="mk">W</span>
        <div class="tx">${esc(weap.name)}<small>${esc(`精炼 ${weap.affix || 1} · ${weap.star || 5} 星`)}${wattrs ? ' · ' + esc(wattrs) : ''}</small></div>
        <span class="rv2">Lv.${esc(weap.level || weap.leve || '—')}</span></div>`
    }

    box.innerHTML = `<article class="card">
      <div class="ch">
        <div class="mark"><span>✧</span></div>
        <div><div class="t">${esc(c.name)}</div><div class="en">${esc((isSr ? 'HONKAI STAR RAIL' : 'GENSHIN IMPACT') + ' / ' + (state.uid || 'MANUAL'))}</div></div>
        <div class="rv">${esc((setData.names || [])[0] || '—')}<b>${esc(total)}</b></div>
      </div>
      <div class="cb">${hero}${attrHtml}${artiHtml}${setHtml}${weapHtml}
        <div class="sub">NOTES / 说明</div>
        <p class="empty" style="text-align:left;padding:0">评分口径与 miao-plugin 一致：权重 100 的词条理论最高 46.6 分，沙杯冠附加 25% 主词条分，按位置理论最高分对齐到 66 分，主词条非最优按权重差扣减最多 50%。</p>
      </div>
    </article>`
  }

  window.renderPanelCard = renderPanelCard
})()
