import { CHARACTER_BY_ID, type Character } from '../data/characters'
import { THEATER } from '../data/season'

export interface TeamPlan {
  name: string
  members: Character[]
  score: number
  notes: string[]
  viable: boolean
}

export interface AbyssPlan {
  first: TeamPlan
  second: TeamPlan
  warnings: string[]
}

export interface TheaterPlan {
  eligible: Character[]
  ownedEligible: Character[]
  missingOpening: Character[]
  teams: TeamPlan[]
  warnings: string[]
}

interface Template {
  name: string
  score: number
  slots: string[][]
  notes: string[]
  require?: (members: Character[]) => boolean
}

function ownedSet(ids: string[]) {
  return new Set(ids)
}

function pick(pool: Set<string>, used: Set<string>, options: string[]) {
  return options.find((id) => pool.has(id) && !used.has(id) && CHARACTER_BY_ID[id])
}

function fillTeam(pool: Set<string>, used: Set<string>, template: Template): TeamPlan | null {
  const chosen: string[] = []
  const localUsed = new Set(used)
  for (const slot of template.slots) {
    const id = pick(pool, localUsed, slot)
    if (!id) return null
    chosen.push(id)
    localUsed.add(id)
  }
  const members = chosen.map((id) => CHARACTER_BY_ID[id])
  if (template.require && !template.require(members)) return null
  const power = members.reduce((sum, item) => sum + item.power, 0)
  return {
    name: template.name,
    members,
    score: template.score + power,
    notes: template.notes,
    viable: true,
  }
}

function hasSustain(members: Character[]) {
  return members.some((item) => item.roles.includes('healer') || item.roles.includes('shielder'))
}

function greedyTeam(
  pool: Character[],
  used: Set<string>,
  prefer: (item: Character) => number,
  name: string,
  notes: string[],
): TeamPlan {
  const available = pool.filter((item) => !used.has(item.id))
  const ranked = [...available].sort((a, b) => prefer(b) - prefer(a) || b.power - a.power)
  const members: Character[] = []
  const take = (predicate: (item: Character) => boolean) => {
    const found = ranked.find((item) => !members.includes(item) && predicate(item))
    if (found) members.push(found)
  }
  take((item) => item.roles.includes('dps'))
  take((item) => item.roles.includes('healer') || item.roles.includes('shielder'))
  while (members.length < 4 && members.length < ranked.length) {
    const next = ranked.find((item) => !members.includes(item))
    if (!next) break
    members.push(next)
  }
  const complete = members.length === 4 && members.some((item) => item.roles.includes('dps')) && hasSustain(members)
  return {
    name,
    members,
    score: members.reduce((sum, item) => sum + item.power, 0),
    notes: complete ? notes : [...notes, '当前勾选人数或生存位不足，这队只能作为过渡配置。'],
    viable: false,
  }
}

const FIRST_HALF: Template[] = [
  {
    name: '星超导',
    score: 40,
    slots: [
      ['anastasya', 'mitya', 'sandrone', 'wriothesley', 'cyno', 'traveler-cryo'],
      ['danica', 'odette', 'yae', 'alyosha', 'fischl'],
      ['odette', 'anastasya', 'traveler-cryo', 'citlali', 'layla', 'rosaria'],
      ['danica', 'diona', 'qiqi', 'alyosha', 'zhongli', 'bennett', 'kokomi'],
    ],
    notes: ['上半吃星烁反应伤害加成。冰与雷同时在场，并尽量带能转化星超导的角色。'],
    require: (members) =>
      members.some((item) => item.tags.includes('stellar-conduct') || item.tags.includes('cryo')) &&
      members.some((item) => item.element === 'electro') &&
      members.some((item) => item.element === 'cryo'),
  },
  {
    name: '星扩散',
    score: 36,
    slots: [
      ['vesna', 'mizuki', 'anastasya', 'traveler-cryo'],
      ['odette', 'anastasya', 'traveler-cryo', 'citlali'],
      ['vodyanitsa', 'faruzan', 'sucrose', 'jean'],
      ['qiqi', 'diona', 'jean', 'xianyun', 'vodyanitsa'],
    ],
    notes: ['风与冰组成星扩散，同样吃上半星烁加成。风系主C若要留给下半，可改走星超导。'],
    require: (members) =>
      members.some((item) => item.element === 'anemo') && members.some((item) => item.element === 'cryo'),
  },
  {
    name: '那维莱特',
    score: 28,
    slots: [
      ['neuvillette'],
      ['furina', 'mona', 'xingqiu', 'yelan'],
      ['xilonen', 'zhongli', 'kazuha', 'sucrose', 'citlali'],
      ['baizhu', 'kokomi', 'jean', 'charlotte', 'diona'],
    ],
    notes: ['上半不强制星烁。那维莱特可用冰或火协助处理翼骏狮的雷盾。'],
  },
  {
    name: '玛薇卡火队',
    score: 26,
    slots: [
      ['mavuika', 'arlecchino', 'hutao', 'lyney'],
      ['xilonen', 'citlali', 'zhongli', 'sucrose'],
      ['bennett', 'nicole', 'xiangling', 'iansan'],
      ['furina', 'yelan', 'xingqiu', 'chevreuse', 'rosaria'],
    ],
    notes: ['火队能破翼骏狮雷盾，也能打箭士根须。12-2上半火抗较高，输出窗口要抓紧。'],
  },
  {
    name: '丝柯克冻伤',
    score: 25,
    slots: [
      ['skirk', 'ayaka', 'wriothesley', 'lohen'],
      ['escoffier', 'furina', 'shenhe', 'mona'],
      ['furina', 'xingqiu', 'yelan', 'mona'],
      ['escoffier', 'charlotte', 'diona', 'kokomi', 'jean'],
    ],
    notes: ['冰队吃第11层冰伤加成，也能处理上半多数机制。'],
  },
  {
    name: '奈芙尔月绽放',
    score: 24,
    slots: [
      ['nefer'],
      ['lauma', 'nahida', 'columbina'],
      ['columbina', 'aino', 'xingqiu', 'furina'],
      ['diona', 'yaoyao', 'baizhu', 'kuki', 'kokomi'],
    ],
    notes: ['草队可以破翼骏狮雷盾。下半若缺风系，不要把砂糖提前用掉。'],
  },
]

const SECOND_HALF: Template[] = [
  {
    name: '法尔伽双火',
    score: 40,
    slots: [
      ['varka', 'chasca', 'xiao', 'wanderer'],
      ['durin', 'xiangling', 'mavuika', 'bennett'],
      ['nicole', 'bennett', 'thoma', 'xiangling'],
      ['prune', 'sucrose', 'faruzan', 'kazuha', 'bennett'],
    ],
    notes: ['下半需要场上风伤，并用火或雷扩散打破凛狼分身。法尔伽队把火元素留在后台即可。'],
    require: (members) => members.some((item) => item.element === 'anemo') && members.some((item) => item.element === 'pyro' || item.element === 'electro'),
  },
  {
    name: '恰斯卡混伤',
    score: 36,
    slots: [
      ['chasca'],
      ['mavuika', 'bennett', 'xiangling', 'durin'],
      ['iansan', 'ororon', 'fischl', 'yae'],
      ['bennett', 'layla', 'zhongli', 'diona'],
    ],
    notes: ['恰斯卡可同时提供风伤，以及守望者需要的火、雷记录。'],
  },
  {
    name: '砂糖扩火',
    score: 32,
    slots: [
      ['mavuika', 'arlecchino', 'hutao', 'xiangling', 'yoimiya'],
      ['sucrose', 'lanyan', 'kazuha', 'prune'],
      ['citlali', 'xingqiu', 'furina', 'mona', 'layla'],
      ['bennett', 'nicole', 'iansan', 'zhongli'],
    ],
    notes: ['没有风系主C时，让砂糖或蓝砚负责扩散。守望者记录阶段不要只打主C自己的元素。'],
    require: (members) => members.some((item) => item.tags.includes('swirl') || item.element === 'anemo'),
  },
  {
    name: '菲林斯扩雷',
    score: 30,
    slots: [
      ['flins', 'clorinde', 'raiden', 'varesa', 'cyno'],
      ['ineffa', 'fischl', 'yae', 'ororon'],
      ['columbina', 'furina', 'xingqiu', 'yelan'],
      ['sucrose', 'lanyan', 'kazuha', 'jean'],
    ],
    notes: ['雷伤配合风扩散可以处理凛狼。哥伦比娅负责守望者的水元素记录。'],
  },
  {
    name: '魈下落',
    score: 28,
    slots: [
      ['xiao', 'wanderer', 'heizou'],
      ['faruzan', 'xianyun', 'furina', 'bennett'],
      ['durin', 'xiangling', 'fischl', 'yae'],
      ['zhongli', 'bennett', 'xianyun', 'layla'],
    ],
    notes: ['魈站场时间长，能吃到场上风伤加成。古岩龙蜥建议留一个护盾位。'],
  },
]

function bestTemplate(pool: Set<string>, used: Set<string>, templates: Template[]) {
  let best: TeamPlan | null = null
  for (const template of templates) {
    const team = fillTeam(pool, used, template)
    if (team && (!best || team.score > best.score)) best = team
  }
  return best
}

export function planAbyss(ownedIds: string[]): AbyssPlan {
  const pool = ownedSet(ownedIds)
  const owned = ownedIds.map((id) => CHARACTER_BY_ID[id]).filter(Boolean)
  const warnings: string[] = []

  const first = bestTemplate(pool, new Set(), FIRST_HALF)
  const used = new Set(first?.members.map((item) => item.id) ?? [])
  const second = bestTemplate(pool, used, SECOND_HALF)

  const firstTeam =
    first ??
    greedyTeam(
      owned,
      new Set(),
      (item) => item.power + (item.element === 'cryo' ? 3 : 0) + (item.tags.includes('stellar-conduct') ? 4 : 0),
      '上半过渡队',
      ['未凑齐完整星烁模板，已按冰、雷、生存位尽量拼出上半队伍。'],
    )
  firstTeam.members.forEach((item) => used.add(item.id))

  const secondTeam =
    second ??
    greedyTeam(
      owned,
      used,
      (item) =>
        item.power +
        (item.element === 'anemo' ? 4 : 0) +
        (item.tags.includes('swirl') ? 3 : 0) +
        (item.element === 'pyro' || item.element === 'electro' ? 2 : 0),
      '下半过渡队',
      ['未凑齐完整风扩模板，已尽量留下风系，以及火或雷。'],
    )

  if (owned.length < 8) warnings.push('深渊满星需要上下半各4人且不能重复，当前勾选不足8人。')
  if (!firstTeam.viable) warnings.push('上半还缺主C或治疗/护盾，满星会比较吃练度。')
  if (!secondTeam.viable) warnings.push('下半还缺主C或治疗/护盾，满星会比较吃练度。')
  if (!firstTeam.members.some((item) => item.element === 'cryo')) {
    warnings.push('上半没有冰元素，较难吃到本期星烁反应加成。')
  }
  if (!secondTeam.members.some((item) => item.element === 'anemo')) {
    warnings.push('下半没有风元素，凛狼分身和场上风伤加成都会很难处理。')
  }

  return { first: firstTeam, second: secondTeam, warnings }
}

const THEATER_TEAMS: Template[] = [
  {
    name: '月结晶',
    score: 40,
    slots: [
      ['zibai', 'navia', 'itto', 'ningguang', 'noelle'],
      ['linnea', 'xilonen', 'albedo', 'chiori', 'gorou'],
      ['columbina', 'furina', 'aino', 'xingqiu'],
      ['illuga', 'zhongli', 'bennett', 'noelle'],
    ],
    notes: ['适合第8幕蕴光月守宫。叶洛亚是开幕角色，治疗也方便解开月守宫的茧。'],
  },
  {
    name: '阿蕾奇诺蒸发',
    score: 34,
    slots: [
      ['arlecchino', 'mavuika', 'hutao', 'lyney'],
      ['xingqiu', 'yelan', 'furina'],
      ['bennett', 'xiangling', 'nicole'],
      ['zhongli', 'layla', 'thoma', 'xilonen'],
    ],
    notes: ['三位开幕角色可直接组成蒸发队，适合第10幕需要火元素的首领。'],
  },
  {
    name: '玛薇卡超载',
    score: 33,
    slots: [
      ['mavuika', 'arlecchino'],
      ['iansan', 'chevreuse', 'bennett'],
      ['bennett', 'nicole', 'xiangling'],
      ['xilonen', 'zhongli', 'chevreuse', 'iansan'],
    ],
    notes: ['伊安珊是本期特邀。玛薇卡队建议留给第10幕。'],
  },
  {
    name: '娜维娅结晶',
    score: 30,
    slots: [
      ['navia', 'ningguang', 'itto'],
      ['furina', 'bennett', 'xiangling', 'mavuika'],
      ['xilonen', 'zhongli', 'albedo', 'chiori'],
      ['bennett', 'noelle', 'gorou', 'illuga'],
    ],
    notes: ['岩伤适合第6幕破岩盾。娜维娅与芙宁娜都是开幕角色。'],
  },
  {
    name: '那维莱特',
    score: 29,
    slots: [
      ['neuvillette', 'mualani', 'ayato', 'tartaglia'],
      ['furina', 'mona', 'yelan', 'xingqiu'],
      ['xilonen', 'zhongli', 'kazuha'],
      ['baizhu', 'kokomi', 'sigewinne', 'barbara'],
    ],
    notes: ['那维莱特的重击带芒性，适合第3幕场力发生装置。'],
  },
]

export function planTheater(ownedIds: string[], useOpeningTrials: boolean): TheaterPlan {
  const owned = ownedSet(ownedIds)
  const guestSet = new Set(THEATER.guests)
  const openingSet = new Set(THEATER.opening)
  const eligible = Object.values(CHARACTER_BY_ID).filter((item) => {
    const elementOk = (THEATER.elements as readonly string[]).includes(item.element)
    const guestOk = guestSet.has(item.id)
    const openingTrial = useOpeningTrials && openingSet.has(item.id)
    return (owned.has(item.id) && (elementOk || guestOk)) || openingTrial
  })
  const pool = new Set(eligible.map((item) => item.id))
  const ownedEligible = eligible.filter((item) => owned.has(item.id))
  const missingOpening = THEATER.opening.filter((id) => !owned.has(id)).map((id) => CHARACTER_BY_ID[id])
  const warnings: string[] = []

  if (ownedEligible.length < 8) warnings.push('简单难度至少需要8名符合条件的角色。开幕试用可以补足开幕位，但不能代替整队人数。')
  if (ownedEligible.length < 16) warnings.push('困难难度需要16名角色。当前可用人数还不够冲更高难度。')
  if (ownedEligible.length < 22) warnings.push('幻想真境的月谕满星通常要准备22名以上角色，并给每人留出轮换。')

  const teams: TeamPlan[] = []
  const used = new Set<string>()
  for (const template of THEATER_TEAMS) {
    const team = fillTeam(pool, used, template)
    if (team) {
      teams.push(team)
      team.members.forEach((item) => used.add(item.id))
    }
  }
  if (teams.length === 0) {
    teams.push(
      greedyTeam(
        eligible,
        new Set(),
        (item) => item.power,
        '剧诗过渡队',
        ['当前可用角色还组不出本期推荐模板，先用练度最高的四人过渡。'],
      ),
    )
  }

  return { eligible, ownedEligible, missingOpening, teams, warnings }
}
