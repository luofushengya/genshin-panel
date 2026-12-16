# 原神面板评分 · GitHub Pages 部署包

纯静态站点 + 一个 Cloudflare Worker 代理。三步上线。

## 一、推到 GitHub

```bash
cd 本目录
git init -b main
git add .
git commit -m "genshin panel scorer"
git remote add origin git@github.com:你的用户名/仓库名.git
git push -u origin main
```

> 仓库需要是 **Public**（免费账号的 Pages 只对公开仓库开放）。目录里已含 `.nojekyll`，别删。

## 二、开 Pages

仓库 **Settings → Pages** → Source 选 `Deploy from a branch` → 分支 `main`、目录 `/ (root)` → Save。

一两分钟后访问：

```
https://你的用户名.github.io/仓库名/
```

此时界面、图鉴、手动录入、粘贴 Enka JSON、导出 PNG 都可用；**输入 UID 查询会失败**，因为静态托管没有后端代理。

## 三、配 Worker（让 UID 查询可用）

1. 打开 <https://dash.cloudflare.com> → **Workers & Pages** → **Create** → **Worker**
2. 把 `tools/enka-worker.js` 全文粘进编辑器，**Deploy**
3. 得到形如 `https://enka-proxy.你的账号.workers.dev` 的地址
4. 回到站点，点右上角的 **⚙ 代理设置**，填入：

```
https://enka-proxy.你的账号.workers.dev/?uid={uid}
```

5. 点「保存并测试」——显示「连通正常，返回 N 个角色」即成功。地址存在浏览器 localStorage，换设备或清缓存后需要重填。

也可以不改设置，直接在地址后面加一次参数：

```
https://你的用户名.github.io/仓库名/?proxy=https://enka-proxy.你的账号.workers.dev/?uid={uid}
```

## 本地运行（不用 Worker）

```bash
python3 tools/server.py       # http://127.0.0.1:8899
```

`tools/server.py` 同时提供静态文件与 `/api/enka` 代理（带 3 分钟缓存），本机打开即可直接查 UID。

## 数据与算法来源

- 评分算法、评分模板、字体与图标：**miao-plugin**（MIT），`js/miao-core.js` 由其 `ArtisMark.js`、`ArtisMarkCfg.js` 与 77 个角色规则经 esbuild 打包
- 渲染版式：**Yunzai-Bot（云崽）** 的 puppeteer + art-template 约定
- 功能设计参考：**yenai-plugin（椰奶）**
- 面板数据：**Enka.Network** 公开接口；套装 `setId` 映射来自 genshin-db

## 目录

```
index.html  css/  js/  data/  assets/     站点本体
tools/server.py                           本地服务（静态 + Enka 代理）
tools/enka-worker.js                      Cloudflare Worker 代理
.nojekyll                                 关闭 Jekyll 构建
```

## 评分口径

以权重 100 的词条理论最高分 46.6 为基准；沙／杯／冠附加 25% 主词条评分；按位置理论最高分对齐到 66 分；主词条非最优按权重差比例扣减（最多 50%）。评级 D / C / B / A / S / SS / SSS / ACE / MAX。
