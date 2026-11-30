// 第三期 README 生成器（直连低价机场 · 免费试用前置）
// 用法：npm run readme3
// 输出：repo3/README.md
//
// 结构：试用清单在前（读者最想先白嫖）→ 直连机场列表 → FAQ → 互链

import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import topic from '../data/topic-3.mjs'
import trials from '../data/trials.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const OUT_DIR = join(root, 'repo3')
const OUT = join(OUT_DIR, 'README.md')
const AFF = join(root, 'data', 'my-aff.json')

mkdirSync(OUT_DIR, { recursive: true })

let mine = {}
if (existsSync(AFF)) {
  try {
    mine = JSON.parse(readFileSync(AFF, 'utf8')).aff || {}
  } catch {}
}

const strip = (h) => String(h || '').replace(/^www\./i, '').toLowerCase()
const usableCode = (v) => !!v && v !== 'FILL_ME' && !/^YOUR_CODE/.test(v)

function myAffFor(host) {
  const h = strip(host)
  if (!h) return null
  for (const [k, v] of Object.entries(mine)) {
    const kk = strip(k)
    if (!kk || kk.startsWith('_')) continue
    if (h === kk || h.endsWith('.' + kk)) return v
  }
  return null
}

function withMyCode(url, code) {
  if (!url) return ''
  if (!usableCode(code)) return url
  if (/[?&](code|aff|ref|invite|invite_code)=/.test(url)) {
    return url.replace(/([?&](?:code|aff|ref|invite|invite_code)=)[^&#]*/i, `$1${code}`)
  }
  return url + (url.includes('?') ? '&' : '?') + 'code=' + code
}

const pending = new Set()

function resolve(it) {
  const hosts = [it.host, ...(it.hostAlias || [])].filter(Boolean)
  let my = null
  for (const h of hosts) {
    my = myAffFor(h)
    if (my) break
  }
  if (my && usableCode(my.code)) return { url: my.url || withMyCode(it.url, my.code), isMine: true }
  if (it.url && usableCode(it.code)) return { url: withMyCode(it.url, it.code), isMine: true }
  if (it.url) pending.add(it.name)
  return { url: it.url || '', isMine: false }
}

const MONTHS = { 月: 1, 季: 3, 半年: 6, 年: 12, 两年: 24, 三年: 36 }
const perGbOf = (p) => {
  if (!p || p.gb == null || p.price == null) return null
  const m = MONTHS[p.cycle] ?? 1
  return +(p.price / (p.gb * m)).toFixed(5)
}
const cycleTxt = (c) => ({ 月: '元/月', 年: '元/年', 季: '元/季', 半年: '元/半年', 两年: '元/两年', 不限时: '元' }[c] || `元/${c}`)

const L = []
const push = (...xs) => L.push(...xs)

const firstPriced = (it) => it.plans.find((p) => p.price != null) || it.plans[0]
const sorted = [...topic.items].sort((a, b) => (perGbOf(firstPriced(a)) ?? 99) - (perGbOf(firstPriced(b)) ?? 99))

// ===== 标题（含梯子 / VPN 关键词）=====
push(`# ${topic.title}`, '')
push(
  '> 免费梯子、一元梯子、一元 VPN、低价机场、直连机场 —— 这份清单专挑**能免费试用**的，' +
    '先白嫖再决定买不买。「直连」指**国内不挂梯子就能打开官网**，官网都进不去就没法注册。',
  ''
)
push(`**数据核对：${topic.updated}**　｜　免费试用 **${trials.length}** 家　｜　直连可打开 **${topic.items.length}** 家`, '')
push('')
for (const p of topic.intro || []) push(p, '')
push('---', '')

// ===== 一、免费试用（放最前）=====
if (trials.length) {
  push('## 一、免费试用清单（先白嫖，再决定买不买）', '')
  push(
    '> 试用比价格更能降低决策成本——先白嫖几天，把自己常用的网站（YouTube 4K、ChatGPT、GitHub）测一遍，' +
      '比看十篇评测都准。**「需梯子」= 官网国内直连打不开，要先有别的梯子才能注册。**',
    ''
  )
  push('| 机场 | 类型 | 额度 | 国内直连 | 说明 | 入口 |')
  push('| :--- | :---: | :--- | :---: | :--- | :---: |')
  for (const t of trials) {
    let my = myAffFor(t.host)
    if (!my) for (const h of t.hostAlias || []) if ((my = myAffFor(h))) break
    const url = my && usableCode(my.code) ? my.url || withMyCode(t.url, my.code) : withMyCode(t.url, t.code)
    push(
      `| **${t.name}** | ${t.kind || '试用'} | ${t.trial} | ${t.needProxy ? '❌ 需梯子' : '✅ 可直连'} | ${t.detail} | ${
        url ? `[注册](${url})` : '—'
      } |`
    )
  }
  push('')
  push('> 试用额度以官网注册后实际显示为准。这一列「国内直连」逐个实测过，没猜。', '')
  push('---', '')
}

// ===== 二、直连机场对比 =====
push('## 二、直连可打开的机场（按每 GB 单价排序）', '')
push('| 机场 | 入门价 | 流量 | 每 GB | 线路 | 国内直连 | 入口 |')
push('| :--- | ---: | ---: | ---: | :--- | :---: | :---: |')
for (const it of sorted) {
  const r = resolve(it)
  const p0 = firstPriced(it)
  push(
    `| **${it.name}** | ${p0.price != null ? p0.price + ' ' + cycleTxt(p0.cycle) : '面板内查看'} | ${p0.gb}G | ${
      perGbOf(p0) ?? '—'
    } | ${it.line} | ✅ | ${r.url ? `[注册](${r.url})` : '—'} |`
  )
}
push('')
push('> 每 GB = 总价 ÷（月流量 × 月数）。年付按 12 个月摊。', '')
push('---', '')

// ===== 三、逐家介绍 =====
push('## 三、逐家介绍', '')
for (const it of sorted) {
  const r = resolve(it)
  push(`### ${it.name}：${it.tagline}`, '')
  push(`**线路**：${it.line}　｜　**价格核对**：${it.priceAt}${it.directNote ? '　｜　**直连实测**：' + it.directNote : ''}`, '')
  push('')
  push('| 套餐 | 价格 | 周期 | 流量 | 每 GB | 备注 |')
  push('| :--- | ---: | :---: | ---: | ---: | :--- |')
  for (const p of it.plans) {
    push(
      `| ${p.name} | ${p.price != null ? p.price + ' 元' : '面板内查看'} | ${p.cycle} | ${
        p.gb != null ? p.gb + 'G' : '—'
      } | ${perGbOf(p) ?? '—'} | ${p.note || ''} |`
    )
  }
  push('')
  push('**优点：**', '')
  for (const x of it.pros) push(`- ✅ ${x}`)
  push('')
  if (it.best) push(`🎯 **适合**：${it.best}`, '')
  if (r.url) {
    const codeHint = it.codeOnly && it.code ? `　👉 **注册时邀请码填：\`${it.code}\`**` : ''
    push(`👉 **注册入口**：[${it.name}](${r.url})${r.isMine || it.codeOnly ? '' : '　⚠️ 待填邀请码'}${codeHint}`, '')
  }
  push('')
}
push('---', '')

// ===== 四、三步上手 =====
if (topic.steps?.length) {
  push('## 四、三步上手', '')
  topic.steps.forEach((s, i) => {
    push(`**${i + 1}. ${s.title}**`, '')
    push(s.desc, '')
  })
  push('---', '')
}

// ===== 五、FAQ =====
push('## 五、常见问题', '')
push('### 免费梯子 / 免费试用机场靠谱吗？')
push(
  '试用额度一般只够测通断，不适合长期用。它的正确用法是：先白嫖几天，确认「你常用的网站能打开、速度能接受」，再决定买哪家。' +
    '别指望免费梯子长期稳定——这个价位的成本摆在那。',
  ''
)
push('### 「直连」是什么意思？')
push(
  '这期说的是「国内不挂梯子能打开机场官网」。不是线路类型，是可达性。' +
    '很多人第一次买机场的困境是：官网自己就得翻墙才能进，那根本没法注册。',
  ''
)
push('### 一元 VPN 和一元梯子有什么区别？')
push(
  '本质是同一个东西的不同叫法。「梯子 / 机场」通常指用订阅链接 + Clash / v2rayN / 小火箭这类客户端；' +
    '「VPN」在市面上有一半是套壳机场。看价格和协议就行，别被名字绕晕。',
  ''
)
push('### 为什么只有这么几家？')
push(
  '我把 142 家机场官网用国内直连网络逐个测了，只有 12 家能打开；再要求「官网明码标价」，剩 2 家。' +
    '不是我不找，是这个价位的站大部分官网本身就要梯子才能访问。',
  ''
)
push('### 有免费试用的站，为什么大多标了「需梯子」？')
push(
  '实测 27 个有试用的候选中，国内直连能打开官网的是 0 个，后来作者在国内网络补测到星辰VPN可直连。' +
    '其余的官网和线路一起被墙，必须先用别的梯子才能进官网注册。这个矛盾我没法靠写作解决，只能如实标出来。',
  ''
)
push('### 订阅怎么导入 Clash / 小火箭？')
push('1. 在机场后台复制**订阅链接**（那一长串 URL，不是二维码）。', '')
push('2. Windows 装 Clash Verge，安卓装 FlClash，iOS 装 Shadowrocket 或免费的 Karing。', '')
push('3. 客户端里「导入订阅」→ 粘贴 → 更新 → 选延迟最低的节点。', '')
push('4. 订阅链接等同于账号密码，**不要发给任何人**。', '')
push('')
push('### 为什么不推荐一次买三年？')
push('这个价位的机场平均寿命以月计。年付已经是它给你的最大让利，买更长周期省的钱比不上它中途消失的概率。', '')
push('---', '')

// ===== 六、互链 =====
push('## 六、另外两份清单', '')
push('| 清单 | 价格带 | 适合谁 |')
push('| :--- | ---: | :--- |')
push('| [便宜机场推荐](https://github.com/ddaada11/cheap-airport-guide) | 1~6 元/月 | 更广的低价档合集 |')
push('| [稳定机场推荐](https://github.com/ddaada11/stable-airport-guide) | 15~200 元/月 | IEPL / IPLC 专线，晚高峰不掉线 |')
push('| **直连低价机场**（本文） | 2~17 元/月 | 国内不开代理就能打开官网 |')
push('')
push('---', '')
push('')
push(
  '> **免责声明**：本文为个人使用记录与信息整理，不构成购买建议。所有服务均由第三方提供，' +
    '价格、套餐、可用性随时可能变化。请在遵守所在地法律法规的前提下使用。',
  ''
)

const out = L.join('\n').replace(/\n{3,}/g, '\n\n').replace(/\n+$/, '\n')
writeFileSync(OUT, out, 'utf8')
console.log(`✔ repo3/README.md 已生成（试用 ${trials.length} 家 + 直连 ${topic.items.length} 家，${out.split('\n').length} 行，${out.length} 字符）`)
if (pending.size) console.log(`⚠ ${pending.size} 家没有邀请码：${[...pending].join('、')}`)
