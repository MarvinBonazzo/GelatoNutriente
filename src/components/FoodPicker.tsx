import { useId, useState } from 'react'
import { Search, X } from 'lucide-react'
import { bulkExclusion, bulkExclusionOptions, changeChoice, searchFoods, type BulkExclusionId } from '../domain/food-choices'
import type { Food, ID } from '../domain/models'

const shownResults = 12

/** Search with checkboxes: unlike a multiple select, a stray click can change one food only. */
export function FoodPicker({ title, hint, foods, chosen, conflicting = [], conflictNote, bulk = false, onChange }: {
  title: string; hint: string; foods: Food[]; chosen: ID[]; conflicting?: ID[]; conflictNote?: string
  /** Adds the block exclusion by allergen or kind. */ bulk?: boolean
  onChange: (ids: ID[]) => void
}) {
  const [query, setQuery] = useState('')
  const [option, setOption] = useState<BulkExclusionId | ''>('')
  const titleId = useId()
  const results = query.trim() ? searchFoods(foods, query) : []
  const selected = chosen.map(id => ({ id, name: foods.find(food => food.id === id)?.name ?? 'Alimento non più nel catalogo' })).sort((a, b) => a.name.localeCompare(b.name, 'it'))
  const conflicts = selected.filter(item => conflicting.includes(item.id))
  const block = option ? bulkExclusion(foods, option) : undefined
  const missing = block?.contains.filter(id => !chosen.includes(id)) ?? []
  const toCheck = block?.toCheck.filter(id => !chosen.includes(id)) ?? []
  const nameOf = (id: ID) => foods.find(food => food.id === id)!.name
  return <section className="food-picker" aria-labelledby={titleId}>
    <h4 id={titleId}>{title} <span>{chosen.length}</span></h4>
    <p className="field-hint">{hint}</p>
    {!!selected.length && <ul className="food-chips">{selected.map(item => <li key={item.id}>{item.name}<button type="button" aria-label={`Togli ${item.name} da ${title.toLocaleLowerCase('it')}`} onClick={() => onChange(changeChoice(chosen, item.id, false))}><X size={13} /></button></li>)}</ul>}
    {!!conflicts.length && conflictNote && <p className="shopping-warning">{conflictNote} {conflicts.map(item => item.name).join(', ')}.</p>}
    <label className="search-box"><Search size={17} /><input aria-label={`Cerca un alimento per ${title.toLocaleLowerCase('it')}`} placeholder="Scrivi per cercare…" value={query} onChange={event => setQuery(event.target.value)} onKeyDown={event => { if (event.key === 'Enter') event.preventDefault() }} /></label>
    {!!query.trim() && <div className="picker-results">{results.slice(0, shownResults).map(food => <label className="inline-check" key={food.id}><input type="checkbox" checked={chosen.includes(food.id)} onChange={event => onChange(changeChoice(chosen, food.id, event.target.checked))} />{food.name}<small>{food.preparation}</small></label>)}
      {!results.length && <p className="field-hint">Nessun alimento trovato.</p>}{results.length > shownResults && <p className="field-hint">Altri {results.length - shownResults}: aggiungi una parola per restringere la ricerca.</p>}</div>}
    {bulk && <div className="bulk-exclusion"><label>Escludi in blocco<select value={option} onChange={event => setOption(event.target.value as BulkExclusionId | '')}><option value="">Scegli un gruppo o un allergene…</option>{bulkExclusionOptions.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}</select></label>
      {block && <><p className="field-hint">{block.contains.length} alimenti del catalogo rientrano in questa scelta, {block.contains.length - missing.length} già esclusi.</p>
        <button type="button" className="button secondary" disabled={!missing.length} onClick={() => onChange([...chosen, ...missing])}>{missing.length ? `Escludi ${missing.length === 1 ? 'questo alimento' : `questi ${missing.length} alimenti`}` : 'Già tutti esclusi'}</button>
        {!!toCheck.length && <div className="shopping-warning to-check"><p>{toCheck.length === 1 ? 'Per un alimento' : `Per ${toCheck.length} alimenti`} il catalogo non basta a dire se rientra: controlla l’etichetta.</p><p className="to-check-names">{toCheck.map(nameOf).join(', ')}.</p><button type="button" className="text-link" onClick={() => onChange([...chosen, ...toCheck])}>Per prudenza, escludi anche {toCheck.length === 1 ? 'questo' : 'questi'}</button></div>}</>}
      <p className="field-hint">La classificazione è indicativa e riguarda gli ingredienti, non le tracce. Gli alimenti che aggiungerai al catalogo dopo questa scelta non vengono esclusi da soli: ripetila.</p></div>}
  </section>
}
