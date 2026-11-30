# 反信息茧房：这一轮到底换了几条路子

> 起因：你指出「推荐的机场同质化严重」。查了一下，问题确实在我这边——
> 之前所有候选都来自同一批上游（18 个互相抄的 GitHub 仓库 + 1 个 TG 频道 + 1 个测评站）。

---

## 一、之前的路子为什么窄

| 来源 | 问题 |
|---|---|
| 18 个 GitHub 推荐仓库 | 互相抄，`Abao130` / `KaWaIDeSuNe` / `xingjiabijichang2027` 实为同一批人开的马甲号 |
| `t.me/s/airportshare` | 只抓了这一个频道 |
| `jichangtuijian.uk` | 一家测评站 |

**结论：这三者共享同一批上游，所以找出来的机场高度重叠。**

---

## 二、这一轮换了三条新路子

### 路子 1：多 TG 频道并行抓取（43 页）

不只抓 `airportshare`，把 4 个不同定位的频道全翻了：

| 频道 | 定位 | 页数 | 消息数 |
|---|---|---|---|
| `@airportshare` | 机场分享交流 | 10 | 115 |
| `@jichangtj` | 科学上网观察与测速 | 15 | 148 |
| `@jichangcha` | 机场查（含跑路名单） | 15 | 293 |
| `@dijiajichangtuijian` | 低价机场推荐 | 3 | 42 |
| `@airportbbq1` | 毒奶的机场情报 | 10 | 183 |

**关键修复**：原来的脚本把 5 个频道的数据写进同一个 `tg.json`，互相覆盖（同 id 被当作同一条）。改成 `data/tg/<channel>.json` 分文件后才正常。

### 路子 2：改模板解析为通用正则提取

`@airportshare` 是统一模板（`◽️名称 / ◽️注册地址`），但其他频道是资讯体，模板解析器抽到 0 条。

改成三路并行：
- `<a href>` 里所有非导航站域名
- 纯文本裸域名 / `IP:端口`
- 每个域名前后 400 字符内的价格（`X元/YG/Z月`）

### 路子 3：友链爬取（失败，但要记录）

原计划从 11 个已收录机场的页脚提取友链，滚雪球式扩张。

**结果：11 个站共抓到 2 个外链，全不是机场。**

原因：现在的机场面板都是 SPA（v2board / xboard），HTML 里只有 `<div id="app">`，友情链接是 JS 渲染出来的，`fetch` 拿不到。

**这条路的正确做法**：用无头浏览器（Playwright）渲染后再提取。当前环境没装，暂缓。

---

## 三、本轮数据

```
5 个 TG 频道 × 43 页
  ↓ 提取
124 个域名（原始）
  ↓ 过滤（排除 DNS、邮箱、CDN、订阅链接、已知基础设施）
86 个候选
  ↓ 实测连通性 + 面板特征
24 个实测
  ↓
6 个真面板 + 9 个待确认 + 9 个死站
```

### 净增的真面板（不在现有两个仓库里）

| 机场 | 域名 | 备注 |
|---|---|---|
| **酷可云** | kukeyun.cc | 真面板 |
| **吹雪** | snow11.us | 真面板（这个和第一期的「吹雪云」可能同源，需确认） |
| **茶盏云** | ive.teazhan.com | 真面板 |
| **灯塔加速器** | dengta12.com | 真面板，企业级跨境定位 |
| **TaiShan Net** | jp.taishan.pro | 真面板，泰山网络 |

### 待确认（有页面但没看到面板特征）

`laomao.biz`（老猫，前置检测页）、`fba01.fbva-ho0.cc`（FlyingBird）、`pandafan.website`（熊猫翻滚）、`golinkcn.com`（GoLink）、`getmalus.com`（Malus）、`af.kuaifan.club`（快帆）、`edge-x.lyf520.xyz`（Edge-X）

> 后 4 个是「回国加速器」，受众是海外华人，不是翻墙机场——**不属于本系列选题**。

### 死站（15 个）

`aliencloud.net`、`h5.yypro.vip`、`speedcn.in`、`binfeng.site`、`miaovpn.com`、`1ytcom01.1yunti.net`、`naifeistation.com`、`octogram.site`、`my.cloudn.cc`、`cikeyun.club`、`huarun.win`、`scsc.fefeef.cn`、`www.icenova.cc`、`blackpink.lulu.autos`、`blog.nokecloud.top`

---

## 四、还没扫的渠道（下一轮）

| 渠道 | 怎么做 | 预期 |
|---|---|---|
| **YouTube 视频简介** | 搜「机场推荐 2026」，逐个视频抓 description | 高，很多机场只在视频推广 |
| **机场自己的 TG 群** | 每家机场都有群，群里会提同行 | 很高，圈内信息 |
| **友链（需 Playwright）** | 渲染后提取页脚链接 | 高，但需要装浏览器 |
| **更多 TG 频道** | `@jichangbaike`、`@vpnciba` 等 | 中 |
| **Nodeseek / Linux.do 论坛** | 技术社区，有人讨论自建和机场 | 中 |

---

## 五、复现命令

```bash
# 1. 抓 5 个频道的全部分页
npm run tg -- --channel jichangtj --pages 15
npm run tg -- --channel jichangcha --pages 15
npm run tg -- --channel airportshare --pages 10
npm run tg -- --channel dijiajichangtuijian --pages 5
npm run tg -- --channel airportbbq1 --pages 10

# 2. 翻页抓原始 HTML（tg.mjs 只存 json，提取需要 html）
#    见 scripts 里的 paginate 逻辑，或手动 curl t.me/s/<ch>?before=<id>

# 3. 提取
npm run tg:extract

# 4. 验证候选
npm run check:site -- --hosts "域名1,域名2,..."
```
