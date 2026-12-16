// Cloudflare Worker：Enka 面板代理（给静态托管的站点提供可用的 UID 查询通道）
// 部署：Workers -> 创建 Worker -> 粘贴本文件 -> 部署，得到 https://<name>.<account>.workers.dev
// 然后访问站点时附加 ?proxy=https://<name>.<account>.workers.dev/?uid={uid}
// 例：https://你的站点/?proxy=https://enka-proxy.example.workers.dev/?uid={uid}
export default {
  async fetch (request) {
    const url = new URL(request.url)
    const uid = (url.searchParams.get('uid') || '').trim()
    const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, OPTIONS' }
    if (request.method === 'OPTIONS') return new Response(null, { headers: cors })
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
