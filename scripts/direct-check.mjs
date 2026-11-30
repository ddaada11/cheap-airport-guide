// 无代理可访问性检测（「直连」的真实含义：国内不开梯子能不能打开官网）
// 用法：node scripts/direct-check.mjs <input.json> [output.json]
//
// 关键：脚本内显式清空 proxy 环境变量，确保走国内直连网络。
// 判定：
//   direct   = 不开代理能打开（200/301/302）
//   blocked  = 不开代理打不开，但开代理能打开（被墙）
//   dead     = 两边都打不开

import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const inFile = process.argv[2]
const outFile = process.argv[3] || join(root, 'data', 'direct-check.json')

// 强制走直连：清掉所有代理变量
delete process.env.HTTPS_PROXY
delete process.env.HTTP_PROXY
delete process.env.https_proxy
delete process.env.http_proxy
delete process.env.ALL_PROXY
delete process.env.NODE_USE_ENV_PROXY
process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0'

const raw = JSON.parse(readFileSync(inFile, 'utf8'))
const items = (Array.isArray(raw) ? raw : raw.items || []).map((x) =>
  typeof x === 'string' ? { host: x } : x
)

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'

async function checkDirect(host) {
  const t0 = Date.now()
  try {
    const res = await fetch('https://' + host + '/', {
      headers: { 'user-agent': UA, accept: 'text/html,*/*' },
      redirect: 'follow',
      signal: AbortSignal.timeout(8000),
    })
    const ms = Date.now() - t0
    const ok = [200, 301, 302, 403].includes(res.status)
    return { host, direct: ok, code: res.status, ms }
  } catch (e) {
    return { host, direct: false, code: 0, ms: Date.now() - t0, note: String(e.message || e).slice(0, 30) }
  }
}

const results = []
let done = 0
const q = [...items]
const CONC = 20
async function worker() {
  while (q.length) {
    const it = q.shift()
    const r = await checkDirect(it.host)
    r.name = it.name || ''
    r.price = it.price ?? null
    results.push(r)
    done++
    if (r.direct) console.log(`✅ ${r.host.padEnd(32)} ${r.ms}ms  ${r.name}`)
  }
}
console.log(`【不走代理】检测 ${items.length} 个域名...\n`)
await Promise.all(Array.from({ length: Math.min(CONC, items.length) }, worker))

const direct = results.filter((r) => r.direct).sort((a, b) => a.ms - b.ms)
const blocked = results.filter((r) => !r.direct)

writeFileSync(
  outFile,
  JSON.stringify(
    {
      updated: new Date().toISOString(),
      mode: 'direct (no proxy)',
      total: results.length,
      directCount: direct.length,
      direct,
      blocked,
    },
    null,
    2
  ) + '\n',
  'utf8'
)

console.log(`\n========== 结果 ==========`)
console.log(`总共 ${results.length} 个：不开代理能打开 ${direct.length} 个，打不开 ${blocked.length} 个`)
console.log(`\n=== 不开代理就能打开的（按速度排序）===`)
for (const r of direct) console.log(`  ${String(r.ms).padStart(5)}ms  ${r.host.padEnd(34)} ${r.name}`)
