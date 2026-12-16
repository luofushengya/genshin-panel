#!/usr/bin/env python3
# 本地/自有服务器运行：静态站点 + Enka 代理（解决浏览器 CORS）
import http.server, urllib.request, urllib.parse, json, time, os, sys

ROOT = os.path.dirname(os.path.abspath(__file__))
CACHE = {}
TTL = 180

class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT, **kwargs)

    def log_message(self, fmt, *args):
        sys.stderr.write("%s - %s\n" % (self.address_string(), fmt % args))

    def do_GET(self):
        if self.path.startswith('/api/enka'):
            return self.enka()
        return super().do_GET()

    def enka(self):
        qs = urllib.parse.parse_qs(urllib.parse.urlparse(self.path).query)
        uid = (qs.get('uid') or [''])[0]
        if not (uid.isdigit() and len(uid) == 9):
            return self.json(400, {'error': 'invalid uid'})
        hit = CACHE.get(uid)
        if hit and time.time() - hit[0] < TTL:
            return self.json(200, hit[1])
        url = 'https://enka.network/api/uid/%s' % uid
        req = urllib.request.Request(url, headers={'User-Agent': 'genshin-panel-web/1.0', 'Accept': 'application/json'})
        try:
            raw = urllib.request.urlopen(req, timeout=20).read()
            data = json.loads(raw.decode('utf-8'))
        except Exception as e:
            return self.json(502, {'error': 'upstream unavailable', 'detail': str(e)})
        CACHE[uid] = (time.time(), data)
        return self.json(200, data)

    def json(self, code, payload):
        body = json.dumps(payload, ensure_ascii=False).encode('utf-8')
        self.send_response(code)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Cache-Control', 'no-store')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)


class ThreadingServer(http.server.ThreadingHTTPServer):
    daemon_threads = True


if __name__ == '__main__':
    port = int(os.environ.get('PORT', 8899))
    print('serving %s on http://127.0.0.1:%d' % (ROOT, port))
    ThreadingServer(('0.0.0.0', port), Handler).serve_forever()
