import { CHARACTER_BY_ID, type Character } from '../data/characters'
import { THEATER } from '../data/season'
import { rotationNotes } from './rotations'

export interface TeamPlan {
  name: string
  members: Character[]
  score: number
  notes: string[]
  viable: boolean
}

export interface AbyssFloorPlan {
  floor: number
  first: TeamPlan
  second: TeamPlan
  warnings: string[]
}

export interface AbyssPlan {
  floors: AbyssFloorPlan[]
  warnings: string[]
}

export interface TheaterActPlan {
  name: string
  boss: string
  tip: string
  team: TeamPlan
}

export interface TheaterPlan {
  eligible: Character[]
  ownedEligible: Character[]
  missingOpening: Character[]
  acts: TheaterActPlan[]
  warnings: string[]
}

export interface PullAdvice {
  id: string
  name: string
  owned: boolean
  priority: '建议抽取' | '可以观望' | '已经持有'
  reason: string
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
  required: Array<(item: Character) => boolean> = [],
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
  required.forEach((predicate) => {
    if (!members.some(predicate)) take(predicate)
  })
  while (members.length < 4 && members.length < ranked.length) {
    const next = ranked.find((item) => !members.includes(item))
    if (!next) break
    members.push(next)
  }
  const complete =
    members.length === 4 &&
    members.some((item) => item.roles.includes('dps')) &&
    hasSustain(members) &&
    required.every((predicate) => members.some(predicate))
  return {
    name,
    members,
    score: members.reduce((sum, item) => sum + item.power, 0),
    notes: complete ? notes : [...notes, '当前勾选人数或生存位不足，这队只能作为过渡配置。'],
    viable: false,
  }
}

function ensureMember(
  team: TeamPlan,
  pool: Character[],
  predicate: (item: Character) => boolean,
  replace: (item: Character) => boolean,
) {
  if (team.members.some(predicate)) return team
  const candidate = pool
    .filter((item) => predicate(item) && !team.members.some((member) => member.id === item.id))
    .sort((a, b) => b.power - a.power)[0]
  if (!candidate) return team
  const index = [...team.members].reverse().findIndex(replace)
  if (index < 0) return team
  const members = [...team.members]
  members[members.length - 1 - index] = candidate
  return { ...team, members }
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
    notes: ['草队可以破翼骏狮雷盾，这队已经按上半三间来组。'],
  },
]

const FLOOR11_FIRST: Template[] = [
  {
    name: '冰伤星超导',
    score: 40,
    slots: [
      ['anastasya', 'sandrone', 'skirk', 'wriothesley', 'ayaka', 'traveler-cryo'],
      ['danica', 'odette', 'yae', 'fischl', 'alyosha', 'raiden'],
      ['odette', 'citlali', 'shenhe', 'rosaria', 'layla'],
      ['danica', 'diona', 'qiqi', 'kokomi', 'bennett', 'zhongli'],
    ],
    notes: ['这队有冰系输出和雷元素：第1间清怪，第2间先用雷打满霜夜灵嗣，再换冰系输出，第3间继续打机关。'],
    require: (members) =>
      members.some((item) => item.element === 'cryo') && members.some((item) => item.element === 'electro'),
  },
  {
    name: '丝柯克冻伤',
    score: 34,
    slots: [
      ['skirk', 'ayaka', 'wriothesley', 'ganyu'],
      ['fischl', 'yae', 'raiden', 'kuki', 'beidou', 'ororon', 'iansan'],
      ['escoffier', 'furina', 'shenhe', 'mona', 'xingqiu'],
      ['escoffier', 'kuki', 'charlotte', 'diona', 'kokomi', 'jean', 'qiqi'],
    ],
    notes: ['这队同时有冰系输出和雷元素：第1间清怪，第2间先用雷打开霜夜灵嗣，第3间继续用冰系输出。'],
    require: (members) =>
      members.some((item) => item.element === 'cryo') && members.some((item) => item.element === 'electro'),
  },
]

const FLOOR11_SECOND: Template[] = [
  {
    name: '风伤扩散',
    score: 38,
    slots: [
      ['varka', 'chasca', 'xiao', 'wanderer', 'heizou'],
      ['faruzan', 'sucrose', 'kazuha', 'prune', 'xianyun'],
      ['durin', 'xiangling', 'bennett', 'fischl', 'yae'],
      ['bennett', 'zhongli', 'layla', 'xianyun', 'jean'],
    ],
    notes: ['这队有风系输出，能吃第11层风伤。第3间没有水系主C，可以直接打免疫水伤的浊水幻灵。'],
    require: (members) =>
      members.some((item) => item.element === 'anemo') &&
      !members.some((item) => item.element === 'hydro' && item.roles.includes('dps')),
  },
  {
    name: '火队蒸发',
    score: 30,
    slots: [
      ['mavuika', 'arlecchino', 'hutao', 'lyney'],
      ['xiangling', 'bennett', 'nicole', 'durin'],
      ['xingqiu', 'yelan', 'furina', 'citlali'],
      ['bennett', 'zhongli', 'thoma', 'xilonen', 'layla'],
    ],
    notes: ['这队用火系主C打第3间浊水幻灵，后台水系只负责挂水，不站场输出。第2间有治疗或护盾应对圣骸兽。'],
    require: (members) =>
      members.some((item) => item.element === 'pyro' && item.roles.includes('dps')) &&
      !members.some((item) => item.element === 'hydro' && item.roles.includes('dps')) &&
      hasSustain(members),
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
    notes: ['魈站场时间长，能吃到场上风伤加成。这队留了护盾位应对古岩龙蜥。'],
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

function planHalf(
  pool: Set<string>,
  owned: Character[],
  templates: Template[],
  prefer: (item: Character) => number,
  fallbackName: string,
  fallbackNotes: string[],
  required: Array<(item: Character) => boolean> = [],
) {
  const matched = bestTemplate(pool, new Set(), templates)
  if (matched) return { team: matched, used: new Set(matched.members.map((item) => item.id)) }
  const team = greedyTeam(owned, new Set(), prefer, fallbackName, fallbackNotes, required)
  return { team, used: new Set(team.members.map((item) => item.id)) }
}

function planFloor(
  ownedIds: string[],
  floor: number,
  firstTemplates: Template[],
  secondTemplates: Template[],
  firstPrefer: (item: Character) => number,
  secondPrefer: (item: Character) => number,
  firstFallback: [string, string[]],
  secondFallback: [string, string[]],
  firstRequired: Array<(item: Character) => boolean> = [],
  secondRequired: Array<(item: Character) => boolean> = [],
): AbyssFloorPlan {
  const pool = ownedSet(ownedIds)
  const owned = ownedIds.map((id) => CHARACTER_BY_ID[id]).filter(Boolean)
  const firstPlan = planHalf(pool, owned, firstTemplates, firstPrefer, firstFallback[0], firstFallback[1], firstRequired)
  const remain = new Set([...pool].filter((id) => !firstPlan.used.has(id)))
  const remainOwned = owned.filter((item) => !firstPlan.used.has(item.id))
  const secondMatched = bestTemplate(remain, new Set(), secondTemplates)
  const secondTeam =
    secondMatched ??
    greedyTeam(remainOwned, new Set(), secondPrefer, secondFallback[0], secondFallback[1], secondRequired)
  const warnings: string[] = []
  if (owned.length < 8) warnings.push(`第${floor}层满星需要上下半各4人且不能重复，当前勾选不足8人。`)
  if (!firstPlan.team.viable) warnings.push(`第${floor}层上半还缺主C或治疗/护盾，满星会比较吃练度。`)
  if (!secondTeam.viable) warnings.push(`第${floor}层下半还缺主C或治疗/护盾，满星会比较吃练度。`)
  return { floor, first: firstPlan.team, second: secondTeam, warnings }
}

export function planAbyss(ownedIds: string[]): AbyssPlan {
  const floor11 = planFloor(
    ownedIds,
    11,
    FLOOR11_FIRST,
    FLOOR11_SECOND,
    (item) => item.power + (item.element === 'cryo' ? 4 : 0) + (item.element === 'electro' ? 2 : 0),
    (item) =>
      item.power +
      (item.element === 'anemo' ? 4 : 0) +
      (item.element === 'pyro' ? 2 : 0) -
      (item.element === 'hydro' && item.roles.includes('dps') ? 3 : 0),
    ['第11层上半过渡队', ['已按第11层三间来组：上半保留冰系输出，并放入雷元素处理第2间霜夜灵嗣。']],
    ['第11层下半过渡队', ['已按第11层三间来组：下半优先风系或火系，第3间不让水系主C站场。']],
    [(item) => item.element === 'cryo', (item) => item.element === 'electro'],
    [(item) => item.element === 'anemo' || (item.element === 'pyro' && item.roles.includes('dps'))],
  )

  floor11.first = ensureMember(
    floor11.first,
    ownedIds.map((id) => CHARACTER_BY_ID[id]).filter(Boolean),
    (item) => item.element === 'electro',
    (item) => item.element !== 'cryo' || !item.roles.includes('dps'),
  )
  if (floor11.second.members.some((item) => floor11.first.members.some((member) => member.id === item.id))) {
    const remainOwned = ownedIds
      .map((id) => CHARACTER_BY_ID[id])
      .filter((item) => item && !floor11.first.members.some((member) => member.id === item.id))
    const remain = new Set(remainOwned.map((item) => item.id))
    floor11.second =
      bestTemplate(remain, new Set(), FLOOR11_SECOND) ??
      greedyTeam(
        remainOwned,
        new Set(),
        (item) =>
          item.power +
          (item.element === 'anemo' ? 4 : 0) +
          (item.element === 'pyro' ? 2 : 0) -
          (item.element === 'hydro' && item.roles.includes('dps') ? 3 : 0),
        '第11层下半过渡队',
        ['已按第11层三间来组：下半优先风系或火系，第3间不让水系主C站场。'],
        [(item) => item.element === 'anemo' || (item.element === 'pyro' && item.roles.includes('dps'))],
      )
  }
  if (floor11.second.members.some((item) => item.element === 'hydro' && item.roles.includes('dps'))) {
    const remain = ownedIds
      .map((id) => CHARACTER_BY_ID[id])
      .filter((item) => item && !floor11.first.members.some((member) => member.id === item.id) && !floor11.second.members.some((member) => member.id === item.id))
    const replacement = remain
      .filter((item) => item.element !== 'hydro' && (item.roles.includes('dps') || item.element === 'anemo' || item.element === 'pyro'))
      .sort((a, b) => b.power - a.power)[0]
    if (replacement) {
      floor11.second = {
        ...floor11.second,
        members: floor11.second.members.map((item) =>
          item.element === 'hydro' && item.roles.includes('dps') ? replacement : item,
        ),
      }
    }
  }
  const floor12 = planFloor(
    ownedIds,
    12,
    FIRST_HALF,
    SECOND_HALF,
    (item) => item.power + (item.element === 'cryo' ? 3 : 0) + (item.tags.includes('stellar-conduct') ? 4 : 0),
    (item) =>
      item.power +
      (item.element === 'anemo' ? 4 : 0) +
      (item.tags.includes('swirl') ? 3 : 0) +
      (item.element === 'pyro' || item.element === 'electro' ? 2 : 0),
    ['第12层上半过渡队', ['未凑齐完整星烁模板，已按冰、雷、生存位尽量拼出上半队伍。']],
    ['第12层下半过渡队', ['未凑齐完整风扩模板，已尽量留下风系，以及火或雷。']],
  )

  const warnings = [...floor11.warnings, ...floor12.warnings]
  if (!floor11.first.members.some((item) => item.element === 'electro')) {
    warnings.push('第11层上半没有雷元素，第2间霜夜灵嗣会很难打开。')
  }
  if (floor11.second.members.some((item) => item.element === 'hydro' && item.roles.includes('dps'))) {
    warnings.push('第11层下半有水系主C，第3间浊水幻灵免疫水伤，建议换人。')
  }
  if (!floor12.first.members.some((item) => item.element === 'cryo')) {
    warnings.push('第12层上半没有冰元素，较难吃到本期星烁反应加成。')
  }
  if (!floor12.second.members.some((item) => item.element === 'anemo')) {
    warnings.push('第12层下半没有风元素，凛狼分身和场上风伤加成都会很难处理。')
  }

  floor11.first = { ...floor11.first, notes: rotationNotes(floor11.first.members, '11-first') }
  floor11.second = { ...floor11.second, notes: rotationNotes(floor11.second.members, '11-second') }
  floor12.first = { ...floor12.first, notes: rotationNotes(floor12.first.members, '12-first') }
  floor12.second = { ...floor12.second, notes: rotationNotes(floor12.second.members, '12-second') }

  return { floors: [floor11, floor12], warnings }
}

function theaterScore(character: Character, prefer: string[]) {
  let score = character.power
  prefer.forEach((tag) => {
    if (character.element === tag || character.tags.includes(tag) || character.weapon === '弓' && tag === 'bow' || character.weapon === '双手剑' && tag === 'claymore') {
      score += 4
    }
    if (tag === 'heal' && character.roles.includes('healer')) score += 5
    if (tag === 'shield' && character.roles.includes('shielder')) score += 5
    if (tag === 'plunge' && character.tags.includes('plunge')) score += 4
  })
  if (character.roles.includes('dps')) score += 2
  return score
}

function pickActTeam(eligible: Character[], stamina: Map<string, number>, prefer: string[], boss: boolean): TeamPlan {
  const ranked = [...eligible].sort((a, b) => {
    const staminaGap = Number((stamina.get(b.id) ?? 0) > 0) - Number((stamina.get(a.id) ?? 0) > 0)
    return staminaGap || theaterScore(b, prefer) - theaterScore(a, prefer) || b.rarity - a.rarity
  })
  const members: Character[] = []
  const take = (predicate: (item: Character) => boolean) => {
    const found = ranked.find((item) => !members.includes(item) && predicate(item))
    if (found) members.push(found)
  }
  take((item) => item.roles.includes('dps'))
  if (prefer.includes('heal')) take((item) => item.roles.includes('healer'))
  else take((item) => item.roles.includes('healer') || item.roles.includes('shielder'))
  while (members.length < 4 && members.length < ranked.length) {
    const next = ranked.find((item) => !members.includes(item))
    if (!next) break
    members.push(next)
  }
  const reused = members.some((item) => (stamina.get(item.id) ?? 0) <= 0)
  members.forEach((item) => stamina.set(item.id, Math.max(0, (stamina.get(item.id) ?? 1) - 1)))
  const complete = members.length === 4
  const notes = ['从当前勾选且可上场的角色里，按本幕机制挑选。']
  if (!complete) notes.push('可上场角色不足4人，先列出目前能用的角色。')
  if (reused) notes.push('可上场人数偏少，这一幕有角色需要再次出场，实战里留意活力。')
  return {
    name: boss ? '首领幕队伍' : '普通幕队伍',
    members,
    score: members.reduce((sum, item) => sum + item.power, 0),
    notes,
    viable: complete && members.some((item) => item.roles.includes('dps')) && !reused,
  }
}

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
  const ownedEligible = eligible.filter((item) => owned.has(item.id))
  const missingOpening = THEATER.opening.filter((id) => !owned.has(id)).map((id) => CHARACTER_BY_ID[id])
  const warnings: string[] = []

  if (ownedEligible.length < 8) warnings.push('简单难度至少需要8名符合条件的角色。开幕试用可以补足开幕位，但不能代替整队人数。')
  if (ownedEligible.length < 16) warnings.push('困难难度需要16名角色。当前可用人数还不够冲更高难度。')
  if (ownedEligible.length < 22) warnings.push('幻想真境的月谕满星通常要准备22名以上角色，并给每人留出轮换。')

  const stamina = new Map(eligible.map((item) => [item.id, 2]))
  const bossActs = new Set(['第3幕', '第6幕', '第8幕', '第10幕'])
  const planned = new Map<string, TeamPlan>()
  const assignOrder = [...THEATER.acts].sort((a, b) => Number(bossActs.has(b.name)) - Number(bossActs.has(a.name)))
  assignOrder.forEach((act) => {
    planned.set(act.name, pickActTeam(eligible, stamina, act.prefer, bossActs.has(act.name)))
  })

  const acts = THEATER.acts.map((act) => {
    const team = planned.get(act.name) ?? pickActTeam(eligible, stamina, act.prefer, bossActs.has(act.name))
    return {
      name: act.name,
      boss: act.boss,
      tip: act.tip,
      team: { ...team, notes: rotationNotes(team.members, act.name) },
    }
  })

  return { eligible, ownedEligible, missingOpening, acts, warnings }
}

export function recommendPulls(ownedIds: string[]): PullAdvice[] {
  const owned = ownedSet(ownedIds)
  const ownedChars = ownedIds.map((id) => CHARACTER_BY_ID[id]).filter(Boolean)
  const anemoDps = ownedChars.some((item) => item.element === 'anemo' && item.roles.includes('dps'))
  const pyroSupport = ownedChars.some((item) => item.element === 'pyro' && (item.roles.includes('support') || item.roles.includes('shielder') || item.roles.includes('healer')))
  const theaterPyro = ownedChars.filter((item) => item.element === 'pyro').length

  return [
    {
      id: 'varka',
      name: '法尔伽',
      owned: owned.has('varka'),
      priority: owned.has('varka') ? '已经持有' : anemoDps ? '可以观望' : '建议抽取',
      reason: owned.has('varka')
        ? '已经持有。第11层风伤和第12层下半都能继续用他。'
        : anemoDps
          ? '你已有风系主C。法尔伽仍能加强第11层风伤和第12层下半，但不是唯一选择。'
          : '第11层有风伤加成，第12层下半也吃场上风伤。当前勾选里缺少风系主C，法尔伽能补上这个空位。',
    },
    {
      id: 'nicole',
      name: '尼可',
      owned: owned.has('nicole'),
      priority: owned.has('nicole') ? '已经持有' : pyroSupport && theaterPyro >= 3 ? '可以观望' : '建议抽取',
      reason: owned.has('nicole')
        ? '已经持有。她能给火队提供攻击和护盾，剧诗第10幕也用得上。'
        : pyroSupport && theaterPyro >= 3
          ? '你已有火系辅助，剧诗火元素人数也还够。尼可是补强，不是刚需。'
          : '尼可是火系辅助兼护盾，能补深渊火队，也能用于本期剧诗的火元素幕次。',
    },
  ]
}
