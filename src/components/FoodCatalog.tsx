import { lazy, memo, Suspense, useMemo, useState, type KeyboardEvent } from 'react'
import { Pencil, Plus, Search, Wheat } from 'lucide-react'
import { defaultFoods } from '../data/catalog'
import { foodCategories, searchFoods } from '../domain/food-choices'
import { describeAllergens, foodKinds } from '../domain/food-kinds'
import type { Food, FoodCategory } from '../domain/models'
import { useAppStore } from '../store/app-store'
import { LoadBoundary } from './LoadBoundary'
import { Modal } from './Modal'
import { format } from '../domain/format'

const FoodForm = lazy(() => import('./FoodForm').then(module => ({ default: module.FoodForm })))
/** The starter catalog repeats one general warning on every food: the page says it once, above the list. */
const starterSources = new Set(defaultFoods.map(food => food.source))
const isStarterSource = (food: Food) => food.status !== 'verified' && starterSources.has(food.source)
const formatDate = (date: string) => date.split('-').reverse().join('/')

/** Origin and limits of the figures, so that an indicative value is never mistaken for a checked one. */
function FoodOrigin({ food }: { food: Food }) {
  const details = [food.per100g.fiber !== undefined && `fibre ${format(food.per100g.fiber, 1)} g`, food.per100g.sugars !== undefined && `zuccheri ${format(food.per100g.sugars, 1)} g`, food.per100g.saturatedFat !== undefined && `saturi ${format(food.per100g.saturatedFat, 1)} g`, food.per100g.sodiumMg !== undefined && `sodio ${format(food.per100g.sodiumMg)} mg`].filter(Boolean)
  return <>
    {!!details.length && <small>{details.join(' · ')}</small>}
    <small>{food.kind ? foodKinds[food.kind].label : 'Uso nel generatore da scegliere'} · {describeAllergens(food)}</small>
    <small><span className={`data-status ${food.status === 'verified' ? 'verified' : ''}`}>{food.status === 'verified' ? 'Verificato' : 'Indicativo'}</span>{food.sourceDate ? ` ${formatDate(food.sourceDate)}` : ' data non indicata'}{!isStarterSource(food) && ` · ${food.source || 'fonte non indicata'}`}</small>
  </>
}

/** About 250 rows: they are drawn again only when the catalog, the filter or the chosen meal change. */
export const FoodCatalog = memo(function FoodCatalog({ onAdd, mealName, full = false }: { onAdd?: (food: Food) => void; mealName?: string; full?: boolean }) {
  const foods = useAppStore(s => s.foods)
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState<FoodCategory | ''>('')
  const [creating, setCreating] = useState(false)
  const [editing, setEditing] = useState<Food>()
  const [added, setAdded] = useState('')
  const results = useMemo(() => searchFoods(foods, search, category), [foods, search, category])
  const first = onAdd && mealName && search.trim() ? results[0] : undefined
  function addFirst(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key !== 'Enter' || event.repeat || event.nativeEvent.isComposing || !first) return
    event.preventDefault(); onAdd!(first); setAdded(`Aggiunto a ${mealName}: ${first.name}`)
    event.currentTarget.select() // The next food can be typed straight away.
  }
  return <section className={`catalog panel ${full ? 'catalog-full' : ''}`} id="food-catalog" aria-label="Catalogo alimenti">
    <div className="catalog-title"><div><h2>Alimenti</h2><p>{full ? `${foods.length} alimenti nel tuo catalogo` : mealName ? `Aggiungi a: ${mealName}` : 'Seleziona un pasto per aggiungere'}</p></div><button className="icon-button" aria-label="Crea nuovo alimento" onClick={() => setCreating(true)}><Plus size={20} /></button></div>
    <label className="search-box"><Search size={18} /><input aria-label="Cerca un alimento" placeholder="Cerca un alimento…" value={search} onChange={e => { setSearch(e.target.value); setAdded('') }} onKeyDown={addFirst} /></label>
    {onAdd && <p className="search-status" role="status">{added || (first && `Invio aggiunge: ${first.name}`)}</p>}
    <select aria-label="Filtra per categoria" value={category} onChange={e => setCategory(e.target.value as FoodCategory | '')}><option value="">Tutte le categorie</option>{foodCategories.map(category => <option key={category}>{category}</option>)}</select>
    {full && <p className="catalog-note">I valori «indicativi» sono medie per 100 g: prima dell’uso clinico verificali nel database CREA, sull’etichetta o nella fonte primaria.</p>}
    <div className="catalog-label"><span>{results.length} {results.length === 1 ? 'ALIMENTO' : 'ALIMENTI'}</span><span>PER 100 G</span></div>
    <div className="food-results">{results.map(food => <div key={food.id} className="food-item">
      {full && <span className="food-icon"><Wheat size={19} /></span>}
      <div className="food-description"><strong>{food.name}{food.isCustom && <span className="custom-dot" title="Alimento personale" />}</strong><span>{food.preparation}</span>{full && <small>P {format(food.per100g.protein, 1)} g · C {format(food.per100g.carbs, 1)} g · G {format(food.per100g.fat, 1)} g</small>}{full && <FoodOrigin food={food} />}</div>
      <span className="food-energy">{format(food.per100g.kcal)}<small>kcal</small></span>
      {full && <button className="icon-button muted" onClick={() => setEditing(food)} aria-label={`Modifica ${food.name}`}><Pencil size={16} /></button>}
      {onAdd && <button className="food-add" disabled={!mealName} onClick={() => onAdd(food)} aria-label={`Aggiungi ${food.name} a ${mealName ?? 'un pasto'}`}><Plus size={17} /></button>}
    </div>)}{!results.length && <p className="empty-panel">Nessun alimento trovato. Puoi aggiungerlo con il pulsante +.</p>}</div>
    {!full && <p className="catalog-note">Il catalogo iniziale contiene valori indicativi. Per un piano reale, verifica i dati con etichette o tabelle validate.</p>}
    {creating && <Modal title="Nuovo alimento" onClose={() => setCreating(false)}><LoadBoundary inline><Suspense fallback={<p role="status">Caricamento…</p>}><FoodForm onSaved={() => setCreating(false)} onCancel={() => setCreating(false)} /></Suspense></LoadBoundary></Modal>}
    {editing && <Modal title="Modifica alimento" onClose={() => setEditing(undefined)}><LoadBoundary inline><Suspense fallback={<p role="status">Caricamento…</p>}><FoodForm food={editing} onSaved={() => setEditing(undefined)} onCancel={() => setEditing(undefined)} /></Suspense></LoadBoundary></Modal>}
  </section>
})
