import type { AllergenId, Food, FoodGroup, FoodKind, FoodServing } from './models'

/**
 * Standard portions: IEO Smartfood table "Porzioni e frequenze", based on SINU, LARN V revision (2024),
 * and CREA, Linee guida per una sana alimentazione (2018). Read on 2026-12-20.
 * Minimum, maximum and step are NOT from the table: they are operational limits of this app,
 * kept between half and twice the standard portion.
 */
export const servingSource = { url: 'https://www.smartfood.ieo.it/media/p02bkul0/smartfood-tab-porzioni-e-frequenze-completa.pdf', label: 'IEO Smartfood su LARN 2024 (SINU) e linee guida CREA 2018', checkedOn: '2026-12-20' }

/** Place a food can take in a generated meal. */
export type FoodRole = 'breakfast' | 'bread' | 'grain' | 'tuber' | 'milk' | 'main' | 'vegetable' | 'fruit' | 'nuts' | 'oil'
export interface FoodKindDefinition { label: string; role?: FoodRole; group?: FoodGroup; serving?: FoodServing; /** Weekly limit for the single kind, when the source gives one. */ weeklyMax?: number; /** Highest number of standard portions per day in the source, shared between the meals. */ dailyPortions?: number }

const serving = (typical: number, min: number, max: number, step: number): FoodServing => ({ typical, min, max, step })

export const foodKinds: Record<FoodKind, FoodKindDefinition> = {
  'breakfast-cereal': { label: 'Cereali da colazione e fette biscottate', role: 'breakfast', serving: serving(30, 15, 60, 5) },
  bread: { label: 'Pane e simili', role: 'bread', serving: serving(50, 25, 100, 5) },
  grain: { label: 'Pasta, riso e cereali (peso a crudo)', role: 'grain', serving: serving(80, 40, 160, 5) },
  tuber: { label: 'Patate e altri tuberi', role: 'tuber', group: 'tubers', serving: serving(200, 100, 400, 10) },
  milk: { label: 'Latte e bevanda di soia', role: 'milk', serving: serving(125, 100, 250, 25), dailyPortions: 3 },
  yogurt: { label: 'Yogurt e latti fermentati', role: 'milk', serving: serving(125, 100, 250, 5), dailyPortions: 3 },
  fish: { label: 'Pesce, molluschi e crostacei freschi o surgelati', role: 'main', group: 'fish', serving: serving(150, 75, 250, 5) },
  'preserved-fish': { label: 'Pesce conservato', role: 'main', group: 'fish', serving: serving(50, 50, 100, 5), weeklyMax: 1 },
  'cooked-legumes': { label: 'Legumi cotti, freschi o in scatola', role: 'main', group: 'legumes', serving: serving(150, 75, 300, 5) },
  'dry-legumes': { label: 'Legumi secchi (peso a crudo)', role: 'main', group: 'legumes', serving: serving(50, 25, 100, 5) },
  'soy-protein': { label: 'Tofu e tempeh', role: 'main', group: 'legumes', serving: serving(100, 50, 200, 5) },
  'plant-alternative': { label: 'Alternative vegetali alla carne', role: 'main', group: 'plant-alternative', serving: serving(100, 50, 200, 5) },
  // The table counts 50 g (one egg) and 2–4 eggs a week: one or two courses of two eggs stay within it.
  eggs: { label: 'Uova', role: 'main', group: 'eggs', serving: serving(100, 50, 100, 50) },
  'white-meat': { label: 'Carne bianca', role: 'main', group: 'white-meat', serving: serving(100, 50, 200, 5) },
  'red-meat': { label: 'Carne rossa', role: 'main', group: 'red-meat', serving: serving(100, 50, 200, 5) },
  'processed-meat': { label: 'Salumi e carni lavorate', role: 'main', group: 'processed-meat', serving: serving(50, 25, 100, 5) },
  'fresh-cheese': { label: 'Formaggi freschi (fino al 25% di grassi)', role: 'main', group: 'cheese', serving: serving(100, 50, 200, 5) },
  'aged-cheese': { label: 'Altri formaggi (oltre il 25% di grassi)', role: 'main', group: 'cheese', serving: serving(50, 25, 100, 5) },
  vegetable: { label: 'Verdure e ortaggi', role: 'vegetable', serving: serving(200, 100, 400, 10) },
  'leafy-salad': { label: 'Insalate a foglia', role: 'vegetable', serving: serving(80, 40, 160, 10) },
  fruit: { label: 'Frutta fresca', role: 'fruit', serving: serving(150, 80, 250, 10), dailyPortions: 3 },
  'dried-fruit': { label: 'Frutta essiccata (non usata dal generatore)', serving: serving(30, 15, 60, 5) },
  nuts: { label: 'Frutta secca a guscio e semi', role: 'nuts', serving: serving(30, 15, 30, 5), dailyPortions: 1 },
  oil: { label: 'Olio per condire', role: 'oil', serving: serving(10, 5, 20, 1) },
  none: { label: 'Non usare nel generatore' },
}

export const servingFor = (food: Pick<Food, 'kind' | 'serving'>): FoodServing | undefined => food.serving ?? (food.kind ? foodKinds[food.kind].serving : undefined)

/** Regulation (EU) 1169/2011, Annex II. Read on 2026-12-20; oats are listed among the cereals containing gluten. */
export const allergenSource = { url: 'https://www.legislation.gov.uk/eur/2011/1169/annex/II', label: 'Regolamento (UE) 1169/2011, allegato II', checkedOn: '2026-12-20' }
export const allergenLabels: Record<AllergenId, string> = {
  gluten: 'Cereali contenenti glutine', crustaceans: 'Crostacei', eggs: 'Uova', fish: 'Pesce', peanuts: 'Arachidi', soy: 'Soia', milk: 'Latte', nuts: 'Frutta a guscio',
  celery: 'Sedano', mustard: 'Senape', sesame: 'Sesamo', sulphites: 'Anidride solforosa e solfiti', lupin: 'Lupini', molluscs: 'Molluschi',
}

/** "Not recorded" and "none" are different answers. Labels of variable products must still be read. */
export const describeAllergens = (food: Pick<Food, 'allergens' | 'allergensToCheck'>) => (!food.allergens ? 'Allergeni non indicati' : food.allergens.length ? `Contiene: ${food.allergens.map(item => allergenLabels[item].toLocaleLowerCase('it')).join(', ')}` : 'Nessuno dei 14 allergeni tra gli ingredienti') + (food.allergensToCheck ? ' · leggere l’etichetta' : '')

export function validateFoodDetails(food: Pick<Food, 'serving' | 'status' | 'source' | 'sourceDate'>) {
  const portion = food.serving
  if (portion && (Object.values(portion).some(value => !Number.isFinite(value) || value <= 0) || portion.min > portion.typical || portion.typical > portion.max || portion.max > 10000)) throw new Error('Controlla le porzioni: minima, abituale e massima devono essere in ordine crescente.')
  if (food.status === 'verified' && (!food.source.trim() || !food.sourceDate)) throw new Error('Per segnare i valori come verificati indica la fonte e la data del controllo.')
}
