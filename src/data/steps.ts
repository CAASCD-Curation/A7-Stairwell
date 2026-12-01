export interface CaseData {
  id: string; // 01 – 10
  word: string; // 台阶立面上的大字
  title: string; // 案例名称
  caption: string; // 立面小号说明
  cn: string; // 中文词
  year: string;
  architect: string;
  location: string;
  description: string;
  keywords: string[];
  details: { label: string; value: string }[];
}

/**
 * 每一级台阶 = 一个案例。
 * 立面大字 + 小号说明 + 右侧编号，瑞士网格；
 * 点击台阶进入 /case/:id 详情页。
 */
export const CASES: CaseData[] = [
  {
    id: '01',
    word: 'SPACE',
    title: 'THE STAIR AS SPACE',
    caption: 'A ROOM WITHOUT A ROOF',
    cn: '空间',
    year: '2021',
    architect: 'STUDIO VERTICAL',
    location: 'OSLO, NO',
    description:
      'A single flight of white concrete is cast as the building itself: the stair is not a passage between floors but the only room the house has. Treads widen where one is expected to pause; the handrail never arrives. 一段被当作建筑本身的楼梯 —— 它不是楼层之间的通道，而是唯一的房间。',
    keywords: ['VOID', 'SECTION', 'ASCENT'],
    details: [
      { label: 'MATERIAL', value: 'WHITE CAST CONCRETE' },
      { label: 'RISE / RUN', value: '150 / 280 MM' },
      { label: 'FLIGHTS', value: 'ONE, CONTINUOUS' },
    ],
  },
  {
    id: '02',
    word: 'ORDER',
    title: 'ORDER AS MORAL PRACTICE',
    caption: 'GEOMETRY AS A WAY OF LIFE',
    cn: '秩序',
    year: '1962',
    architect: 'BUREAU KELLER',
    location: 'ZÜRICH, CH',
    description:
      'A renovation that removed everything until only the regulating lines remained. The stair was redrawn nine times; the tenth drawing was the building. 一场把一切多余之物剥除的改造，直到只剩下控制线。',
    keywords: ['REGULATING LINES', 'MODULOR', 'RESTRAINT'],
    details: [
      { label: 'MATERIAL', value: 'LIME PLASTER, OAK' },
      { label: 'GRID', value: '900 MM STRUCTURAL' },
      { label: 'DRAWINGS', value: '9 DISCARDED, 1 BUILT' },
    ],
  },
  {
    id: '03',
    word: 'GRID',
    title: 'THE GRID AS LAW',
    caption: 'EIGHT-POINT AKZIDENZ, 1897',
    cn: '网格',
    year: '1981',
    architect: 'J. MÜLLER-BROCKMANN',
    location: 'ZÜRICH, CH',
    description:
      'Not a staircase but the page it is printed on: ten treads set to an eight-column grid, each riser a line of flush-left text. The exhibit walks you through a book. 不是楼梯，而是印上楼梯的书页：十级台阶服从八栏网格，每一级都是一行齐左的文字。',
    keywords: ['AKZIDENZ-GROTESK', 'FLUSH LEFT', 'RAG RIGHT'],
    details: [
      { label: 'TYPEFACE', value: 'AKZIDENZ-GROTESK' },
      { label: 'COLUMNS', value: '8, 42 MM' },
      { label: 'PRINT', value: 'OFFSET, BLACK 1/1' },
    ],
  },
  {
    id: '04',
    word: 'LIGHT',
    title: 'LIGHT AS MATERIAL',
    caption: 'SHADOW, MATERIALIZED',
    cn: '光',
    year: '1997',
    architect: 'ATELIER LUX',
    location: 'LYON, FR',
    description:
      'A north-facing sawtooth roof pulls daylight down the flight; the steps are mere shelves for shadows to sit on. By 4 pm the staircase has disappeared and only the light remains. 朝北的锯齿形天窗把日光引下梯段，台阶只是承放阴影的架子。',
    keywords: ['NORTH LIGHT', 'SAWTOOTH', 'SHADOW'],
    details: [
      { label: 'APERTURE', value: 'SAWTOOTH, NORTH' },
      { label: 'LUX AT TREAD', value: '400 – 40 LX' },
      { label: 'FINISH', value: 'RAW PLASTER WHITE' },
    ],
  },
  {
    id: '05',
    word: 'VOID',
    title: 'THE FULLNESS OF EMPTINESS',
    caption: 'WHAT THE SECTION REMOVES',
    cn: '虚空',
    year: '2005',
    architect: 'STUDIO NULL',
    location: 'KYOTO, JP',
    description:
      'The stair is subtracted from a solid block; what is left of the block is the balustrade. Visitors report a mild vertigo that they later describe as happiness. 楼梯是从实心体块中挖去的部分，剩下的是扶手。',
    keywords: ['SUBTRACTION', 'SECTION', 'VERTIGO'],
    details: [
      { label: 'METHOD', value: 'SUBTRACTIVE CAST' },
      { label: 'VOID RATIO', value: '0.618' },
      { label: 'BALUSTRADE', value: 'THE REMAINING MASS' },
    ],
  },
  {
    id: '06',
    word: 'REPEAT',
    title: 'SERIALITY AND RHYTHM',
    caption: 'THE STEP, THE STEP, THE STEP',
    cn: '重复',
    year: '2013',
    architect: 'BÜRO WIEDERHOLUNG',
    location: 'BERLIN, DE',
    description:
      'Forty-one identical prefab treads, no landing, no relief. After the twelfth repetition the eye stops counting and the body takes over. 四十一个完全相同的预制踏步，没有平台，没有喘息。',
    keywords: ['SERIALITY', 'PREFAB', 'RHYTHM'],
    details: [
      { label: 'TREADS', value: '41, IDENTICAL' },
      { label: 'FABRICATION', value: 'GFRC PREFAB' },
      { label: 'JOINT', value: '8 MM, UNIFORM' },
    ],
  },
  {
    id: '07',
    word: 'ASCEND',
    title: 'ONE TREAD AT A TIME',
    caption: 'SLOW ARCHITECTURE',
    cn: '上升',
    year: '2018',
    architect: 'OFFICE UP',
    location: 'COPENHAGEN, DK',
    description:
      'A stair designed to take exactly four minutes and twenty seconds to climb — the length of one side of a vinyl record. Nobody has ever run up it. 一部设计成恰好需要四分二十秒登完的楼梯。',
    keywords: ['DURATION', 'SLOWNESS', 'BODY'],
    details: [
      { label: 'CLIMB TIME', value: '04:20 MIN' },
      { label: 'RISE', value: '165 MM, GENTLE' },
      { label: 'RECORD', value: 'SIDE A, 33 RPM' },
    ],
  },
  {
    id: '08',
    word: 'LOOP',
    title: 'THE ENDLESS RETURN',
    caption: 'NO FIRST STEP, NO LAST',
    cn: '循环',
    year: '2022',
    architect: 'CIRCLE ATELIER',
    location: 'LISBON, PT',
    description:
      'Two interlocking flights join at a landing that is also the start. Walkers completing the loop swear the building is one floor taller on the way down. 两部交错的梯段在一个既是起点也是终点的平台相接。',
    keywords: ['MÖBIUS', 'PENROSE', 'RETURN'],
    details: [
      { label: 'TOPOLOGY', value: 'CLOSED LOOP' },
      { label: 'LANDINGS', value: '1, AMBIGUOUS' },
      { label: 'FLOORS', value: 'DEPENDS WHO ASKS' },
    ],
  },
  {
    id: '09',
    word: 'SILENCE',
    title: 'WHITE NOISE AT ZERO',
    caption: 'THE QUIETEST FLIGHT',
    cn: '寂静',
    year: '2016',
    architect: 'STUDIO SILENT',
    location: 'HELSINKI, FI',
    description:
      'Carpeted treads, a 2,400 mm acoustic hood, and walls tuned to swallow footsteps. The stair is rated at −2 dB; the loudest thing in it is your own pulse. 铺有地毯的踏步、消音罩与吸音墙体，整段楼梯的额定响度是 −2 分贝。',
    keywords: ['ACOUSTICS', 'ABSORPTION', '−2 DB'],
    details: [
      { label: 'RT60', value: '0.2 S' },
      { label: 'RATING', value: '−2 DB(A)' },
      { label: 'SURFACE', value: 'WOOL CARPET, WHITE' },
    ],
  },
  {
    id: '10',
    word: 'INFINITE',
    title: 'THIS STAIR HAS NO END',
    caption: 'A WALK WITHOUT TERMINUS',
    cn: '无限',
    year: '2026',
    architect: 'INFINITE STAIR LAB',
    location: 'EVERYWHERE',
    description:
      'The current exhibit: a stair that regenerates ahead of the walker faster than anyone can climb. You are walking it now. 正在展出的作品：一段以快于任何人攀登的速度在前方自我再生的楼梯。你正走在其中。',
    keywords: ['GENERATIVE', 'INFINITE', 'YOU ARE HERE'],
    details: [
      { label: 'LENGTH', value: '∞' },
      { label: 'MATERIAL', value: 'CODE, HELVETICA' },
      { label: 'STATUS', value: 'IN PROGRESS' },
    ],
  },
];

export const CYCLE_LENGTH = CASES.length;

/* ------------------------------------------------------------------ */
/*  台阶踢面的 9 组二分词：左词靠左、右词贴右缘，左右对应                 */
/* ------------------------------------------------------------------ */
export interface Dichotomy {
  l: string; // 左词（中文）
  le: string; // 左词英文（下方小字）
  r: string; // 右词（中文）
  re: string; // 右词英文（下方小字）
}
export const DICHOTOMIES: Dichotomy[] = [
  { l: '分', le: 'SPLIT', r: '合', re: 'UNITE' },
  { l: '上', le: 'UP', r: '下', re: 'DOWN' },
  { l: '动', le: 'MOVE', r: '静', re: 'REST' },
  { l: '连', le: 'LINK', r: '隔', re: 'GAP' },
  { l: '公', le: 'PUBLIC', r: '私', re: 'PRIVATE' },
  { l: '通行', le: 'PASS', r: '禁行', re: 'STOP' },
  { l: '平', le: 'EVEN', r: '偏', re: 'OFF' },
  { l: '生', le: 'LIFE', r: '死', re: 'DEATH' },
  { l: '现实', le: 'REAL', r: '梦境', re: 'DREAM' },
];

/** 任意台阶编号（可为任意整数，循环取模）→ 对应二分词 */
export function dichotomyForStep(stepIndex: number): Dichotomy {
  const n = ((stepIndex % DICHOTOMIES.length) + DICHOTOMIES.length) % DICHOTOMIES.length;
  return DICHOTOMIES[n];
}

/* ------------------------------------------------------------------ */
/*  信息框文案：每一组二分词一段策展文字（英文，对应台阶循环）            */
/* ------------------------------------------------------------------ */
export const DICHOTOMY_TEXTS: string[] = [
  // 0 SPLIT / UNITE
  'Every stair begins as a cut — a wound drawn through the floor slab, dividing one level from the next. ' +
    'Yet the same incision is also the gesture that gathers the building back together: people who would never meet ' +
    'on a single floor cross paths on a flight. The stair is at once the split and the suture.',
  // 1 UP / DOWN
  'Up and down are supposed to be opposites, but a stair spends its whole life being both at once. ' +
    'Every riser is a small declaration of ascent; every tread a flat refusal of it. To walk is to negotiate ' +
    'between the two, one foot voting each way.',
  // 2 MOVE / REST
  'A stair is a machine for moving, yet its most beloved moments are still: the landing where a conversation ' +
    'slows, the step where someone sits to tie a shoe, the window tread where light asks you to stop. ' +
    'We draw stairs as arrows and live them as pauses.',
  // 3 LINK / GAP
  'A stair is honest about connection because it is made entirely of disconnection — each tread a separate ' +
    'piece of matter, hovering above the next. The link is never given; it is re-enacted with every footfall. ' +
    'The gap is what keeps the link alive.',
  // 4 PUBLIC / PRIVATE
  'The stair is the most public room and the most private corridor of any building. Strangers pass within ' +
    'a handrail of each other, sharing altitude but not destination. Thresholds stack on thresholds: what is ' +
    'public on the landing becomes private at the door three steps later.',
  // 5 PASS / STOP
  'Every stair is an argument between passage and refusal. Codes decide who may climb; widths decide how many ' +
    'at once; railings decide who is trusted. Some stairs welcome crowds, others stop a single body at a turn. ' +
    'To design a stair is to decide who gets to keep moving.',
  // 6 EQUAL / UNEQUAL
  'A uniform flight promises equality — the same rise, the same run, for every body. But no two bodies climb ' +
    'alike, and a stair that is effortless for one is a wall for another. The most radical stairs we have seen ' +
    'admit this openly, and negotiate step by step.',
  // 7 LIFE / DEATH
  'Stairs appear in folklore as the axis between worlds: the ascent of the living, the descent of the dead, ' +
    'the landing where they might briefly share a view. A stairwell is a vertical commons of memory — ' +
    'every flight someone climbed for the last time is also one someone climbs for the first.',
  // 8 REAL / DREAM
  'In dreams, stairs never behave. They loop, they stretch, the landing arrives one step too late. ' +
    'Perhaps that is why the stair is architecture\'s oldest emblem of ambition — it promises a top floor ' +
    'that the drawing can show but the body can never quite reach. The dream keeps the real stair honest.',
];

/** 任意台阶编号（可为任意整数，循环取模）→ 对应信息框文案 */
export function dichotomyTextForStep(stepIndex: number): string {
  const n = ((stepIndex % DICHOTOMY_TEXTS.length) + DICHOTOMY_TEXTS.length) % DICHOTOMY_TEXTS.length;
  return DICHOTOMY_TEXTS[n];
}

/* ------------------------------------------------------------------ */
/*  信息框：每组二分的字母编号 + 中文策展文案（段落之间以空行分隔）        */
/* ------------------------------------------------------------------ */
export const DICH_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I'];

export const DICHOTOMY_ZH_TEXTS: string[] = [
  // 0 A 分/合
  '“分”代表着空间的划分、边界与差异，是一种相互独立和分离的状态；“合”代表着空间的连接、交汇与融合，是一种相互联系和统一的状态。\n\n' +
    '楼梯的存在源于不同空间之间的分隔，它将原本独立的楼层连接起来，使人在不同空间之间得以自由穿行。然而，楼梯在连接空间的同时，也可能通过不同的路径、方向与使用方式，将人群重新划分，使原本共享的空间产生新的边界。',
  // 1 B 上/下
  '“上”与“下”是最基本的空间方向，上可以是下，下也可以是上。\n\n' +
    '同一段楼梯可以承载着两种完全相反的运动：有人向上，也有人向下。随着身体方向发生了改变，视线、速度、重力感以及对空间的观看方式也随之改变。\n\n' +
    '上与下不是两条不同的道路，而是同一空间中的两个方向。站在不同位置、选择不同方向，同一段楼梯便会产生完全不同的经验。',
  // 2 C 动/静
  '“动”意味着位移、方向与时间的延续，“静”意味着停留、等待与位置的暂时固定。\n\n' +
    '楼梯天然要求了人的身体运动——上升、下降。但是人们也会在楼梯上进行短暂的休息、等待、交谈等静止状态，当身体停止移动，楼梯原本作为“通道”的属性也短暂的改变。\n\n' +
    '动与静是楼梯上不断交替的身体状态。移动让楼梯成为路径，停留则让路径短暂的成为被占据的场所。',
  // 3 D 连/隔
  '“连接”意味着建立了不同空间之间的联系；“分隔”意味着制造距离、边界与差异。\n\n' +
    '连接与分割并不是矛盾双方，而是互为前提。没有差异，就不需要进行连接；而每次的链接，也进一步让我们意识到两端原本就存在着距离。楼梯既承认距离的存在，又提供跨越距离的可能。',
  // 4 E 公/私
  '“公”意味着共享、开放与共同使用；“私”意味着个体、封闭与个人私有。\n\n' +
    '楼梯常常处于公共与私人空间的交界，从街道走进建筑、从公共区域走向私人空间，楼梯承担着空间属性逐渐变化的过程。同时，当人们在公共楼梯中休憩、独处、等待等个人行为，楼梯也可能短暂的变成了一个私人空间。\n\n' +
    '公与私并不是一道门所划出的绝对空间，而是在人的移动、停留与相遇中不断转换。楼梯既允许私人进入公共空间，也允许公共空间短暂的变成私人空间。',
  // 5 F 通行/禁行
  '“通行”代表着空间的开放、路径的连通与身体移动的自由，是一种允许进入和穿越的状态；“禁行”代表着空间的封闭、路径的阻断与行动的限制，是一种拒绝进入和控制通行的状态。\n\n' +
    '楼梯作为连接不同空间的通道，使人能够跨越楼层之间的高度差，实现从一个位置向另一个位置的移动。然而，并非所有楼梯都允许自由通行。不同的身份、权限与空间规则，可能使同一段楼梯成为某些人的通道，却成为另一些人无法跨越的边界。',
  // 6 G 平/偏
  '“公平”代表着空间使用权利的共享、通行机会的均等，是一种不受身份与地位限制的状态；“不公”代表着空间资源的差异化分配、通行权利的不平等，是一种由身份、阶级与权力形成的差别化状态。\n\n' +
    '楼梯作为连接不同楼层的公共通道，在功能上为人们提供了相同的移动方式。然而，看似相同的台阶并不意味着每个人都拥有平等的使用权利。不同的身份、社会地位与权力关系，可能决定人们能够使用哪一段楼梯、抵达哪一个楼层，甚至是否被允许进入某个空间。',
  // 7 H 生/死
  '“生”意味着出现、延续与变化，是不断向前展开的过程；“死”意味着终止、消逝与离开，是生命状态的结束。\n\n' +
    '楼梯天然具有一种关于“过程”的空间特征,在不断重复的迈步中，身体经历着开始、经过与结束。在宗教、纪念性建筑、墓园以及电影和艺术作品中，楼梯也常被赋予更强烈的生命隐喻：上升可以成为新生、超越与进入的象征，下降可以指向消逝、告别与未知。但这种对应并非固定——生与死都可以发生在向上或向下的途中，真正重要的是从一种状态进入另一种状态的过程。',
  // 8 I 现实/梦境
  '“现实”建立在明确的空间规则、物理秩序与身体经验之上；“梦境”则摆脱这些规则，由记忆、潜意识、情绪与想象重新组织空间。\n\n' +
    '现实中的楼梯具有明确的功能与逻辑：每一级台阶都有确定的高度与方向，人通过连续的行走从一个楼层抵达另一个楼层。但在梦境中，楼梯的逻辑可以被重新改写——它可能无限延伸、反复循环、突然中断；向上行走却回到原点，转过平台却进入完全不同的空间。',
];

/** 任意台阶编号（可为任意整数，循环取模）→ 对应中文策展文案 */
export function dichotomyZhTextForStep(stepIndex: number): string {
  const n = ((stepIndex % DICHOTOMY_ZH_TEXTS.length) + DICHOTOMY_ZH_TEXTS.length) % DICHOTOMY_ZH_TEXTS.length;
  return DICHOTOMY_ZH_TEXTS[n];
}

/** 任意台阶编号（可为任意整数，循环取模）→ 对应案例 */
export function caseForStep(stepIndex: number): CaseData {
  const n = ((stepIndex % CYCLE_LENGTH) + CYCLE_LENGTH) % CYCLE_LENGTH;
  return CASES[n];
}

/** 台阶编号 → 案例详情页路径 /case/01 … /case/10 */
export function casePathForStep(stepIndex: number): string {
  return `/case/${caseForStep(stepIndex).id}`;
}
