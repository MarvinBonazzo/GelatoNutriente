import { weekdays } from '../domain/diet'
import { format, formatSigned } from '../domain/format'
import type { DietDay, ID } from '../domain/models'
import { compareVariants } from '../domain/variant-comparison'
import { Modal } from './Modal'

const macros = [['protein', 'Proteine'], ['carbs', 'Carboidrati'], ['fat', 'Grassi']] as const

export function VariantsDialog({ day, openId, targetKcal, onOpen, onClose }: { day: DietDay; openId: ID; targetKcal?: number; onOpen: (id: ID) => void; onClose: () => void }) {
  const { columns, meals } = compareVariants(day.variants)
  const difference = (kcal: number) => formatSigned(Math.round(kcal - targetKcal!))
  return <Modal title={`Varianti di ${weekdays[day.weekday].toLocaleLowerCase('it')} a confronto`} onClose={onClose}><div className="variant-comparison">
    <div className="table-scroll" tabIndex={0} role="region" aria-label="Tabella delle varianti"><table className="data-table">
      <thead><tr><th scope="col">Totali del giorno</th>{columns.map(column => <th scope="col" key={column.id}>{column.name}{column.id === day.defaultVariantId && <small>Principale</small>}</th>)}</tr></thead>
      <tbody>
        <tr><th scope="row">Energia</th>{columns.map(({ id, nutrients }) => <td key={id}><strong>{format(nutrients.kcal)} kcal</strong>{!!targetKcal && <small>{difference(nutrients.kcal)} kcal dall’obiettivo</small>}</td>)}</tr>
        {macros.map(([key, label]) => <tr key={key}><th scope="row">{label}</th>{columns.map(({ id, nutrients, percentages }) => <td key={id}>{format(nutrients[key], 1)} g<small>{format(percentages[key])}% dell’energia</small></td>)}</tr>)}
        {meals.map((meal, index) => <tr key={index} className={meal.different ? 'different' : ''}><th scope="row">{meal.name}<small>{meal.different ? 'Diverso' : 'Uguale'}</small></th>{meal.cells.map((cell, column) => <td key={columns[column].id}>{!cell ? 'Pasto assente' : !cell.foods.length ? 'Nessun alimento' : <><ul>{cell.foods.map((food, position) => <li key={position}>{food.name} {format(food.grams, 1)} g</li>)}</ul><small>{format(cell.kcal)} kcal</small></>}</td>)}</tr>)}
      </tbody>
      <tfoot><tr><td />{columns.map(column => <td key={column.id}>{column.id === openId ? <small>Aperta nell’editor</small> : <button type="button" className="button secondary" aria-label={`Apri ${column.name}`} onClick={() => onOpen(column.id)}>Apri</button>}</td>)}</tr></tfoot>
    </table></div>
    <p className="field-hint">I totali contano gli alimenti principali, non le alternative per ingrediente.</p>
  </div></Modal>
}
