import Dexie from 'dexie'
import { expect, it } from 'vitest'
import { defaultFoods } from '../data/catalog'
import { createDiet, id, now } from '../domain/diet'
import { generateWeek } from '../domain/generator'
import type { Patient } from '../domain/models'
import { defaultVarietyRules } from '../domain/variety'
import { createIndexedDbRepositories, LocalDatabase } from './indexed-db'

const patient: Patient = { id: 'p', createdAt: now(), updatedAt: now(), name: 'Prova', goals: '', notes: '' }

it('conserva regole di varietà e spiegazioni dei pasti nel backup, e rifiuta regole impossibili', async () => {
  const db = new LocalDatabase(`regole-${id()}`); const repo = createIndexedDbRepositories(db); await repo.initialize()
  try {
    const varietyRules = { ...defaultVarietyRules, groups: { ...defaultVarietyRules.groups, fish: { min: 5, max: 6 } } }
    await repo.patients.save({ ...patient, varietyRules })
    const { diet } = generateWeek({ ...createDiet(), patientId: 'p' }, defaultFoods, patient, { targetKcal: 2000, mode: 'fixed' })
    await repo.saveDiet(diet)
    await repo.restoreBackup(JSON.parse(JSON.stringify(await repo.exportBackup())))
    expect((await repo.patients.get('p'))?.varietyRules).toEqual(varietyRules)
    expect((await repo.diets.get(diet.id))?.days[0].variants[0].meals[0].reason).toBe(diet.days[0].variants[0].meals[0].reason)
    await expect(repo.patients.save({ ...patient, varietyRules: { ...varietyRules, groups: { ...varietyRules.groups, eggs: { min: 4, max: 2 } } } })).rejects.toThrow()
  } finally { await db.delete() }
})
it('aggiunge ai cataloghi già in versione 3 gli alimenti proposti solo come seconda scelta', async () => {
  const name = `terza-${id()}`
  const old = new Dexie(name)
  old.version(1).stores({ patients: 'id, name, updatedAt', diets: 'id, patientId, status, updatedAt', foods: 'id, name, category', measurements: 'id, patientId, [patientId+date]', appointments: 'id, patientId, startsAt, status', shoppingLists: 'id, dietId, patientId', meta: 'key' })
  old.version(2).stores({ studio: 'id' }); old.version(3).stores({})
  const { fallback, ...chia } = defaultFoods.find(food => food.name === 'Semi di chia')!
  await old.table('foods').put({ ...chia, name: 'Chia del negozio' }); old.close()
  const upgraded = new LocalDatabase(name)
  try { expect(fallback).toBe(true); expect(await upgraded.foods.get(chia.id)).toEqual({ ...chia, name: 'Chia del negozio', fallback: true }) }
  finally { await upgraded.delete() }
})
