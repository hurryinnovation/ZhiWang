// Fictional EVT study. All dimensions and observations belong to this example only.
// Each row is a user turn. Only its reviewed notes can be wired to other turns.
const study = (() => {
  const palette = ['#64b2ff', '#44d5bb', '#ffb75e', '#ae99ff', '#65d9f5', '#f88f9d', '#b2d978', '#abb8cf']
  const groups = [
    ['spec', '系统定义', '冻结坐标、样机目标与验收条件', 'flag', 0, 0, 390],
    ['opt', '光学引擎', '微显示、准直与波导耦合', 'layers', 1, 540, 0],
    ['mech', '结构与热控', '镜框基准、装配公差与热漂移', 'pen', 2, 540, 390],
    ['elec', '电控与固件', '供电分区、时序与校准表', 'code', 3, 540, 780],
    ['build', '样机集成', '来料配对、主动对准与复装', 'bundle', 4, 1080, 180],
    ['verify', '联合验证', '眼盒扫描、热稳态与故障归因', 'chart', 5, 1080, 630],
    ['gate', '试制评审', '复测证据、变更控制与下一批放行', 'book', 6, 1620, 390]
  ].map(([id, name, memo, icon, color, x, y]) => ({ id, name, memo, icon, color, x, y }))
  const agents = [
    [
      'A01',
      'spec',
      '系统架构',
      'flag',
      [
        [
          '把室内导航场景拆成光、机、电三份接口任务。',
          '采用单色微显示与衍射波导。三组共用基准 A。',
          '右眼先行，保留双目扩展空间。'
        ],
        ['统一眼点、光轴与镜框坐标的交付方式。', '以镜框定位面为 A，转接表随样机编号走。'],
        ['复核结构改版是否影响光路和驱动。', '仅更新支架与排线走向，冻结光机接口。'],
        ['汇总第二批试制前仍未关闭的风险。']
      ]
    ],
    [
      'A02',
      'spec',
      '指标分解',
      'chart',
      [
        ['给出 EVT 阶段的三项可复查目标。', '示例目标为眼盒 10 × 8 mm、均匀性 ≥ 80%、帧率 60 Hz。'],
        ['锁定均匀性的分母与采样条件。', '固定眼点，九点白场最低亮度除以最高亮度，另存眼盒图。'],
        ['删除把中心亮度当作全场亮度的旧提案。', '!单点结果不参与本轮验收。'],
        ['给评审提供带样本量的放行条件。', '待两台独立复装样机复测后再作批次判断。']
      ]
    ],
    [
      'A03',
      'opt',
      '微显示选型',
      'db',
      [
        ['按单色导航字形比较两种微显示方案。', '选用绿光 MicroLED 样件 M2，记录有效出光区。'],
        ['把灰阶和同步要求交给驱动组。', '采用 60 Hz 帧同步，测试图附加灰阶编号。'],
        ['复查热稳定后的白场亮度变化。', '同一电流档复测，面板中心亮度变化 1.2%。'],
        ['记录备用样件的供货状态。', '?备选 M3 尚未完成接口复核。']
      ]
    ],
    [
      'A04',
      'opt',
      '准直设计',
      'layers',
      [
        ['用有效显示区与光机包络确定准直镜方案。', '镜组 C2 给出出瞳位置和三点安装基准。'],
        ['将视场边缘的光线包络交给波导组。', '保留四角主光线方向及边缘余量。'],
        ['镜框调整后重新核对光机位姿。', '镜组不变，补偿量记录到支架垫片图。'],
        ['为下一轮留存装调后的实测焦差。']
      ]
    ],
    [
      'A05',
      'opt',
      '波导耦合',
      'spark',
      [
        ['对齐准直出瞳和耦入区域，给出装调窗口。', '以耦入标记中心为靶点，记录波导片批号 W7。'],
        ['建立固定眼点白场与眼盒扫描基线。', '首轮拍摄中心与四角图，另扫 10 × 8 mm 眼盒。'],
        ['右上角偏暗来自耦合还是面板？', '交叉换片后暗区随支架移动，优先复核夹持。'],
        ['用第二轮结果更新耦合窗口。', '位置回到标记中心，保留换片对照图。']
      ]
    ],
    [
      'A06',
      'mech',
      '镜框机构',
      'pen',
      [
        ['把基准 A 落到镜框与光机支架。', '支架 R1 用三点定位，保留柔性排线转弯区。'],
        ['复核投影镜组、镜腿走线和散热片包络。', '隔离镜片夹持面与排线，厚度变化写入装配图。'],
        ['复查偏暗样机的装配受力。', 'R2 改为限位肩定位，夹片与光机分开约束。'],
        ['第二次装配后量测基准重复性。', '记录两次回装偏移，交付 R2 检具图。']
      ]
    ],
    [
      'A07',
      'mech',
      '热漂移分析',
      'chart',
      [
        ['根据驱动功耗和镜腿截面规划热路径。', '驱动与光机分区导热，布置三个对照测点。'],
        ['把热稳态观测和光轴变化放在同一时间线。', '每组白场图关联支架测点记录和时间戳。'],
        ['比较 R1、R2 两套支架的稳态偏移。', 'R2 在本次台架条件下偏移减小，待独立样机复核。'],
        ['复查散热片与新排线的装配间距。']
      ]
    ],
    [
      'A08',
      'elec',
      '驱动电路',
      'db',
      [
        ['拆分微显示、主控与采样模块供电。', '驱动板 E1 分区供电，保留电流与同步测试点。'],
        ['导出白场负载和同步波形。', '帧同步正常，热测使用同一白场负载。'],
        ['检查相机条带出现时的驱动纹波。', '条带与曝光相位相关，未与供电波动同步。'],
        ['记录 E2 版的测试点调整。', '?测试点移至排线外侧，等待机构复核。']
      ]
    ],
    [
      'A09',
      'elec',
      '固件与时序',
      'code',
      [
        ['让图卡编号、曝光触发与帧计数可追溯。', '固件 F1 输出 60 Hz 帧标，逐帧写入图卡号。'],
        ['核对相机曝光与帧边界是否对齐。', 'F2 增加同步曝光模式，保存开关对照。'],
        ['将校准表与每片波导的序列号绑定。', '校准包 CAL2 同时校验样机、驱动和波导版本。'],
        ['把本轮补偿前后图像按样机归档。']
      ]
    ],
    [
      'A10',
      'build',
      '来料与工装',
      'book',
      [
        ['检查显示、镜组、波导和支架的配对关系。', '首件 P01 绑定 M2、C2、W7、R1、E1。'],
        ['为耦入中心做一套可复位定位治具。', '治具 J1 从 A 面取基准，装调前留一张标记图。'],
        ['根据复装要求更新样件履历。', 'P01-R2 保留原波导与驱动，仅换支架。'],
        ['备齐 P02 独立装配所需物料。', 'P02 仍缺同批波导，待来料检验。']
      ]
    ],
    [
      'A11',
      'build',
      '主动对准',
      'layers',
      [
        ['按 J1 基准装配首件并记录光机位置。', 'P01 完成初装，移交未补偿白场与眼盒扫描。'],
        ['按相同光机条件试装 R2 支架。', '保持图卡和驱动不变，只改夹持条件。'],
        ['复位后再装一次，记录复装差异。', '两次复装均有基准照片，交给联合验证组。'],
        ['等 P02 来料齐套，执行独立复装。']
      ]
    ],
    [
      'A12',
      'verify',
      '光学计量',
      'chart',
      [
        [
          '按统一口径检查首件 P01 白场。',
          '首轮 72%，右上角偏暗，低于示例目标 80%。',
          '保存原始图，先排除曝光条带。'
        ],
        ['锁定曝光后换片，比较暗区跟随关系。', '暗区仍随装夹变化，转光机组定位。'],
        [
          '用同一图卡复测第二轮固定眼点白场。',
          'R2 复测 84%，较首轮提高 12 个百分点。',
          '10 × 8 mm 扫描已覆盖，边界另附图。'
        ],
        ['P02 到位后按相同条件再测九点。']
      ]
    ],
    [
      'A13',
      'verify',
      '电热联调',
      'code',
      [
        ['以帧号关联条带、供电与热测记录。', '白场图存在采集条带，分开复查供电和曝光。'],
        ['验证 F2 同步曝光并固定对照条件。', '锁相后条带消失，右上角偏暗仍可复现。'],
        ['检查 R2 复装后能否保持目标帧率。', '现有样机稳定输出 60 Hz，原始帧号已归档。'],
        ['补充 P02 的热稳态重复性记录。']
      ]
    ],
    [
      'A14',
      'gate',
      '质量评审',
      'flag',
      [
        ['列出首轮未达标项及返工责任人。', '右上角偏暗回到耦合与结构，条带转电控。'],
        ['汇总 R2 样机的光机电复测证据。', '样机 P01 达到三项示例目标，当前样本量为一。'],
        ['检查是否满足第二台独立复装条件。', '继续保留 P02 复测任务，批次放行待定。'],
        ['补齐独立验证后再复审。']
      ]
    ],
    [
      'A15',
      'gate',
      '试制交付',
      'book',
      [
        ['整理样机履历与变更记录。', '冻结 R2、F2、CAL2 组合，附上 P01 原始图。'],
        ['将 P02 的缺料和复测任务分开排期。', '先确认波导到料，再安排独立复装与测量。'],
        ['起草下一批试制评审记录。', '?样机结论可复用，批次结论需补证据。'],
        ['等待质量复审，更新试制状态。']
      ]
    ]
  ].map(([id, team, name, icon, turns]) => ({ id, team, name, icon, turns }))

  const owner = (i) => 'A' + String(i).padStart(2, '0')
  const turn = (ref) => {
    const [a, i] = String(ref).split('.')
    return 't' + owner(a) + '_' + i
  }
  const note = (ref) => turn(String(ref).replace('b', '')).slice(1) + (String(ref).endsWith('b') ? 'b' : 'a')
  const edges = []
  function send(from, ...targets) {
    for (const to of targets) edges.push({ a: note(from), b: turn(to) })
  }
  send(1.1, 1.2, 2.1, 3.1, 6.1, 8.1)
  send(1.2, 4.1, 6.1, 10.2)
  send(2.1, 3.1, 4.1, 9.1, 2.2)
  send(2.2, 5.2, 12.1)
  send(2.4, 14.3)
  send(3.1, 3.2, 4.1, 10.1)
  send(3.2, 8.1, 9.1)
  send(3.3, 5.3)
  send(4.1, 4.2, 6.2, 10.1)
  send(4.2, 5.1)
  send(4.3, 11.2)
  send(5.1, 5.2, 10.1, 10.2, 11.1)
  send(5.2, 12.1)
  send(5.3, 6.3, 4.3)
  send(5.4, 14.2)
  send(6.1, 6.2, 7.1, 10.1)
  send(6.2, 10.2, 11.1)
  send(6.3, 1.3, 6.4, 7.3, 10.3, 11.2)
  send(6.4, 11.3)
  send(7.1, 7.2, 13.1)
  send(7.2, 7.3, 13.3)
  send(7.3, 13.3)
  send(8.1, 7.1, 8.2, 9.1, 10.1)
  send(8.2, 7.2, 13.1)
  send(8.3, 9.2)
  send(9.1, 11.1, 13.1)
  send(9.2, 13.2)
  send(9.3, 9.4, 15.1)
  send(10.1, 10.2, 11.1)
  send(10.2, 11.1)
  send(10.3, 11.2, 15.1)
  send(10.4, 14.3, 15.2)
  send(11.1, 12.1, 13.1)
  send(11.2, 11.3, 7.3)
  send(11.3, 12.3, 13.3)
  send(12.1, 14.1, 5.3, 12.2)
  send('12.1b', 13.1)
  send(12.2, 3.3, 5.3, 6.3)
  send(12.3, 5.4, 9.3, 14.2)
  send('12.3b', 14.2)
  send(13.1, 8.3, 9.2, 14.1)
  send(13.2, 12.2, 13.3)
  send(13.3, 14.2)
  send(14.1, 5.3, 6.3, 8.3)
  send(14.2, 14.3, 15.1)
  send(14.3, 15.2)
  send(15.1, 1.4, 15.3)
  send(15.2, 11.4, 12.4, 13.4, 15.4)
  send(1.3, 11.2)
  const source = [],
    cards = []
  for (const [index, a] of agents.entries()) {
    const team = groups.find((g) => g.id === a.team)
    const src = {
      id: a.id,
      name: a.name,
      model: 'Agent ' + a.id.slice(1),
      source: 'chat',
      live: ['A06', 'A10', 'A12', 'A13', 'A15'].includes(a.id),
      turns: []
    }
    const card = {
      id: a.id,
      x: team.x,
      y: team.y,
      color: [0, 1, 2, 3, 1, 2, 0][team.color],
      icon: a.icon,
      show: [0, 1, 2],
      turns: []
    }
    for (const [j, [prompt, ...outputs]] of a.turns.entries()) {
      const id = 't' + a.id + '_' + (j + 1)
      src.turns.push({ id, prompt })
      const ignored = outputs[0]?.startsWith('!') || false
      const notes = outputs.map((s, k) => ({
        id: a.id + '_' + (j + 1) + (k ? 'b' : 'a'),
        text: s.replace(/^[?!]/, ''),
        approved: !s.startsWith('?')
      }))
      card.turns.push({ id, notes, read: !!notes.length || [0, 6, 8, 12, 14].includes(index), ignored })
    }
    source.push(src)
    cards.push(card)
  }
  const makeUnit = (g, members) => ({
    ...g,
    members,
    expanded: false,
    show: [],
    places: Object.fromEntries(members.map((m, i) => [m, { x: 50 + i * 475, y: 121 }]))
  })
  const units = groups.map((g) =>
    makeUnit(g, g.id === 'opt' ? ['imaging', 'A05'] : agents.filter((a) => a.team === g.id).map((a) => a.id))
  )
  units.push(
    makeUnit(
      {
        id: 'imaging',
        name: '微显示与准直',
        memo: '光源和投影镜组共同定义波导入射条件',
        color: 0,
        icon: 'spark',
        x: 0,
        y: 0
      },
      ['A03', 'A04']
    )
  )
  const main = {
    id: 'evt02',
    name: '光机电联合试制',
    label: 'AR 眼镜 · 联合试制',
    project: 'AR 眼镜',
    branch: 'EVT-02',
    source,
    state: { cards, e: edges, units }
  }
  const handoff = {
    id: 'p02',
    name: '第二台独立复装',
    label: 'P02 · 复装交接',
    project: 'AR 眼镜',
    branch: 'P02',
    source: [
      {
        id: 'B01',
        name: '来料跟踪',
        model: 'Agent 10',
        source: 'chat',
        live: true,
        turns: [
          { id: 'wh1', prompt: '查收 W7 同批波导，补齐样件履历。' },
          { id: 'wh2', prompt: '复查包装完好性和片号。' }
        ]
      },
      {
        id: 'B02',
        name: '独立装配',
        model: 'Agent 11',
        source: 'chat',
        live: false,
        turns: [
          { id: 'wh3', prompt: '来料齐套后，以 R2、F2、CAL2 组合复装。' },
          { id: 'wh4', prompt: '将初装和复装两套证据一并移交。' }
        ]
      },
      {
        id: 'B03',
        name: '复测记录',
        model: 'Agent 12',
        source: 'chat',
        live: false,
        turns: [
          { id: 'wh5', prompt: '复测九点白场，比较两台样机的最低亮度位置。' },
          { id: 'wh6', prompt: '将光学结果和热稳态记录提交评审。' }
        ]
      }
    ],
    state: {
      units: [],
      e: [
        { a: 'whN1', b: 'wh3' },
        { a: 'whN2', b: 'wh5' }
      ],
      cards: [
        {
          id: 'B01',
          color: 1,
          show: [0, 1, 2],
          x: 0,
          y: 0,
          turns: [
            {
              id: 'wh1',
              read: true,
              notes: [{ id: 'whN1', text: '来料确认后签署交接记录。', approved: true }]
            }
          ]
        },
        {
          id: 'B02',
          color: 2,
          show: [0, 1, 2],
          x: 475,
          y: 80,
          turns: [
            {
              id: 'wh3',
              read: true,
              notes: [{ id: 'whN2', text: '复测前先锁定曝光和图卡。', approved: true }]
            }
          ]
        },
        { id: 'B03', color: 0, show: [0, 1, 2], x: 950, y: 10, turns: [{ id: 'wh5', read: true, notes: [] }] }
      ]
    }
  }
  const blank = {
    id: 'practice',
    name: '空白练习',
    label: '交互练习 · 空白画布',
    project: '练习',
    branch: '',
    source: [],
    state: { cards: [], e: [], units: [] }
  }
  const spaces = [main, handoff, blank]
  for (const space of spaces) Object.assign(space.state, { id: space.id, schema: 1 })
  return { main, spaces, agents, groups, palette, turn, note }
})()
