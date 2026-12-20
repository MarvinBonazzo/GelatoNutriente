import { weekdays } from '../domain/diet'
import { targetTolerance, type TargetDeviation } from '../domain/plan-check'
import { format } from './NutrientSummary'

const macroNames = { carbs: 'carboidrati', protein: 'proteine', fat: 'grassi' }

/** Shown after generation when some menus could not reach the requested targets or some rules could not be met. */
export function TargetReport({ deviations, notes, menuCount, onClose }: { deviations: TargetDeviation[]; notes: string[]; menuCount: number; onClose: () => void }) {
  const multiple = menuCount > weekdays.length
  return <div className="form-stack target-report">
    {!!notes.length && <><p><strong>Regole e scelte da sapere.</strong> La bozza è stata creata rispettando sempre le esclusioni.</p><ul>{notes.map(note => <li key={note}>{note}</li>)}</ul></>}
    {deviations.length ? <><p><strong>{multiple ? 'Menu' : 'Giorni'} lontani dall’obiettivo: {deviations.length} su {menuCount}.</strong> La bozza è stata creata comunque, così puoi correggerla.</p>
    <ul>{deviations.map(item => <li key={item.variantId}>
      <strong>{weekdays[item.weekday]}{multiple && ` · ${item.variantName}`}</strong>
      {item.energy && <span>Energia: {format(item.energy.actual)} kcal invece di {format(item.energy.target)} ({item.energy.percent > 0 ? '+' : '−'}{format(Math.abs(item.energy.percent))}%)</span>}
      {item.macros.map(macro => <span key={macro.nutrient}>Quota di {macroNames[macro.nutrient]}: {format(macro.actualPercent, 1)}% invece di {format(macro.targetPercent, 1)}% ({format(macro.actualGrams)} g invece di {format(macro.targetGrams)} g)</span>)}
    </li>)}</ul>
    <p>Di solito succede perché le porzioni hanno già raggiunto il minimo o il massimo previsto, oppure perché le esclusioni lasciano poche scelte. Le esclusioni selezionate sono state rispettate. Puoi cambiare alimenti e grammi a mano, oppure rivedere kcal e percentuali.</p>
    </> : <p>Tutti i giorni sono vicini a kcal e macronutrienti richiesti.</p>}
    <p className="field-hint">Vengono segnalati gli scarti oltre ±{targetTolerance.kcalPercent}% delle kcal o ±{targetTolerance.macroPoints} punti percentuali di un macronutriente. È una tolleranza operativa dell’app, non un limite clinico: la valutazione spetta al professionista.</p>
    <button type="button" className="button" onClick={onClose}>Vai alla bozza</button>
  </div>
}
