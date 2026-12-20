import { describe, expect, it } from 'vitest'
import { energyMethods, estimateEnergyNeeds } from './clinical'
import { now } from './diet'
import { explainBmi, explainDeviation, explainMacroGrams, explainMaintenance, explainTarget } from './explain'
import type { Patient } from './models'

const person = (energyProfile: Patient['energyProfile'], sexForFormula: Patient['sexForFormula'] = 'female'): Patient => ({ id: 'p', createdAt: now(), updatedAt: now(), name: 'Prova', goals: '', notes: '', birthDate: '1986-01-15', heightCm: 165, sexForFormula, initialAssessment: { date: '2026-09-01', weightKg: 70, heightCm: 165 }, energyProfile })
const at = '2026-12-20'
const estimate = (profile: Patient['energyProfile'], sex?: Patient['sexForFormula']) => estimateEnergyNeeds(person(profile, sex), [], at)

describe('come è calcolato', () => {
  it('mostra formula, valori inseriti, risultato e fonte del mantenimento', () => {
    const { steps, sources } = explainMaintenance(estimate({ calculationMethod: 'mifflin', activityLevel: 'moderate' }))
    // 10×70 + 6,25×165 − 5×40 − 161 = 1370,25; ×1,6 = 2192,4
    expect(steps).toEqual([
      { label: 'Dispendio a riposo', formula: '10 × peso + 6,25 × altezza − 5 × età − 161', values: '10 × 70 kg + 6,25 × 165 cm − 5 × 40 anni − 161', result: '1370 kcal' },
      { label: 'Mantenimento (TDEE)', formula: 'dispendio a riposo × livello di attività (PAL)', values: '1370 × 1,6', result: '2192 kcal' },
    ])
    expect(sources.map(source => source.url)).toEqual([expect.stringContaining('2305711'), expect.stringContaining('efsa')])
    expect(sources.every(source => source.checked)).toBe(true)
  })
  it.each(energyMethods.map(method => method.id))('spiega il metodo %s senza lasciare parole al posto dei valori', method => {
    for (const sex of ['female', 'male'] as const) {
      const explanation = explainMaintenance(estimate({ calculationMethod: method, activityLevel: 'low', bodyFatPercent: 30, measuredRestingKcal: 1400, kcalPerKg: 30 }, sex))
      expect(explanation.steps.map(step => step.values).join(' ')).not.toMatch(/peso|altezza|età|massa magra/)
      expect(explanation.sources.length).toBeGreaterThan(0)
    }
  })
  it('dichiara i metodi con coefficienti non ricontrollati sulla pubblicazione originale', () => {
    const cautions = (method: 'harris-original' | 'harris-revised' | 'schofield' | 'mifflin') => explainMaintenance(estimate({ calculationMethod: method, activityLevel: 'low' })).cautions.join(' ')
    for (const method of ['harris-original', 'harris-revised', 'schofield'] as const) expect(cautions(method)).toContain('non è stato possibile')
    expect(cautions('mifflin')).not.toContain('non è stato possibile')
  })
  it('segue ogni passaggio fino all’obiettivo, e distingue il valore scritto a mano', () => {
    const profile = { calculationMethod: 'mifflin', activityLevel: 'moderate', goal: 'lose', goalStrategy: 'percentage', goalPercent: 15, adjustmentKcal: 50 } as const
    const calculated = explainTarget(estimate(profile))
    expect(calculated.steps.map(step => step.result)).toEqual(['1370 kcal', '2192 kcal', '1864 kcal', '1914 kcal'])
    const manual = explainTarget(estimate({ ...profile, targetKcal: 1700 }))
    expect(manual.steps.at(-1)).toMatchObject({ label: 'Valore scritto dal professionista', result: '1700 kcal' })
    expect(manual.cautions.join(' ')).toContain('1914')
    expect(explainTarget({ targetKcal: 1700 }).steps).toHaveLength(1)
  })
  it('avverte che la regola delle 7.700 kcal non prevede il peso reale', () => {
    expect(explainTarget(estimate({ activityLevel: 'low', goal: 'lose', goalStrategy: 'weekly-rate' })).cautions.join(' ')).toContain('7.700')
  })
  it('spiega grammi dei macro, BMI e scarto con gli stessi numeri mostrati nell’app', () => {
    expect(explainMacroGrams(2000, { carbsPercent: 50, proteinPercent: 20, fatPercent: 30 }).steps).toEqual([
      { label: 'Carboidrati', formula: 'kcal × percentuale ÷ 4', values: '2000 × 50% ÷ 4', result: '250 g' },
      { label: 'Proteine', formula: 'kcal × percentuale ÷ 4', values: '2000 × 20% ÷ 4', result: '100 g' },
      { label: 'Grassi', formula: 'kcal × percentuale ÷ 9', values: '2000 × 30% ÷ 9', result: '66,7 g' },
    ])
    expect(explainBmi(70, 165).steps).toEqual([{ label: 'BMI', formula: 'peso ÷ altezza in metri al quadrato', values: '70 kg ÷ (1,65 × 1,65) m²', result: '25,71 kg/m²' }])
    expect(explainDeviation(1850, 2000).steps.map(step => step.result)).toEqual(['−150 kcal', '93%'])
  })
})
