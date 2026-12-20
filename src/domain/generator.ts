import { createPortion, id, mealNutrients, validateDiet } from './diet'
import { foodKinds, servingFor, type FoodRole } from './food-kinds'
import { defaultMacroTargets, validateMacroTargets, type MacroTargets } from './macros'
import type { DayVariant, Diet, Food, FoodGroup, FoodServing, ID, Meal, Patient, VarietyRules, Weekday } from './models'
import { targetTolerance } from './plan-check'
import { fitPortions, type FitItem, type FitTarget } from './portion-fit'
import { defaultVarietyRules, groupLabels, mainGroups, validateVarietyRules } from './variety'

export interface GeneratorOptions { targetKcal: number; mode: 'fixed' | 'multiple'; macroTargets?: MacroTargets; rules?: VarietyRules }
/** "notes" lists every rule or choice that could not be honoured, ready to be shown to the professional. */
export interface GeneratedWeek { diet: Diet; notes: string[] }

type Slot = { meal: number; roles: FoodRole[]; label: string; optional?: boolean; /** Tried in the search for a better macro split; the others only rotate. */ fits?: boolean }
const meals = [{ name: 'Colazione', share: .22 }, { name: 'Spuntino', share: .08 }, { name: 'Pranzo', share: .35 }, { name: 'Merenda', share: .08 }, { name: 'Cena', share: .27 }]
const slots: Slot[] = [
  { meal: 0, roles: ['breakfast', 'bread'], label: 'cereali o pane', fits: true }, { meal: 0, roles: ['milk'], label: 'latte o yogurt', optional: true, fits: true }, { meal: 0, roles: ['fruit'], label: 'frutta' },
  { meal: 1, roles: ['fruit'], label: 'frutta' }, { meal: 1, roles: ['nuts'], label: 'frutta secca', optional: true, fits: true },
  { meal: 2, roles: ['grain'], label: 'primo', fits: true }, { meal: 2, roles: ['main'], label: 'secondo', fits: true }, { meal: 2, roles: ['vegetable'], label: 'verdura' }, { meal: 2, roles: ['oil'], label: 'olio' },
  { meal: 3, roles: ['fruit'], label: 'frutta' }, { meal: 3, roles: ['milk'], label: 'latte o yogurt', optional: true, fits: true },
  { meal: 4, roles: ['main'], label: 'secondo', fits: true }, { meal: 4, roles: ['bread', 'tuber'], label: 'pane o patate', fits: true }, { meal: 4, roles: ['vegetable'], label: 'verdura' }, { meal: 4, roles: ['oil'], label: 'olio' },
]
/** Portion limits inside a generated day: foods eaten in several meals share the daily portions of the source. */
function mealServing(food: Food): FoodServing {
  const serving = servingFor(food)!; const { role, dailyPortions } = foodKinds[food.kind!]
  if (!dailyPortions) return serving
  const times = slots.filter(slot => slot.roles.includes(role!)).length
  const shared = Math.floor(serving.typical * dailyPortions / times / serving.step) * serving.step
  return { ...serving, max: Math.max(serving.min, Math.min(serving.max, shared)) }
}
const lunchMain = slots.findIndex(slot => slot.meal === 2 && slot.roles[0] === 'main')
const dinnerMain = slots.findIndex(slot => slot.meal === 4 && slot.roles[0] === 'main')
const mainMeals = 14

/** Penalties of the search, from "never" to "if possible". Only their order matters; they have no nutritional meaning. */
const penalty = { overMaximum: 1000, kindLimit: 300, sameMain: 200, otherOption: 150, leftovers: 100, sameDay: 60, underMinimum: 30, fallback: 15, sameGroup: 4, nextDay: 2, repeated: 1.2, taste: .3, preferred: -8 }

type Candidate = { food: Food; role: FoodRole; group?: FoodGroup; preferred: boolean; weeklyMax?: number; taste: number; item: Omit<FitItem, 'meal'> }
/** Seven days by slot; null is an optional slot left empty. */
type Week = (Candidate | null | undefined)[][]

/** Stable pseudo-random number between 0 and 1: patients get different menus, the same patient always the same one. */
function stableOrder(text: string) {
  let hash = 2166136261
  for (let index = 0; index < text.length; index++) hash = Math.imul(hash ^ text.charCodeAt(index), 16777619)
  hash = Math.imul(hash ^ (hash >>> 15), 2246822507)
  return ((hash ^ (hash >>> 13)) >>> 0) / 4294967296
}

function varietyCost(week: Week, rules: VarietyRules, available: Set<FoodGroup>, other?: Week) {
  let cost = 0
  const uses = new Map<Candidate, number>(); const groups = new Map<FoodGroup, number>(); const kinds = new Map<string, number>()
  for (let day = 0; day < 7; day++) {
    const today = new Set<Candidate>()
    for (const choice of week[day]) {
      if (!choice) continue
      uses.set(choice, (uses.get(choice) ?? 0) + 1)
      if (choice.group) groups.set(choice.group, (groups.get(choice.group) ?? 0) + 1)
      if (choice.weeklyMax) kinds.set(choice.food.kind!, (kinds.get(choice.food.kind!) ?? 0) + 1)
      cost += choice.taste * penalty.taste
      if (choice.food.fallback && !choice.preferred) cost += penalty.fallback
      if (choice.role === 'oil') continue
      if (today.has(choice)) cost += penalty.sameDay
      today.add(choice)
      if (day && week[day - 1].includes(choice)) cost += penalty.nextDay
    }
    const [lunch, dinner] = [week[day][lunchMain], week[day][dinnerMain]]
    if (lunch?.group && lunch.group === dinner?.group) cost += penalty.sameGroup
    if (day && lunch && week[day - 1][dinnerMain] === lunch) cost += penalty.leftovers
    if (other) for (const choice of [lunch, dinner]) if (choice && (other[day][lunchMain] === choice || other[day][dinnerMain] === choice)) cost += penalty.otherOption
  }
  for (const [choice, count] of uses) {
    const limit = choice.role === 'main' ? rules.maxSameMain : 3
    if (choice.preferred) cost += penalty.preferred * Math.min(count, limit)
    if (choice.role === 'main' && count > limit) cost += penalty.sameMain * (count - limit)
    if (choice.role !== 'oil') cost += penalty.repeated * (count - 1) ** 2
    if (choice.weeklyMax && kinds.get(choice.food.kind!)! > choice.weeklyMax) cost += penalty.kindLimit
  }
  for (const group of available) {
    const count = groups.get(group) ?? 0; const { min, max } = rules.groups[group]
    cost += Math.max(0, min - count) * penalty.underMinimum + Math.max(0, count - max) * penalty.overMaximum
  }
  return cost
}

/** Chooses the foods of one option: a first rotation that respects the rules, then targeted replacements and swaps. */
function chooseWeek(pools: Candidate[][], rules: VarietyRules, available: Set<FoodGroup>, target: FitTarget, other?: Week): Week {
  const week: Week = Array.from({ length: 7 }, () => slots.map(() => undefined))
  const variety = () => varietyCost(week, rules, available, other)
  const fits = new Map<string, number>()
  const distance = (day: number) => {
    const chosen = week[day]
    const key = chosen.map(choice => choice?.food.id ?? '').join('|')
    const known = fits.get(key)
    if (known !== undefined) return known
    const { score, totals } = fitPortions(dayItems(chosen), target, false)
    const energy = totals.carbs * 4 + totals.protein * 4 + totals.fat * 9
    const worst = Math.max(Math.abs(totals.kcal / target.kcal - 1) * 100 / targetTolerance.kcalPercent, ...([[totals.carbs * 4, target.macros.carbsPercent], [totals.protein * 4, target.macros.proteinPercent], [totals.fat * 9, target.macros.fatPercent]] as const).map(([kcal, percent]) => Math.abs(kcal / energy * 100 - percent) / targetTolerance.macroPoints))
    // Mild up to about half of the tolerance, then comparable to missing a weekly frequency.
    const result = score * 60 + Math.max(0, worst - .5) ** 2 * 25 + (worst > .9 ? 8 + (worst - .9) * 40 : 0)
    fits.set(key, result)
    return result
  }
  const tryBest = (day: number, slot: number, withFit: boolean) => {
    const original = week[day][slot]
    let best = original; let bestCost = original === undefined ? Infinity : variety() + (withFit ? distance(day) : 0) - 1e-9
    for (const candidate of pools[slot]) {
      if (candidate === original) continue
      week[day][slot] = candidate
      let cost = variety()
      if (cost >= bestCost) continue
      if (withFit) cost += distance(day)
      if (cost < bestCost) { best = candidate; bestCost = cost }
    }
    week[day][slot] = best
    return best !== original
  }
  for (let day = 0; day < 7; day++) slots.forEach((_, slot) => { if (pools[slot].length) tryBest(day, slot, false); else week[day][slot] = null })
  for (let pass = 0; pass < 6; pass++) {
    let improved = false
    for (let day = 0; day < 7; day++) slots.forEach((slot, index) => { if (slot.fits && pools[index].length) improved = tryBest(day, index, true) || improved })
    // Exchanging two courses keeps the weekly frequencies and can pair a lighter day with a richer one.
    for (let first = 0; first < mainMeals; first++) for (let second = first + 1; second < mainMeals; second++) {
      const [dayA, dayB] = [first >> 1, second >> 1]; const [slotA, slotB] = [first & 1 ? dinnerMain : lunchMain, second & 1 ? dinnerMain : lunchMain]
      const cost = () => variety() + distance(dayA) + (dayA === dayB ? 0 : distance(dayB))
      const before = cost(); const [a, b] = [week[dayA][slotA], week[dayB][slotB]]
      week[dayA][slotA] = b; week[dayB][slotB] = a
      if (cost() < before - 1e-9) improved = true
      else { week[dayA][slotA] = a; week[dayB][slotB] = b }
    }
    if (!improved) break
  }
  return week
}

const dayItems = (chosen: Week[number]): FitItem[] => chosen.flatMap((choice, slot) => choice ? [{ ...choice.item, meal: slots[slot].meal }] : [])
const wholeFormat = new Intl.NumberFormat('it-IT', { maximumFractionDigits: 0 })
const whole = (value: number) => wholeFormat.format(value)
const rangeText = ({ min, max }: { min: number; max: number }) => max >= mainMeals ? `almeno ${min}` : min === max ? `${min}` : `${min}–${max}`

/** One line for the professional, built only from the rules and the numbers of the plan: never from clinical notes. */
function mealReason(meal: Meal, chosen: (Candidate | null | undefined)[], dayKcal: number, rules: VarietyRules, order?: { position: number; total: number }) {
  const { kcal, protein } = mealNutrients(meal)
  const main = chosen.find(choice => choice?.role === 'main')
  const preferred = chosen.flatMap(choice => choice?.preferred ? [choice.food.name] : [])
  const opening = main?.group && order
    ? `${groupLabels[main.group]}: ${order.position}° pasto su ${order.total} nella settimana (regola: ${rangeText(rules.groups[main.group])})`
    : `${chosen.flatMap(choice => choice ? [choice.food.name] : []).join(', ')} a rotazione per variare la settimana`
  return `${opening}${preferred.length ? `; ${preferred.join(' e ')} tra i preferiti del paziente` : ''}. Circa ${whole(kcal)} kcal, ${whole(kcal / dayKcal * 100)}% del giorno, con ${whole(protein)} g di proteine.`
}

/**
 * Deterministic weekly compiler. Structured exclusions are never relaxed; weekly maximums are never exceeded;
 * minimums and the repetition limit are reported in "notes" when they cannot be met.
 */
export function generateWeek(diet: Diet, foods: Food[], patient: Patient | undefined, options: GeneratorOptions): GeneratedWeek {
  const { targetKcal, mode } = options
  if (!Number.isFinite(targetKcal) || targetKcal <= 0 || targetKcal > 10000) throw new Error('Inserisci un obiettivo energetico positivo, non oltre 10.000 kcal, definito dal nutrizionista.')
  const macros = options.macroTargets ?? patient?.energyProfile?.macroTargets ?? defaultMacroTargets
  validateMacroTargets(macros)
  const rules = options.rules ?? patient?.varietyRules ?? defaultVarietyRules
  validateVarietyRules(rules)
  const excluded = new Set(patient?.intake?.excludedFoodIds ?? []); const preferred = new Set(patient?.intake?.preferredFoodIds ?? [])
  const notes: string[] = []

  const usable = (food: Food) => !excluded.has(food.id) && food.per100g.kcal > 0 && !!servingFor(food)
  const inRole = (food: Food, roles: FoodRole[]) => !!food.kind && !!foodKinds[food.kind].role && roles.includes(foodKinds[food.kind].role!)
  const taste = (option: number, food: Food) => stableOrder(`${patient?.id ?? ''}:${option}:${food.id}`)
  const known = new Map<ID, Candidate>()
  const pools = slots.map(slot => foods.filter(food => usable(food) && inRole(food, slot.roles)).flatMap(food => {
    const { role, group, weeklyMax } = foodKinds[food.kind!]
    if (group && !rules.groups[group].max) return []
    if (!known.has(food.id)) known.set(food.id, { food, role: role!, group, weeklyMax, preferred: preferred.has(food.id), taste: taste(0, food), item: { food, serving: mealServing(food) } })
    return [known.get(food.id)!]
  }))
  slots.forEach((slot, index) => {
    if (pools[index].length) return
    const removed = foods.filter(food => inRole(food, slot.roles) && excluded.has(food.id)).length
    const ruledOut = foods.some(food => usable(food) && inRole(food, slot.roles))
    const why = ruledOut ? ': le regole di varietà impostano a 0 pasti tutti i gruppi disponibili' : removed ? `: ${removed === 1 ? 'l’unico adatto è escluso' : `i ${removed} adatti sono tutti esclusi`} per questo paziente` : ': nel catalogo non ce ne sono con questo uso'
    if (!slot.optional) throw new Error(`Nessun alimento disponibile per “${slot.label}” (${meals[slot.meal].name.toLocaleLowerCase('it')})${why}. Le esclusioni non sono state ignorate: aggiungi un alimento adatto al catalogo, rivedi la scelta o compila il piano a mano.`)
    notes.push(`${meals[slot.meal].name}: senza ${slot.label}${why}.`)
  })
  const available = new Set(pools.flat().flatMap(candidate => candidate.group ? [candidate.group] : []))
  const capacity = mainGroups.reduce((sum, group) => sum + (available.has(group) ? rules.groups[group].max : 0), 0)
  if (capacity < mainMeals) throw new Error(`Con queste regole si possono coprire al massimo ${capacity} dei 14 pasti principali della settimana (pranzi e cene). Alza il limite di un gruppo disponibile (${mainGroups.filter(group => available.has(group)).map(group => groupLabels[group]).join(', ')}) oppure rivedi le esclusioni.`)
  for (const food of foods) {
    if (!preferred.has(food.id)) continue
    if (excluded.has(food.id)) notes.push(`${food.name} è sia preferito sia escluso: vale l’esclusione.`)
    else if (!food.kind) notes.push(`${food.name} è tra i preferiti ma non ha un uso nel generatore: sceglilo nella scheda dell’alimento.`)
    else if (foodKinds[food.kind].group && !rules.groups[foodKinds[food.kind].group!].max) notes.push(`${food.name} è tra i preferiti, ma la regola “${groupLabels[foodKinds[food.kind].group!]}” è impostata a 0 pasti.`)
  }

  const usableFoods = [...new Set(pools.flat())].map(candidate => candidate.food)
  const details = (['fiber', 'saturatedFat'] as const).filter(key => {
    const missing = usableFoods.filter(food => food.per100g[key] === undefined)
    // Worth a note only when few values are missing. Until then the dialog already explains that they are not used.
    if (missing.length && missing.length < usableFoods.length / 2) notes.push(`${key === 'fiber' ? 'Fibre' : 'Grassi saturi'}: il valore manca in ${missing.length === 1 ? missing[0].name : `${missing.length} alimenti utilizzabili su ${usableFoods.length} (per esempio ${missing[0].name})`}, quindi non è stato usato per scegliere alimenti e porzioni.`)
    return !missing.length
  })
  const target: FitTarget = { kcal: targetKcal, macros, mealShares: meals.map(meal => meal.share), details }
  const weeks: Week[] = []
  for (let option = 0; option < (mode === 'multiple' ? 2 : 1); option++) {
    // The second option starts from another order, with the same candidates.
    for (const candidate of known.values()) candidate.taste = taste(option, candidate.food)
    weeks.push(chooseWeek(pools, rules, available, target, weeks[0]))
  }

  weeks.forEach((week, option) => {
    const label = weeks.length > 1 ? `Opzione ${option + 1} · ` : ''
    for (const group of Object.keys(groupLabels) as FoodGroup[]) {
      const count = week.flat().filter(choice => choice?.group === group).length; const { min } = rules.groups[group]
      if (count < min) notes.push(`${label}${groupLabels[group]}: ${count} ${count === 1 ? 'pasto' : 'pasti'} invece di almeno ${min}, ${available.has(group) ? 'per restare vicino a kcal e macro richiesti' : 'perché tutti gli alimenti del gruppo sono esclusi o assenti dal catalogo'}.`)
    }
    const mains = week.flat().filter(choice => choice?.role === 'main')
    for (const choice of new Set(mains)) { const count = mains.filter(item => item === choice).length; if (count > rules.maxSameMain) notes.push(`${label}${choice!.food.name}: ${count} volte invece di al massimo ${rules.maxSameMain}, perché le alternative disponibili non bastano.`) }
  })

  const result = structuredClone(diet)
  result.status = 'draft'
  // The generated content must be reviewed and explicitly assigned again.
  result.patientVisible = false
  result.days = diet.days.map(day => {
    const variants = weeks.map((week, option): DayVariant => {
      const chosen = week[day.weekday]
      const fitted = fitPortions(dayItems(chosen), target, true)
      let next = 0
      const portions = chosen.map(choice => choice ? createPortion(choice.food, fitted.grams[next++]) : undefined)
      const earlier = (slot: number) => { const all = week.flatMap((row, weekday) => [lunchMain, dinnerMain].map(index => ({ weekday, index, group: row[index]?.group }))).filter(item => item.group === chosen[slot]?.group); return { position: all.findIndex(item => item.weekday === (day.weekday as Weekday) && item.index === slot) + 1, total: all.length } }
      return { id: id(), name: mode === 'fixed' ? 'Menu giornaliero' : `Opzione ${option + 1}`, meals: meals.map(({ name }, mealIndex): Meal => {
        const indexes = slots.flatMap((slot, index) => slot.meal === mealIndex ? [index] : [])
        const meal: Meal = { id: id(), name, portions: indexes.flatMap(index => portions[index] ?? []) }
        const main = indexes.find(index => slots[index].roles[0] === 'main')
        return { ...meal, reason: mealReason(meal, indexes.map(index => chosen[index]), fitted.totals.kcal, rules, main === undefined ? undefined : earlier(main)) }
      }) }
    })
    return { id: day.id, weekday: day.weekday, defaultVariantId: variants[0].id, variants }
  })
  validateDiet(result)
  return { diet: result, notes }
}

/** The weekly draft alone, for callers that do not show the notes. */
export function generateDietDraft(diet: Diet, foods: Food[], patient: Patient | undefined, targetKcal: number, mode: 'fixed' | 'multiple', macroTargets?: MacroTargets) {
  return generateWeek(diet, foods, patient, { targetKcal, mode, macroTargets }).diet
}
