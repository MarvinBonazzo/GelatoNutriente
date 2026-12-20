import { macroGramTargets, type MacroTargets } from './macros'
import type { Food, FoodServing } from './models'

export interface FitItem { food: Food; serving: FoodServing; meal: number }
export interface FitTarget {
  kcal: number; macros: MacroTargets; mealShares: number[]
  /** Details to optimise. Only when every possible food has the value: otherwise the foods without it would look better. */
  details: ('fiber' | 'saturatedFat')[]
}
export interface DayTotals { kcal: number; carbs: number; protein: number; fat: number }

/**
 * How much each squared relative error counts. Energy comes first, the three macros share the same weight,
 * the split between meals and the distance from the usual portion only settle ties. Operational choices of this app.
 */
const weights = { kcal: 8, macro: 1.5, meal: .2, usualPortion: .004, fiber: .4, saturatedFat: .4 }
/** EFSA, Dietary reference values summary report (2017): 25 g/day of fibre are adequate for adults. */
export const fiberGoalGrams = 25
/** WHO, Healthy diet fact sheet (26 January 2026): no more than 10% of energy from saturated fat. */
export const saturatedFatMaxPercent = 10

/** One goal of the day, as a share of its own target. "atLeast" and "atMost" cost nothing once satisfied. */
type Goal = { weight: number; target: number; type: 'exact' | 'atLeast' | 'atMost'; perGram: Float64Array }

function dayGoals(items: FitItem[], target: FitTarget): Goal[] {
  const grams = macroGramTargets(target.kcal, target.macros)
  const perGram = (value: (item: FitItem) => number) => Float64Array.from(items, item => value(item) / 100)
  const exact = (weight: number, goal: number, value: (item: FitItem) => number): Goal => ({ weight, target: Math.max(goal, 1), type: 'exact', perGram: perGram(value) })
  const goals = [
    exact(weights.kcal, target.kcal, item => item.food.per100g.kcal),
    ...(['carbs', 'protein', 'fat'] as const).map(key => exact(weights.macro, grams[key], item => item.food.per100g[key])),
    ...target.mealShares.map((share, meal) => exact(weights.meal, target.kcal * share, item => item.meal === meal ? item.food.per100g.kcal : 0)),
  ]
  if (target.details.includes('fiber')) goals.push({ weight: weights.fiber, target: fiberGoalGrams, type: 'atLeast', perGram: perGram(item => item.food.per100g.fiber ?? 0) })
  if (target.details.includes('saturatedFat')) goals.push({ weight: weights.saturatedFat, target: target.kcal * saturatedFatMaxPercent / 900, type: 'atMost', perGram: perGram(item => item.food.per100g.saturatedFat ?? 0) })
  return goals
}

const violated = (goal: Goal, total: number) => goal.type === 'exact' || (goal.type === 'atLeast' ? total < goal.target : total > goal.target)

/** Fits the grams of one day. With "rounded" the result uses the practical step of every food; otherwise it is a faster estimate. */
export function fitPortions(items: FitItem[], target: FitTarget, rounded: boolean) {
  const goals = dayGoals(items, target)
  const grams = Float64Array.from(items, item => item.serving.typical)
  const totals = goals.map(goal => goal.perGram.reduce((sum, value, index) => sum + value * grams[index], 0))
  const usual = (index: number, value: number) => weights.usualPortion * ((value - items[index].serving.typical) / items[index].serving.typical) ** 2
  const score = () => goals.reduce((sum, goal, index) => sum + (violated(goal, totals[index]) ? goal.weight * ((totals[index] - goal.target) / goal.target) ** 2 : 0), 0) + grams.reduce((sum, value, index) => sum + usual(index, value), 0)
  const move = (index: number, value: number) => {
    const change = value - grams[index]
    for (let goal = 0; goal < goals.length; goal++) totals[goal] += change * goals[goal].perGram[index]
    grams[index] = value
  }
  // Coordinate descent on a convex quadratic: each step is the exact best value of one portion inside its limits.
  for (let sweep = 0; sweep < (rounded ? 400 : 60); sweep++) {
    let largest = 0
    for (let index = 0; index < items.length; index++) {
      const { typical, min, max } = items[index].serving
      let slope = 2 * weights.usualPortion * (grams[index] - typical) / typical ** 2
      let curvature = 2 * weights.usualPortion / typical ** 2
      for (let goal = 0; goal < goals.length; goal++) {
        const current = goals[goal]
        if (!current.perGram[index] || !violated(current, totals[goal])) continue
        const relative = current.perGram[index] / current.target
        slope += 2 * current.weight * (totals[goal] - current.target) / current.target * relative
        curvature += 2 * current.weight * relative ** 2
      }
      const next = Math.min(max, Math.max(min, grams[index] - slope / curvature))
      largest = Math.max(largest, Math.abs(next - grams[index]) / typical)
      move(index, next)
    }
    if (largest < 1e-3) break
  }
  if (rounded) {
    items.forEach(({ serving: { min, max, step } }, index) => move(index, Math.min(max, Math.max(min, Math.round(grams[index] / step) * step))))
    const bestStep = (cost: () => number) => {
      let best: { index: number; value: number; cost: number } | undefined
      let current = cost() - 1e-12
      for (let index = 0; index < items.length; index++) {
        const original = grams[index]; const { min, max, step } = items[index].serving
        for (const value of [original - step, original + step]) {
          if (value < min || value > max) continue
          move(index, value)
          if (cost() < current) { current = cost(); best = { index, value, cost: current } }
          move(index, original)
        }
      }
      if (best) move(best.index, best.value)
      return !!best
    }
    for (let pass = 0; pass < 60 && bestStep(score); pass++);
    // Close the last few kilocalories with the same measurable steps, choosing the one that disturbs the macros least.
    const energyError = () => Math.abs(totals[0] - target.kcal)
    for (let pass = 0; pass < 30 && energyError() > 5; pass++) { const before = energyError(); if (!bestStep(() => energyError() < before ? score() + energyError() / target.kcal : energyError() + 1e6)) break }
  }
  const [kcal, carbs, protein, fat] = totals
  return { grams: Array.from(grams), score: score(), totals: { kcal, carbs, protein, fat } as DayTotals }
}
