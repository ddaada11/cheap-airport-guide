// 快速批量扫描：对大量候选域名做存活 + 面板特征判定
// 用法：node scripts/bulk-scan.mjs <input.json> [output.json]
// input.json: [{host: 'x.com'}, ...] 或 ['x.com', ...]
// 特点：只做轻量判定（DNS + HTTP + 面板特征），并发 20，超时 8 秒

import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const inFile = process.argv[2]
const outFile = process.argv[3] || join(root, 'data', 'bulk-scan.json')
if (!inFile) {
  console.error('用法: node scripts/bulk-scan.mjs <input.json> [output.json]')
  process.exit(1)
}

const raw = JSON.parse(readFileSync(inFile, 'utf8'))
const hosts = [...new Set(
  (Array.isArray(raw) ? raw : raw.items || []).map((x) => (typeof x === 'string' ? x : x.host)).filter(Boolean)
)]

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
const PARKED = /domain (?:is |may be )?for sale|buy this domain|this website is for sale|sedoparking|godaddy\.com\/forsale|dan\.com|域名(?:正在|已)?(?:出售|转让)/i
const PANEL = /v2board|xboard|id="app"|id="root"|#\/(?:login|register|plan)/i
const PANEL2 = /(?:登录|登入|注册|忘记密码|订阅|套餐|流量|节点)/g

async function check(host) {
  const t0 = Date.now()
  try {
    const res = await fetch('https://' + host + '/', {
      headers: { 'user-agent': UA, accept: 'text/html,*/*' },
      redirect: 'follow',
      signal: AbortSignal.timeout(8000),
    })
    const ms = Date.now() - t0
    const html = (await res.text()).slice(0, 8000)
    if (PARKED.test(html)) return { host, verdict: 'parked', code: res.status, ms }
    const ok = [200, 301, 302, 403].includes(res.status)
    if (!ok) return { host, verdict: 'http' + res.status, code: res.status, ms }
    const panelHits = (html.match(PANEL2) || []).length
    if (PANEL.test(html) || panelHits >= 3) return { host, verdict: 'panel', code: res.status, ms, hits: panelHits }
    if (html.length < 200) return { host, verdict: 'empty', code: res.status, ms }
    return { host, verdict: 'unknown', code: res.status, ms }
  } catch (e) {
    return { host, verdict: 'dead', code: 0, ms: Date.now() - t0, note: String(e.message || e).slice(0, 30) }
  }
}

const results = []
let done = 0
const q = [...hosts]
const CONC = 20
async function worker() {
  while (q.length) {
    const h = q.shift()
    const r = await check(h)
    results.push(r)
    done++
    if (r.verdict === 'panel') console.log(`✅ ${h}`)
  }
}
console.log(`扫描 ${hosts.length} 个域名，并发 ${CONC}...`)
await Promise.all(Array.from({ length: Math.min(CONC, hosts.length) }, worker))

const panels = results.filter((r) => r.verdict === 'panel')
const stat = {}
for (const r of results) stat[r.verdict] = (stat[r.verdict] || 0) + 1
writeFileSync(outFile, JSON.stringify({ updated: new Date().toISOString(), total: results.length, stat, panels, all: results }, null, 2) + '\n', 'utf8')
console.log(`\n完成。${JSON.stringify(stat)}`)
console.log(`真面板 ${panels.length} 个 → ${outFile}`)
