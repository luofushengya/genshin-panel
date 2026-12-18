// Cloudflare Worker：Enka 面板代理（给静态托管的站点提供可用的 UID 查询通道）
// 部署：Workers -> 创建 Worker -> 粘贴本文件 -> 部署，得到 https://<name>.<account>.workers.dev
// 然后访问站点时附加 ?proxy=https://<name>.<account>.workers.dev/?uid={uid}
// 例：https://你的站点/?proxy=https://enka-proxy.example.workers.dev/?uid={uid}
export default {
  async fetch (request) {
    const url = new URL(request.url)
    const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, OPTIONS' }
    if (request.method === 'OPTIONS') return new Response(null, { headers: cors })

    // /lolomi?uid=...&char=...&view=...  代理 lolomi 面板图（它只允许自家 Referer）
    if (url.pathname === '/lolomi') {
      return lolomiProxy(url, cors)
    }

    // 老写法 ?uid=...&game=sr 也走星铁
    if (url.searchParams.get('game') === 'sr') {
      return mihomoProxy(url, cors)
    }

    // /mihomo?uid=...  星铁玩家数据（mihomo 已算好属性/光锥/遗器，省掉自己算面板）
    if (url.pathname === '/mihomo') {
      return mihomoProxy(url, cors)
    }

    // /sricon?p=icon/character/1303.png  星铁图标，走 StarRailRes
    if (url.pathname === '/sricon') {
      return srIconProxy(url, cors)
    }

    const uid = (url.searchParams.get('uid') || '').trim()
    if (!/^\d{9}$/.test(uid)) {
      return new Response(JSON.stringify({ error: 'invalid uid' }), { status: 400, headers: { 'Content-Type': 'application/json', ...cors } })
    }
    const cache = caches.default
    const key = new Request(url.toString(), { method: 'GET' })
    let res = await cache.match(key)
    if (!res) {
      const upstream = await fetch(`https://enka.network/api/uid/${uid}`, { headers: { 'User-Agent': 'genshin-panel-web/1.0' } })
      const body = await upstream.text()
      res = new Response(body, {
        status: upstream.status,
        headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=180', ...cors }
      })
      if (upstream.ok) await cache.put(key, res.clone())
    }
    return res
  }
}

// 代理 lolomi.cn 的面板图（它校验 Referer 必须是 lolomi.cn，浏览器直连会被 403）
async function lolomiProxy (url, cors) {
  const uid = (url.searchParams.get('uid') || '').trim()
  const char = (url.searchParams.get('char') || '').trim()
  const view = (url.searchParams.get('view') || '伤害').trim()
  if (!/^\d{9}$/.test(uid) || !char) {
    return new Response('invalid params', { status: 400, headers: cors })
  }
  const cacheKey = new Request(`https://lolomi-proxy.internal/${uid}/${encodeURIComponent(char)}/${encodeURIComponent(view)}`)
  let hit = null
  try {
    hit = await caches.default.match(cacheKey)
  } catch (e) { hit = null }
  if (hit) return hit

  const upstreamUrl = `https://lolomi.cn/api/panel?uid=${encodeURIComponent(uid)}&char=${encodeURIComponent(char)}&view=${encodeURIComponent(view)}`
  let upstream
  try {
    upstream = await fetch(upstreamUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Linux; Android 13; Pixel) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36',
        Referer: 'https://lolomi.cn/',
        Accept: 'image/avif,image/webp,image/jpeg,image/*,*/*'
      }
    })
  } catch (e) {
    return new Response('upstream error: ' + e.message, { status: 502, headers: cors })
  }
  if (!upstream.ok) {
    return new Response('lolomi ' + upstream.status, { status: upstream.status, headers: cors })
  }
  const body = await upstream.arrayBuffer()
  const res = new Response(body, {
    status: 200,
    headers: {
      'Content-Type': upstream.headers.get('Content-Type') || 'image/jpeg',
      'Cache-Control': 'public, max-age=1800',
      ...cors
    }
  })
  try { await caches.default.put(cacheKey, res.clone()) } catch (e) { /* cache 失败不影响返回 */ }
  return res
}

// 星铁玩家数据：mihomo.me 已经把属性、光锥、遗器、套装效果都算好/翻好了，直接代理过来最省事
async function mihomoProxy (url, cors) {
  const uid = (url.searchParams.get('uid') || '').trim()
  if (!/^[1-9]\d{7,8}$/.test(uid)) {
    return new Response(JSON.stringify({ error: 'invalid uid' }), { status: 400, headers: { 'Content-Type': 'application/json', ...cors } })
  }
  const key = new Request(`https://sr-data.internal/${uid}`)
  let hit = null
  try { hit = await caches.default.match(key) } catch (e) { hit = null }
  if (hit) return new Response(hit.body, { status: hit.status, headers: { ...Object.fromEntries(hit.headers), ...cors } })

  let upstream
  try {
    upstream = await fetch(`https://api.mihomo.me/sr_info_parsed/${uid}?lang=chs`, {
      headers: { 'User-Agent': 'genshin-panel-web/1.0' }
    })
  } catch (e) {
    return new Response(JSON.stringify({ error: 'upstream error: ' + e.message }), { status: 502, headers: { 'Content-Type': 'application/json', ...cors } })
  }
  const body = await upstream.text()
  const res = new Response(body, {
    status: upstream.status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=180', ...cors }
  })
  if (upstream.ok) { try { await caches.default.put(key, res.clone()) } catch (e) { /* 忽略 */ } }
  return res
}

// 星铁图标：StarRailRes 仓库里的 png，先 jsDelivr 再 raw.githubusercontent，边缘缓存一个月
async function srIconProxy (url, cors) {
  const p = (url.searchParams.get('p') || '').replace(/^\/+/, '')
  if (!p || p.includes('..') || !/^[A-Za-z0-9_\-./]+$/.test(p)) {
    return new Response('bad path', { status: 400, headers: cors })
  }
  const key = new Request(`https://sr-icon.internal/${p}`)
  let hit = null
  try { hit = await caches.default.match(key) } catch (e) { hit = null }
  if (hit) return hit

  const sources = [
    `https://cdn.jsdelivr.net/gh/Mar-7th/StarRailRes@master/${p}`,
    `https://raw.githubusercontent.com/Mar-7th/StarRailRes/master/${p}`
  ]
  for (const src of sources) {
    let upstream
    try {
      upstream = await fetch(src, { headers: { 'User-Agent': 'genshin-panel-web/1.0' } })
    } catch (e) { continue }
    if (!upstream.ok) continue
    const body = await upstream.arrayBuffer()
    const res = new Response(body, {
      status: 200,
      headers: {
        'Content-Type': upstream.headers.get('Content-Type') || 'image/png',
        'Cache-Control': 'public, max-age=2592000',
        ...cors
      }
    })
    try { await caches.default.put(key, res.clone()) } catch (e) { /* 忽略 */ }
    return res
  }
  return new Response('icon not found', { status: 404, headers: cors })
}
