/**
 * 夜巡 NOC — five fictional night-shift tickets for a campus network.
 * Everything here is simulated storytelling, not live monitoring software.
 */

export const ZONES = Object.freeze([
  Object.freeze({ id: "library", name: "图书馆", code: "LIB" }),
  Object.freeze({ id: "teaching", name: "教学楼", code: "TEACH" }),
  Object.freeze({ id: "dorm", name: "西区宿舍", code: "DORM" }),
  Object.freeze({ id: "lab", name: "实验楼", code: "LAB" }),
  Object.freeze({ id: "canteen", name: "食堂", code: "DINING" }),
  Object.freeze({ id: "core", name: "核心机房", code: "CORE" }),
]);

const CALM = {
  library: "42 ms · 安静",
  teaching: "39 ms · 平稳",
  dorm: "46 ms · 平稳",
  lab: "49 ms · 平稳",
  canteen: "已打烊 · 安静",
  core: "CPU 31% · 冷静",
};

function zones(overrides = {}) {
  return Object.fromEntries(
    ZONES.map((zone) => [
      zone.id,
      { status: "ok", reading: CALM[zone.id], ...(overrides[zone.id] || {}) },
    ]),
  );
}

export const CASES = Object.freeze([
  {
    id: "dorm-rush",
    ticket: "NOC-1047",
    time: "23:47",
    timeNote: "熄灯后的第十七分钟",
    severity: "P2",
    severityLabel: "拥塞 · 卡顿",
    zone: "西区宿舍",
    headline: "宿舍区的 Wi‑Fi，卡成了 PPT。",
    story:
      "熄灯才十七分钟，西区宿舍的群里已经开始刷屏：网课卡住、游戏掉线，连一张表情包都要转半分钟。值班室的大屏同时亮起了黄灯。",
    signals: [
      { label: "出口总流量", value: "3.82", unit: "Gbps", delta: "▲ 312%", trend: [0.84, 0.92, 1.02, 1.14, 1.42, 2.63, 3.51, 3.82], status: "alert" },
      { label: "西区宿舍时延", value: "826", unit: "ms", delta: "▲ 7.1 倍", trend: [41, 44, 40, 46, 58, 390, 729, 826], status: "alert" },
      { label: "核心交换机 CPU", value: "38", unit: "%", delta: "稳得像一条线", trend: [34, 36, 35, 37, 36, 38, 37, 38], status: "ok" },
      { label: "图书馆时延", value: "42", unit: "ms", delta: "只比平时慢 1 ms", trend: [40, 42, 41, 43, 41, 42, 42, 42], status: "ok" },
    ],
    zones: zones({
      dorm: { status: "alert", reading: "826 ms · 挤爆了" },
      lab: { status: "watch", reading: "58 ms · 有点吵" },
      library: { reading: "42 ms · 依然安静" },
      teaching: { reading: "39 ms · 平稳" },
      core: { reading: "CPU 38% · 还冷静" },
    }),
    clues: [
      "23:46 · 出口流量从 0.92 Gbps 冲到 3.82 Gbps，娱乐类流量占 86%。",
      "23:45 · 西区宿舍 2、3、5 号楼的无线关联数同时暴涨。",
      "23:46 · 核心交换机 CPU 38%、温度 41°C，情绪稳定。",
      "23:47 · 图书馆时延 42 ms、丢包 0%，其它楼基本无感。",
    ],
    actions: [
      {
        id: "a",
        text: "重启核心交换机",
        detail: "遇事不决，先重启一下",
        feedback: "整栋楼的网络抖了一下，宿舍还是 826 ms。重启只让值班日志多了一行，没有改变流量结构。",
      },
      {
        id: "b",
        text: "逐个重启宿舍楼的无线 AP",
        detail: "让每栋楼的 Wi‑Fi 重新做人",
        feedback: "AP 重启了 2 号楼和 3 号楼，同学刚连上又被挤掉线——瓶颈在出口带宽，不在 AP。",
      },
      {
        id: "c",
        text: "给宿舍区启用分时 QoS，晚高峰娱乐流量限速",
        detail: "先保住教学与办公流量",
        correct: true,
      },
      {
        id: "d",
        text: "把全校 DNS 换成公共解析 8.8.8.8",
        detail: "换个 DNS 试试运气",
        feedback: "延迟没降，反倒多了一条外网依赖。DNS 只负责把名字变成 IP，治不了流量拥堵。",
      },
    ],
    verdict: {
      title: "不是设备坏了，是晚高峰提前了。",
      body:
        "23:45 左右，几款游戏的更新同时涌进西区宿舍。出口带宽被娱乐流量占满，宿舍区时延一路飙到 826 ms；而核心 CPU、图书馆时延都好好的。给宿舍区启用分时 QoS / 流量整形，先保障教学和办公，再错峰放开更新，拥堵很快退潮。",
      lesson:
        "带宽被占满 ≠ 设备故障。先看总流量和分布，再用 QoS、流量整形或限速把带宽分给更重要的包。",
    },
  },
  {
    id: "library-dns",
    ticket: "NOC-1142",
    time: "00:12",
    timeNote: "午夜零点的域名危机",
    severity: "P1",
    severityLabel: "解析 · 全校转圈",
    zone: "全校 · DNS",
    headline: "网页全在转圈，IP 却能秒开？",
    story:
      "午夜零点，图书馆通宵自习区的同学开始哀嚎：「知网进不去，学校主页也打不开。」你顺手在命令行里直接访问了服务器的 IP——页面唰地开了。",
    signals: [
      { label: "DNS 解析耗时", value: "5.0", unit: "s", delta: "▲ 109 倍", trend: [0.04, 0.05, 0.05, 0.06, 0.9, 3.8, 4.9, 5.0], status: "alert" },
      { label: "直接访问 IP", value: "36", unit: "ms", delta: "稳如老狗", trend: [35, 36, 34, 37, 36, 35, 36, 36], status: "ok" },
      { label: "出口总流量", value: "1.24", unit: "Gbps", delta: "▲ 3%", trend: [1.18, 1.21, 1.2, 1.23, 1.22, 1.24, 1.23, 1.24], status: "ok" },
      { label: "核心交换机 CPU", value: "27", unit: "%", delta: "相当悠闲", trend: [26, 27, 25, 27, 26, 27, 25, 27], status: "ok" },
    ],
    zones: zones({
      library: { status: "alert", reading: "DNS 5.0 s · 转圈" },
      teaching: { status: "alert", reading: "DNS 5.1 s · 转圈" },
      dorm: { status: "alert", reading: "DNS 5.3 s · 转圈" },
      lab: { status: "alert", reading: "DNS 4.9 s · 转圈" },
      canteen: { status: "watch", reading: "打烊了 · 没人喊疼" },
      core: { status: "alert", reading: "主 DNS · 不吭声" },
    }),
    clues: [
      "00:11 · 主 DNS 的递归查询队列堆了 1.2 万条，平均响应 5 秒后超时。",
      "00:12 · 直接访问 IP 的网页 36 ms 打开；一用域名就卡成 5 秒。",
      "00:12 · 出口带宽、丢包、核心 CPU 都正常，备用 DNS 的心跳是绿的。",
      "00:10 · 有人问：「是不是图书馆 Wi‑Fi 坏了？」可 Wi‑Fi 信号明明是满格。",
    ],
    actions: [
      {
        id: "a",
        text: "给图书馆加一条 1 Gbps 的宽带",
        detail: "带宽不够？加钱！",
        feedback: "带宽表很健康，加钱也变不出域名。IP 能直达，已经说明路是通的。",
      },
      {
        id: "b",
        text: "把 DHCP 下发的 DNS 临时指向备用解析器，并清理缓存",
        detail: "先恢复名字翻译，再回头修主 DNS",
        correct: true,
      },
      {
        id: "c",
        text: "重启核心交换机",
        detail: "没有什么是重启解决不了的",
        feedback: "重启后域名照样解析不了，还让全校多断了 40 秒网。问题不在转发，在名字翻译。",
      },
      {
        id: "d",
        text: "逐个重启图书馆的无线 AP",
        detail: "先甩锅给无线信号",
        feedback: "AP 很无辜：信号满格，只是没人告诉电脑「知网」该往哪儿走。",
      },
    ],
    verdict: {
      title: "域名没人翻译，IP 当然能秒开。",
      body:
        "主 DNS 的递归解析服务卡死了：域名没人翻译，所以网页转圈；IP 不需要翻译，所以直达很快。把 DHCP 下发的 DNS 临时切到备用解析器、清掉旧缓存，解析立刻恢复；再回头重启并修复主 DNS。",
      lesson:
        "能 ping 通 IP ≠ 域名没问题。排障先分层：无线、链路、路由、DNS、应用，一层层排除。",
    },
  },
  {
    id: "lab-storm",
    ticket: "NOC-1249",
    time: "01:05",
    timeNote: "实验楼的频闪灯",
    severity: "P1",
    severityLabel: "广播风暴 · 回声谷",
    zone: "实验楼 3F",
    headline: "实验楼像开了回声谷，一个包变成一万个。",
    story:
      "01:04，监控大屏突然被实验楼刷成红色：明明只有几台机器在线，3 楼接入交换机的灯却闪成了频闪灯。",
    signals: [
      { label: "实验楼广播包占比", value: "98", unit: "%", delta: "▲ 74%", trend: [18, 19, 21, 20, 22, 47, 86, 98], status: "alert" },
      { label: "3F 接入交换机 CPU", value: "99", unit: "%", delta: "快冒烟了", trend: [22, 25, 24, 28, 39, 82, 97, 99], status: "alert" },
      { label: "核心交换机 CPU", value: "56", unit: "%", delta: "被吵醒了", trend: [28, 29, 31, 35, 40, 48, 54, 56], status: "warn" },
      { label: "出口总流量", value: "1.02", unit: "Gbps", delta: "▲ 9%", trend: [0.91, 0.94, 0.93, 0.95, 0.96, 0.98, 1.0, 1.02], status: "ok" },
    ],
    zones: zones({
      library: { reading: "43 ms · 稳" },
      teaching: { status: "watch", reading: "79 ms · 慢了半拍" },
      dorm: { status: "watch", reading: "62 ms · 略有抖动" },
      lab: { status: "alert", reading: "广播 98% · 回声谷" },
      core: { status: "alert", reading: "CPU 56% · 被吵醒" },
    }),
    clues: [
      "01:04 · 实验楼 3F 接入交换机广播包占比从 18% 飙到 98%。",
      "01:04 · 端口 Gi1/0/24 的收发灯同步狂闪，像在和谁对唱。",
      "01:05 · 核心 CPU 从 28% 爬到 56%，但出口流量只涨了 9%。",
      "01:03 · 3F 刚有人接了一块桌面小交换机，好像……把两根线插进了同一个网？",
    ],
    actions: [
      {
        id: "a",
        text: "先关掉 Gi1/0/24 端口，启用生成树与环回保护",
        detail: "找到回声的入口，把环断开",
        correct: true,
      },
      {
        id: "b",
        text: "给实验楼 3F 换一台更贵的交换机",
        detail: "贵的一定更不容易被绕晕",
        feedback: "新交换机也会被同一个环路绕晕。灯还在闪，广播包还在开派对。",
      },
      {
        id: "c",
        text: "把出口带宽从 1 Gbps 升到 10 Gbps",
        detail: "只要管子够粗，就不怕堵",
        feedback: "风暴在楼里就打起来了，升级出口就像给漏水的桶换更大的水龙头。",
      },
      {
        id: "d",
        text: "重启核心交换机",
        detail: "先让全网静一静",
        feedback: "全网断了 30 秒，重启一结束，环路还在，风暴又回来了。",
      },
    ],
    verdict: {
      title: "广播风暴：一个包，真的能吵醒整栋楼。",
      body:
        "新加的桌面交换机被两根网线接回了同一个二层网络，形成环路。广播帧在环里无限复制，3F 接入交换机 CPU 打满，还拖慢了核心。关掉环回端口，启用 STP / BPDU Guard / 风暴抑制，风波立刻平息。",
      lesson:
        "广播帧没有 TTL。看到「广播占比高 + 端口灯同步狂闪 + 流量没怎么涨」，先怀疑二层环路，而不是带宽不够。",
    },
  },
  {
    id: "core-heat",
    ticket: "NOC-1356",
    time: "02:00",
    timeNote: "暴风雨前的安静",
    severity: "P2",
    severityLabel: "过热预警 · 尚未报障",
    zone: "核心机房",
    headline: "网速没掉，机房先熟了三成熟。",
    story:
      "凌晨两点，所有业务安静得不像话，没有任何人报障。但机柜上的温度传感器，悄悄发来一条告警。",
    signals: [
      { label: "机房温度", value: "43.8", unit: "°C", delta: "▲ 9.6°C / 10 min", trend: [27.2, 28.1, 30.5, 33.8, 37.1, 40.2, 42.4, 43.8], status: "alert" },
      { label: "2 号散热风扇", value: "0", unit: "RPM", delta: "它下班了", trend: [1200, 1180, 900, 330, 0, 0, 0, 0], status: "alert" },
      { label: "核心交换机 CPU", value: "32", unit: "%", delta: "还悠闲", trend: [31, 32, 31, 33, 32, 31, 32, 32], status: "ok" },
      { label: "业务丢包", value: "0.0", unit: "%", delta: "暂时没感觉", trend: [0, 0, 0, 0, 0, 0, 0, 0], status: "ok" },
    ],
    zones: zones({
      library: { reading: "43 ms · 平稳" },
      teaching: { reading: "36 ms · 已熄灯" },
      dorm: { reading: "48 ms · 夜猫子还在" },
      lab: { reading: "51 ms · 备份中" },
      core: { status: "alert", reading: "43.8°C · 好热" },
    }),
    clues: [
      "01:59 · 核心机房温度 10 分钟内从 27.2°C 升到 43.8°C，还在往上爬。",
      "02:00 · 2 号散热风扇转速跌到 0 RPM；1 号风扇正以 1200 RPM 硬撑。",
      "02:00 · 业务时延、丢包仍正常——这是暴风雨前的安静。",
      "01:58 · 空调出风口有风，机房没有跳闸、没有异味告警。",
    ],
    actions: [
      {
        id: "a",
        text: "等用户报障了再处理",
        detail: "没人反映问题，就是没问题？",
        feedback: "02:17，核心交换机因过热开始降频，丢包警报这才姗姗来迟。现在要哄好它，可不止一杯咖啡。",
      },
      {
        id: "b",
        text: "重启核心交换机",
        detail: "重启一下，热量应该会自己走吧",
        feedback: "重启不能把热气吹走，还让全校断网 40 秒。风扇依然 0 RPM。",
      },
      {
        id: "c",
        text: "关掉机房空调，省点电",
        detail: "心静自然凉",
        feedback: "好主意——如果你想把机房做成空气炸锅的话。温度直接冲过 50°C。",
      },
      {
        id: "d",
        text: "给非关键负载降频，切备用散热并立刻叫修 2 号风扇",
        detail: "趁业务还没掉，先把火苗按灭",
        correct: true,
      },
    ],
    verdict: {
      title: "最漂亮的一次排障，是故障还没发生。",
      body:
        "2 号散热风扇停转，热量正在机柜里积累。业务指标一切正常，只是暴风雨前的安静。趁丢包还是 0%，降低非关键负载、切换备用散热并叫修，就能避开可能在后半夜爆发的全校掉线。",
      lesson:
        "监控不是等告警全红才救火。把温度、风扇转速、CPU、丢包放在一起看趋势，就能在故障「发生前」出手。",
    },
  },
  {
    id: "library-dhcp",
    ticket: "NOC-1431",
    time: "03:20",
    timeNote: "椅子比设备还多",
    severity: "P2",
    severityLabel: "DHCP 地址耗尽 · 连不上",
    zone: "图书馆",
    headline: "地址池满了，可椅子上明明没人？",
    story:
      "图书馆通宵自习区接连有同学说连不上 Wi‑Fi。你打开 DHCP 面板：地址池使用率 100%。可值班保安说，现在楼里连猫都没几只。",
    signals: [
      { label: "DHCP 地址池使用率", value: "100", unit: "%", delta: "960 / 960 已占用", trend: [64, 70, 77, 83, 89, 94, 98, 100], status: "alert" },
      { label: "当前在线终端", value: "147", unit: "台", delta: "远低于 960", trend: [150, 148, 146, 149, 151, 148, 147, 147], status: "ok" },
      { label: "Wi‑Fi 关联成功率", value: "58", unit: "%", delta: "▼ 41%", trend: [98, 97, 96, 95, 86, 73, 62, 58], status: "alert" },
      { label: "图书馆出口流量", value: "0.22", unit: "Gbps", delta: "很清闲", trend: [0.21, 0.22, 0.2, 0.21, 0.23, 0.22, 0.22, 0.22], status: "ok" },
    ],
    zones: zones({
      library: { status: "alert", reading: "DHCP 100% · 没地址" },
      teaching: { reading: "38 ms · 已熄灯" },
      dorm: { reading: "47 ms · 都睡了" },
      lab: { reading: "48 ms · 备份已结束" },
      core: { status: "watch", reading: "DHCP 池 · 告急" },
    }),
    clues: [
      "03:19 · 图书馆 DHCP 地址池：960 个地址全部显示「已占用」。",
      "03:20 · 实际上现在只有 147 台设备在联网，其余租约像幽灵一样挂着。",
      "03:18 · 昨天下午图书馆办过一场临时上机活动，租约时长被设成了 24 小时。",
      "03:19 · 新设备卡在「正在获取 IP 地址…」；已经连上的旧设备上网正常。",
    ],
    actions: [
      {
        id: "a",
        text: "重启核心交换机",
        detail: "先给所有人一次重新连接的机会",
        feedback: "重启并没有回收那些租约——800 多个幽灵地址照样占着位置。新同学还是拿不到 IP。",
      },
      {
        id: "b",
        text: "限制图书馆 Wi‑Fi 的网速",
        detail: "人太多？限个速就好了",
        feedback: "限速不会回收 IP。连不上的人依旧连不上，已经连上的人还会更想投诉。",
      },
      {
        id: "c",
        text: "把租约缩短到 2 小时，清理失联租约并扩容地址池",
        detail: "先回收幽灵地址，再让新设备拿到 IP",
        correct: true,
      },
      {
        id: "d",
        text: "把图书馆的 AP 全部关掉再打开",
        detail: "重启无线，包治百病",
        feedback: "AP 重启后，同学们还是停在「正在获取 IP 地址…」。地址池依然 100%，重启了个寂寞。",
      },
    ],
    verdict: {
      title: "地址池里的幽灵，是昨天留下的租约。",
      body:
        "DHCP 租约把地址借出去有期限。下午活动启用的大量临时设备离开后没有及时释放，24 小时的租约把 960 个地址占满；实际在线的只有 147 台。缩短租约、清理失联租约并扩容地址池后，新设备就能重新拿到 IP。",
      lesson:
        "「连不上 Wi‑Fi」不等于信号差：关联成功但拿不到 IP，往往是 DHCP 地址池或租约出了问题。看使用率，也要对比实际在线数和租约时长。",
    },
  },
]);

export const RULES = Object.freeze({
  pointsPerCase: 100,
  wrongPenalty: 25,
});

export const ENDINGS = Object.freeze([
  { min: 470, title: "夜巡局的镇校之宝", line: "你听见了数字背后的每一次呼吸，连机房的空调都想给你递茶。" },
  { min: 400, title: "校园网的神探", line: "警报还没响完，你已经知道该摸哪根线。天亮了，校园网还在均匀呼吸。" },
  { min: 300, title: "稳得一批的守夜人", line: "手不抖，网不断，夜宵还能加个蛋。再值几夜，你就是整栋楼最稳的心跳。" },
  { min: 0, title: "刚上岗的夜猫子", line: "别慌，每个老网管都先按过几次重启。下一次，你会先听见数字在说什么。" },
]);
