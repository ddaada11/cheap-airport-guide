// 友链爬取：从已知机场官网的页脚/关于页提取外链，滚雪球式发现新机场
// 用法：npm run crawl-friends
// 产出：data/friend-links.json
//
// 为什么有效：每家机场官网底部常列「友链 / 合作伙伴」，那是机场圈内部的交叉引用。
// 从一个站能爬到 5~10 家，质量比抄清单高——因为是被同行认可的站，不是自吹的站。
//
// 过滤：只保留「像机场面板」的链接（排除 CDN、客服工具、支付、统计、社交平台）

import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const OUT = join(root, 'data', 'friend-links.json')

const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'

/** 已知站点的种子（两个仓库里所有机场的域名） */
const SEEDS = [
  // 第一期（便宜档）
  'xn--4gq62f52gdss.top',
  'app.fanqiangxia.com',
  'hhneko.xyz',
  'xn--wtq35pfyd55o.co',
  'edu.uodoo.bid',
  'feiniaoyun.xyz',
  // 第二期（专线档）
  'avbiu.azjstq.xyz',
  'sygzfd.kexintztz2.xyz',
  'plmxs.fjumpy.mom',
  'love3.p6m6.com',
  'safvsf.erercatbiu.ink'
]

/** 这些域名不是机场，是基础设施 / 社交 / 工具，一律排除 */
const EXCLUDE = [
  // 社交 / 通讯
  /t\.me|telegram|discord|twitter|x\.com|facebook|youtube|instagram|weibo/i,
  // 基础设施 / CDN / 静态资源
  /cloudflare|cloudfront|akamai|fastly|jsdelivr|unpkg|cdn\.|gstatic|googleapis|bootstrapcdn/i,
  // 客服 / 统计 / 支付
  /crisp\.chat|tawk\.to|livechat|zendesk|intercom|51\.la|baidu\.com|cnzz|umeng|ga-analytics|google-analytics/i,
  // 图床 / 图标
  /githubusercontent|imgur|gravatar|fontawesome|iconfont/i,
  // 框架官方
  /vuejs|reactjs|tailwindcss|vitejs|npmjs|nodejs/i,
  // 已知导航站 / 测评站（不算机场）
  /jichangcha|jichangyyds|clashmetahub|clashshome|clashxiazai|jichangtuijian|bj999|why80/i,
  // 搜索引擎 / 百科
  /baidu|bing|google|wikipedia|zhihu|juejin|v2ex|csdn/i
]

const isExcluded = (h) => EXCLUDE.some((re) => re.test(h))

/** 判断一个 URL 是否像机场面板 */
async function looksLikeAirport(host) {
  try {
    const res = await fetch('https://' + host + '/', {
      headers: { 'user-agent': UA, accept: 'text/html' },
      redirect: 'follow',
      signal: AbortSignal.timeout(12000),
    })
    if (!res.ok && res.status !== 403) return { ok: false, reason: 'HTTP ' + res.status }
    const html = (await res.text()).slice(0, 20000)
    // 停放页判定
    if (/domain (?:is |may be )?for sale|sedoparking|godaddy\.com\/forsale|域名出售/i.test(html)) {
      return { ok: false, reason: '停放页' }
    }
    // 机场面板特征
    const hits = [
      /v2board|xboard/i,
      /#\/(?:login|register|plan|dashboard)/i,
      /(?:登录|登入|注册|忘记密码)/,
      /(?:订阅|套餐|流量|节点)/,
      /(?:clash|v2ray|shadowrocket|sing-box|hysteria)/i
    ].filter((re) => re.test(html)).length
    const title = (/<title[^>]*>([\s\S]*?)<\/title>/i.exec(html) || [])[1]?.trim().slice(0, 40) || ''
    return { ok: hits >= 2, reason: `特征 ${hits} 项`, title, hits }
  } catch (e) {
    return { ok: false, reason: String(e.message || e).slice(0, 40) }
  }
}

/** 从一个站点抓所有外链 */
async function extractLinks(host) {
  const found = new Set()
  const paths = ['/', '/about', '/#/about', '/docs', '/links']
  for (const p of paths) {
    try {
      const res = await fetch('https://' + host + p, {
        headers: { 'user-agent': UA, accept: 'text/html' },
        redirect: 'follow',
        signal: AbortSignal.timeout(15000),
      })
      if (!res.ok && res.status !== 403) continue
      const html = await res.text()
      const re = /href=["'](https?:\/\/[^"'\s>]+)["']/gi
      let m
      while ((m = re.exec(html))) {
        try {
          const u = new URL(m[1])
          const h = u.hostname.replace(/^www\./, '').toLowerCase()
          if (h === host) continue
          if (!/\./.test(h)) continue
          if (isExcluded(h)) continue
          found.add(h)
        } catch {}
      }
    } catch {}
  }
  return [...found]
}

// ── 主流程 ────────────────────────────────────────────────────────────
const results = []
const candidates = new Map() // host -> { from: Set<seed> }

console.log(`从 ${SEEDS.length} 个种子站爬友链...\n`)

for (const seed of SEEDS) {
  const links = await extractLinks(seed)
  results.push({ seed, found: links.length, links })
  console.log(`  ${seed.padEnd(30)} 抓到 ${links.length} 个外链`)
  for (const h of links) {
    if (!candidates.has(h)) candidates.set(h, { from: new Set() })
    candidates.get(h).from.add(seed)
  }
}

console.log(`\n去重后 ${candidates.size} 个候选域名，开始验证是否机场...\n`)

const verified = []
let i = 0
for (const [host, meta] of candidates) {
  i++
  const r = await looksLikeAirport(host)
  const tag = r.ok ? '✅' : '  '
  console.log(`[${String(i).padStart(2)}/${candidates.size}] ${tag} ${host.padEnd(32)} ${r.title || r.reason}`)
  if (r.ok) {
    verified.push({
      host,
      title: r.title || '',
      from: [...meta.from],
      fromCount: meta.from.size,
      hits: r.hits,
    })
  }
}

verified.sort((a, b) => b.fromCount - a.fromCount || a.host.localeCompare(b.host))

writeFileSync(
  OUT,
  JSON.stringify(
    {
      updated: new Date().toISOString(),
      seeds: SEEDS.length,
      candidates: candidates.size,
      verified: verified.length,
      note: 'verified = 页面有 2 项以上机场面板特征（登录/注册/订阅/套餐/Clash 等），且不是域名停放页',
      items: verified,
      raw: results,
    },
    null,
    2
  ) + '\n',
  'utf8'
)

console.log(`\n✔ ${verified.length} 个确认是机场 → ${OUT}`)
if (verified.length) {
  console.log('\n=== 新发现（按被几个种子站引用排序）===')
  for (const v of verified) {
    console.log(`  ${String(v.fromCount).padStart(2)} 个站引用  ${v.host.padEnd(32)} ${v.title}`)
  }
}
