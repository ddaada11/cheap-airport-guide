// 首页价格扫描：对一批域名抓首页，提取页面上直接展示的价格
// 用法：node scripts/price-scan.mjs <input.json> [output.json]
// input.json: [{host}, ...] 或 ['host', ...]
// 只抓首页（不逐页翻），提取「X元/月」「X元/年」「¥X」等

import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const inFile = process.argv[2]
const outFile = process.argv[3] || join(root, 'data', 'price-scan.json')

const raw = JSON.parse(readFileSync(inFile, 'utf8'))
const items = (Array.isArray(raw) ? raw : raw.items || []).map((x) =>
  typeof x === 'string' ? { host: x } : x
)

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'

/** 从 HTML 里提取价格 */
function extractPrices(html) {
  const text = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&yen;/g, '¥')
    .replace(/\s+/g, ' ')

  const out = []
  // ¥12 / 12元 / 12 元 配合 /月 /年
  const re = /(?:[¥￥]\s*(\d+(?:\.\d+)?)|(\d+(?:\.\d+)?)\s*元)\s*(?:\/?\s*(\d+(?:\.\d+)?)\s*(G|GB|T))?\s*(?:\/|每)?\s*(月|年|季|半年)?/gi
  let m
  while ((m = re.exec(text))) {
    const price = parseFloat(m[1] || m[2])
    if (!(price > 0 && price < 1000)) continue
    let gb = m[3] ? parseFloat(m[3]) : null
    if (m[4] && /^t$/i.test(m[4]) && gb) gb *= 1024
    const cyc = m[5] || ''
    out.push({ price, gb, cyc, raw: m[0].trim() })
  }
  // 去重
  const seen = new Set()
  return out.filter((p) => {
    const k = `${p.price}|${p.gb}|${p.cyc}`
    if (seen.has(k)) return false
    seen.add(k)
    return true
  })
}

/** 判断像不像「月付几元」的低价档 */
function isCheapTier(prices) {
  if (!prices.length) return false
  const min = Math.min(...prices.map((p) => p.price))
  return min > 0 && min <= 10
}

async function check(item) {
  const host = item.host
  try {
    const res = await fetch('https://' + host + '/', {
      headers: { 'user-agent': UA, accept: 'text/html,*/*' },
      redirect: 'follow',
      signal: AbortSignal.timeout(12000),
    })
    const html = (await res.text()).slice(0, 60000)
    const prices = extractPrices(html)
    const title = (/<title[^>]*>([\s\S]*?)<\/title>/i.exec(html) || [])[1]?.trim().slice(0, 50) || ''
    return { host, code: res.status, title, prices: prices.slice(0, 12), min: prices.length ? Math.min(...prices.map((p) => p.price)) : null }
  } catch (e) {
    return { host, code: 0, err: String(e.message || e).slice(0, 40), prices: [], min: null }
  }
}

const results = []
let done = 0
const q = [...items]
const CONC = 12
async function worker() {
  while (q.length) {
    const it = q.shift()
    const r = await check(it)
    results.push(r)
    done++
    if (r.prices.length) {
      console.log(`💰 ${r.host.padEnd(32)} ${r.prices.slice(0, 3).map((p) => p.raw).join(' | ')}`)
    }
  }
}
console.log(`扫描 ${items.length} 个站首页...\n`)
await Promise.all(Array.from({ length: Math.min(CONC, items.length) }, worker))

const withPrice = results.filter((r) => r.prices.length).sort((a, b) => a.min - b.min)
const cheap = withPrice.filter((r) => isCheapTier(r.prices))

writeFileSync(
  outFile,
  JSON.stringify({ updated: new Date().toISOString(), total: results.length, withPrice: withPrice.length, cheap: cheap.length, items: results }, null, 2) + '\n',
  'utf8'
)

console.log(`\n首页有价格的 ${withPrice.length} 个，其中最低价 ≤10 元的 ${cheap.length} 个 → ${outFile}`)
console.log('\n=== 最低价 ≤10 元 ===')
for (const r of cheap) {
  console.log(`  ${String(r.min).padStart(5)}元 ${r.host.padEnd(32)} ${r.title.slice(0, 24)}  [${r.prices.slice(0, 3).map((p) => p.raw).join(' / ')}]`)
}
