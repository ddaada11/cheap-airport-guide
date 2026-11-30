// 免费试用清单（跨三个仓库共用）
//
// 作者要求：每个仓库都放一份「先白嫖」清单，并且放在前面。
// 试用比价格更能降低决策成本——先白嫖几天，比看十篇评测都准。
//
// 字段说明：
//   trial     试用/免费额度
//   needProxy 官网国内直连打不开（需先有别的梯子才能注册）
//   url/code  推广入口；无推广链接的（如非营利免费站）留空
//   verified  数据来源与核实时间，不能瞎写

export default [
  {
    name: 'FreeSocks',
    host: 'freesocks.org',
    trial: '50 GB / 月，永久免费',
    detail:
      '美国非营利组织 Unredacted（501c3）运营，无需邮箱密码，只发一个账号 ID。免费档每月 50GB，有人捐赠就再加额度。无推广返佣（纯公益站），但作为「免费梯子」长期备用非常合适。90 天不用会暂停，重新登录即恢复。',
    needProxy: false,
    verified: '2026-12-01 官网核实 + 国内直连 3/3 可打开',
    url: 'https://freesocks.org/get-account',
    code: '',
    kind: '完全免费',
  },
  {
    name: 'ParaWorld 平行世界',
    host: 'paraworldlink.com',
    trial: '3 天免费试用',
    detail: '注册即试用，不用付款。100G 月付 16.5 元（新人 8.5 折约 14 元），不限设备，有全套自研客户端。',
    needProxy: false,
    verified: '2026-12-01 官网注册页 + 国内直连 8/8 可打开',
    url: 'https://paraworldlink.com/register/',
    code: '6570964',
    kind: '限时试用',
  },
  {
    name: '星辰VPN',
    host: 'lujiji.top',
    trial: '50G / 30 天',
    detail:
      '新用户专属：2Mbps 限速、1 个 IP、限量 300 份，到期不扣费。付费档：300G 月付 9.9 元 / 600G 17.77 元 / 1000G 39 元 / 300G 季付 29.7 元。',
    needProxy: false,
    verified: '2026-12-01 作者国内实测可直连 + 面板截图核实',
    url: 'https://lujiji.top/auth/register?code=3a90b5602a',
    code: '3a90b5602a',
    kind: '限时试用',
  },
  {
    name: '云起机场',
    host: 'm.mingfeng-mall.xyz',
    hostAlias: ['vps1.hankli1214.xyz'],
    trial: '24 小时 / 1GB（部分线路）',
    detail: '页面显示「免费试用 24 小时（1GB）」，每条线路可试一次。付费档：12 元/75G、20 元/500G，大陆实测约 85ms。另有 1 天内无理由全额退款。',
    needProxy: true,
    verified: '2026-12-01 官网面板截图（该站国内直连打不开）',
    url: 'https://m.mingfeng-mall.xyz/?ref=G5J72M',
    code: 'G5J72M',
    kind: '限时试用',
  },
  {
    name: 'NanoCloud',
    host: 'edu.uodoo.bid',
    hostAlias: ['edu.yuque.men', 'edge.shimo.men', 'edu.360buyimg.men'],
    trial: '5GB / 2 天',
    detail: '注册后领白羊座套餐试用，额度小但够测通断。官方客户端节点比开源客户端多（54 vs 27）。',
    needProxy: true,
    verified: '2026-12-01 官方仓库 + 官网核实（该站国内直连打不开）',
    url: 'https://edu.uodoo.bid/auth/register',
    code: 'NGKhN0Gk',
    kind: '限时试用',
  },
  {
    name: '老狗VPN',
    host: 'laogouvpn.com',
    hostAlias: ['laogou.biz'],
    trial: '每天前 200MB 不计费（永久免费）',
    detail:
      '2016 年开始运营的老牌，按量计费、永久会员时效。每天前 200MB 流量不计费，适合极轻度使用。有独享主机档（99 元/30天 500GB）。',
    needProxy: true,
    verified: '2026-12-01 官网明示（该站国内直连打不开）',
    url: 'https://laogou.biz/register',
    code: '',
    kind: '免费额度',
  },
]
