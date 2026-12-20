import { useMemo, useState } from 'react'
import { Search } from 'lucide-react'
import { nutrientsForPortion } from '../domain/diet'
import { searchFoods } from '../domain/food-choices'
import { describeAllergens, foodKinds } from '../domain/food-kinds'
import { format, formatSigned } from '../domain/format'
import type { Food, Portion } from '../domain/models'
import { foodSubstitutes, substitutionBases, type SubstitutionBasis } from '../domain/substitutions'
import { useAppStore } from '../store/app-store'
import { Modal } from './Modal'

const shownResults = 12
/** Rounded before choosing the sign, so that a tiny difference is not shown as “−0”. */
const change = (value: number, decimals = 0) => formatSigned(Number(value.toFixed(decimals)), decimals)

export function SubstituteDialog({ portion, onReplace, onClose }: { portion: Portion; onReplace: (food: Food, grams: number) => void; onClose: () => void }) {
  const foods = useAppStore(s => s.foods)
  const patient = useAppStore(s => s.patients.find(item => item.id === s.draft.patientId))
  const excludedFoodIds = patient?.intake?.excludedFoodIds
  const [basis, setBasis] = useState<SubstitutionBasis>('kcal')
  const [scope, setScope] = useState<'kind' | 'role'>(() => foodSubstitutes(portion, foods, { excludedFoodIds }).items.length ? 'kind' : 'role')
  const [query, setQuery] = useState('')
  const { items, excluded, matchedBy } = useMemo(() => foodSubstitutes(portion, foods, { basis, scope, excludedFoodIds }), [portion, foods, basis, scope, excludedFoodIds])
  const found = new Set(searchFoods(items.map(item => item.food), query).map(food => food.id))
  const results = items.filter(item => found.has(item.food.id))
  const current = nutrientsForPortion(portion)
  const kind = foods.find(food => food.id === portion.foodId)?.kind
  const preferred = new Set(patient?.intake?.preferredFoodIds)
  const declared = [patient?.intake?.allergies && `Allergie o intolleranze dichiarate: ${patient.intake.allergies}`, patient?.intake?.exclusions && `Esclusioni descritte: ${patient.intake.exclusions}`].filter(Boolean)
  return <Modal title={`Sostituisci ${portion.foodSnapshot.name}`} onClose={onClose}><div className="form-stack substitute-dialog">
    <p>Ora: <strong>{format(portion.grams, 1)} g</strong> ({portion.foodSnapshot.preparation}) · {format(current.kcal)} kcal · proteine {format(current.protein, 1)} g · carboidrati {format(current.carbs, 1)} g · grassi {format(current.fat, 1)} g</p>
    <div className="form-grid">
      <label>Calcola i grammi per avere<select value={basis} onChange={event => setBasis(event.target.value as SubstitutionBasis)}>{substitutionBases.map(item => <option key={item.id} value={item.id} disabled={!(current[item.id] > 0)}>{item.label}</option>)}</select></label>
      <label>Cerca fra le proposte<span className="search-box"><Search size={17} /><input aria-label="Cerca fra le proposte" placeholder="Scrivi per cercare…" value={query} onChange={event => setQuery(event.target.value)} /></span></label>
    </div>
    {matchedBy === 'category' ? <p className="field-hint">Questo alimento non ha un tipo nel catalogo: le proposte vengono dalla stessa categoria, {portion.foodSnapshot.category}. Puoi scegliere il tipo in “Alimenti”.</p>
      : kind && foodKinds[kind].role && <label className="inline-check"><input type="checkbox" checked={scope === 'role'} onChange={event => setScope(event.target.checked ? 'role' : 'kind')} />Mostra anche altri tipi con lo stesso posto nel pasto</label>}
    {!patient && <p className="shopping-warning">Nel piano non c’è un paziente: nessuna esclusione viene applicata.</p>}
    {!!declared.length && <p className="shopping-warning">{declared.join(' · ')}. Il testo non viene interpretato dall’app: controlla tu prima di scegliere.</p>}
    {!!excluded && <p className="field-hint">{excluded === 1 ? 'Un alimento escluso' : `${excluded} alimenti esclusi`} per questo paziente non {excluded === 1 ? 'viene mostrato' : 'vengono mostrati'}.</p>}
    {!!results.length && <ul className="substitute-list" aria-label="Alimenti proposti">{results.slice(0, shownResults).map(({ food, grams, difference, serving, unusual }) => <li key={food.id}>
      <div><strong>{food.name}{preferred.has(food.id) && <span className="data-status verified">Preferito</span>}</strong><span>{food.preparation}{matchedBy === 'role' && food.kind ? ` · ${foodKinds[food.kind].label}` : ''}</span>
        <small>{change(difference.kcal)} kcal · proteine {change(difference.protein, 1)} g · carboidrati {change(difference.carbs, 1)} g · grassi {change(difference.fat, 1)} g</small>
        <small>{describeAllergens(food)}</small>
        {unusual && serving && <small className="unusual">Quantità insolita: di solito {format(serving.min)}–{format(serving.max)} g</small>}</div>
      <button type="button" className="button secondary" aria-label={`Usa ${format(grams)} g di ${food.name}`} onClick={() => onReplace(food, grams)}>Usa {format(grams)} g</button>
    </li>)}</ul>}
    {results.length > shownResults && <p className="field-hint">Altri {results.length - shownResults}: scrivi una parola per trovarli.</p>}
    {!results.length && <p className="empty-panel" role="status">{!(portion.grams > 0) ? 'Inserisci prima i grammi della porzione.' : query.trim() ? 'Nessuna proposta con questo nome.' : 'Nessun alimento confrontabile nel catalogo.'}</p>}
    <p className="field-hint">Le differenze sono rispetto alla porzione attuale. È un confronto matematico su valori indicativi, riferito al peso nello stato indicato (crudo, cotto…): l’adeguatezza per il paziente la decidi tu.{!!portion.alternatives?.length && ' Le alternative già scritte per questo ingrediente restano: ricontrollale.'}</p>
  </div></Modal>
}
