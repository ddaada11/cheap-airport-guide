// 通用 TG 频道机场提取器：不依赖固定模板，从任意频道消息里捞「机场名 + 域名 + 价格」
// 用法：npm run tg-extract
// 输出：data/tg-candidates.json
//
// 为什么需要这一版：
//   之前只认 @airportshare 的模板（◽️名称 / ◽️注册地址）。
//   但 jichangtj / jichangcha / dijiajichangtuijian 是资讯型频道，格式完全不同，
//   模板解析器抽到 0 条。这一版改成「从 HTML 的 <a href> 和纯文本里正则捞」。
//
// 提取策略（多路并行，最后去重）：
//   ① <a href="https://..."> 里所有非导航站域名
//   ② 纯文本里的裸域名 / IP:端口
//   ③ 每个域名附近 300 字符内的价格（X元/YG/Z月）

import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const TG_DIR = join(root, 'data', 'tg')
const OUT = join(root, 'data', 'tg-candidates.json')
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0'

const EXCLUDE = [
  /t\.me|telegram|discord|twitter|x\.com|facebook|youtube|youtu\.be|instagram|weibo|bilibili/i,
  /cloudflare|cloudfront|akamai|fastly|jsdelivr|unpkg|gstatic|googleapis|bootstrapcdn/i,
  /crisp\.chat|tawk\.to|livechat|zendesk|intercom/i,
  /githubusercontent|imgur|gravatar|fontawesome|iconfont|github\.com/i,
  /vuejs|reactjs|tailwindcss|vitejs|npmjs|nodejs/i,
  /jichangcha|jichangyyds|clashmetahub|clashshome|clashxiazai|jichangtuijian|bj999|why80|aipages/i,
  /baidu|bing|google|wikipedia|zhihu|juejin|v2ex|csdn|apple\.com|icloud/i,
  /youtube|ytimg|googlevideo/i
]
const isExcluded = (h) => EXCLUDE.some((re) => re.test(h))

/** 从一个频道的 HTML 里捞域名 */
function extractFromHtml(html) {
  const found = new Map() // host -> { ctx: string }
  // ① <a href>
  const re = /<a[^>]+href="(https?:\/\/[^"]+)"[^>]*>([\s\S]*?)<\/a>/gi
  let m
  while ((m = re.exec(html))) {
    try {
      const u = new URL(m[1])
      const h = u.hostname.replace(/^www\./, '').toLowerCase()
      if (!/\./.test(h) || isExcluded(h)) continue
      const label = m[2].replace(/<[^>]+>/g, '').trim().slice(0, 40)
      if (!found.has(h)) found.set(h, { label, url: m[1], ctx: '' })
      else if (label && !found.get(h).label) found.get(h).label = label
    } catch {}
  }
  // ② 纯文本裸域名（含 IP:端口）
  const text = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
  const re2 = /\b((?:[a-z0-9-]+\.)+(?:com|net|org|cc|io|xyz|top|site|club|vip|me|app|pw|ltd|sb|ink|asia|biz|cfd|you|shs|click|men|monster|cloud|link|life|wiki|info|pro|shop|store|online|tech|space|website|fun|host|press|icu|love|work|art|design|dev|page|bond|cyou|sbs|bid|cf|ga|gq|ml|tk|moe|skin|sale|one|cc))\b/gi
  const re3 = /\b(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}(?::\d{2,5})?)\b/g
  for (const rx of [re2, re3]) {
    let mm
    while ((mm = rx.exec(text))) {
      const h = mm[1].toLowerCase()
      if (isExcluded(h)) continue
      const idx = mm.index
      const ctx = text.slice(Math.max(0, idx - 400), Math.min(text.length, idx + 400)).replace(/\s+/g, ' ')
      if (!found.has(h)) found.set(h, { label: '', url: 'https://' + h + '/', ctx })
      else if (!found.get(h).ctx) found.get(h).ctx = ctx
    }
  }
  return found
}

/** 从上下文里抽价格与流量 */
function parseContext(ctx) {
  const out = { prices: [], gb: null, note: '' }
  if (!ctx) return out
  // 价格：X元/YG/Z月 形式的组合
  const re = /(\d+(?:\.\d+)?)\s*元\s*[\/／]?\s*(?:(\d+(?:\.\d+)?)\s*(G|GB|T))?\s*[\/／]?\s*(月|年|季|半年|不限时)?/gi
  let m
  while ((m = re.exec(ctx))) {
    const price = parseFloat(m[1])
    if (price > 500) continue
    let gb = m[2] ? parseFloat(m[2]) : null
    if (m[3] && /t/i.test(m[3]) && gb) gb *= 1024
    out.prices.push({ price, gb, cycle: m[4] || '', raw: m[0].trim() })
  }
  if (/不限时|一次性/.test(ctx)) out.note = '不限时'
  else if (/IEPL|IPLC/i.test(ctx)) out.note = 'IEPL/IPLC'
  else if (/中转/.test(ctx)) out.note = '中转'
  else if (/直连/.test(ctx)) out.note = '直连'
  return out
}

// ── 主流程 ────────────────────────────────────────────────────────────
if (!existsSync(TG_DIR)) {
  console.error('缺 data/tg/，先跑 npm run tg -- --channel xxx')
  process.exit(1)
}
const files = readdirSync(TG_DIR).filter((f) => f.endsWith('.json'))

// 已有仓库里的域名（用来判「是否重复」）
const known = new Set()
for (const f of ['topic-1yuan.mjs', 'topic-2.mjs']) {
  const p = join(root, 'data', f)
  if (!existsSync(p)) continue
  const mod = await import('file://' + p.replace(/\\/g, '/') + '?t=' + Date.now())
  for (const it of mod.default.items || []) {
    for (const h of [it.host, ...(it.hostAlias || [])].filter(Boolean)) known.add(String(h).toLowerCase())
  }
}

const all = new Map() // host -> { channels:Set, label, url, prices, gb, note }
for (const f of files) {
  const ch = f.replace(/\.json$/, '')
  const j = JSON.parse(readFileSync(join(TG_DIR, f), 'utf8'))
  let n = 0
  // 合并该频道的所有分页 HTML（tg-<ch>.html + tg-<ch>-p1.html …）
  let found = new Map()
  const srcDir = join(root, 'ref', 'sources')
  const htmlFiles = existsSync(srcDir)
    ? readdirSync(srcDir).filter(
        (f) => f.endsWith('.html') && (f === `tg-${ch}.html` || f.startsWith(`tg-${ch}-p`))
      )
    : []
  if (htmlFiles.length) {
    for (const hf of htmlFiles) {
      const part = extractFromHtml(readFileSync(join(srcDir, hf), 'utf8'))
      for (const [host, meta] of part) {
        if (!found.has(host)) found.set(host, meta)
        else {
          const cur = found.get(host)
          if (meta.label && !cur.label) cur.label = meta.label
          if (meta.ctx && !cur.ctx) cur.ctx = meta.ctx
        }
      }
    }
  } else {
    const text = (j.items || []).map((i) => i.text || '').join('\n')
    found = extractFromHtml(text)
  }
  for (const [host, meta] of found) {
    n++
    if (!all.has(host)) all.set(host, { host, channels: new Set(), label: '', url: meta.url, prices: [], gb: null, note: '' })
    const cur = all.get(host)
    cur.channels.add(ch)
    if (meta.label && !cur.label) cur.label = meta.label
    const pc = parseContext(meta.ctx)
    if (pc.prices.length && !cur.prices.length) cur.prices = pc.prices
    if (pc.gb && !cur.gb) cur.gb = pc.gb
    if (pc.note && !cur.note) cur.note = pc.note
  }
  console.log(`  ${ch.padEnd(22)} ${j.items?.length || 0} 条消息 → ${found.size} 个域名`)
}

// 排序：被多个频道提到 > 有价格 > 域名短
const items = [...all.values()]
  .map((x) => ({
    host: x.host,
    label: x.label,
    url: x.url,
    channels: [...x.channels],
    channelCount: x.channels.size,
    prices: x.prices.slice(0, 3),
    minPrice: x.prices.length ? Math.min(...x.prices.map((p) => p.price)) : null,
    gb: x.gb,
    note: x.note,
    isNew: !known.has(x.host),
  }))
  .sort((a, b) => b.channelCount - a.channelCount || (a.minPrice ?? 999) - (b.minPrice ?? 999))

const fresh = items.filter((x) => x.isNew)

writeFileSync(
  OUT,
  JSON.stringify(
    { updated: new Date().toISOString(), channels: files.length, total: items.length, newCount: fresh.length, items, fresh },
    null,
    2
  ) + '\n',
  'utf8'
)

console.log(`\n共 ${items.length} 个域名，其中 ${fresh.length} 个**不在现有两个仓库里**`)
console.log('\n=== 新发现（按被几个频道提到排序）===')
for (const x of fresh.slice(0, 40)) {
  const px = x.minPrice != null ? `${x.minPrice}元起` : '—'
  console.log(`  ${String(x.channelCount).padStart(2)}频道 ${px.padEnd(10)} ${x.host.padEnd(34)} ${x.label || x.note}`)
}
