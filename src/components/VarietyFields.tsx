import { servingSource } from '../domain/food-kinds'
import type { FoodGroup, VarietyRules } from '../domain/models'
import { defaultVarietyRules, groupLabels } from '../domain/variety'

const groups = Object.keys(groupLabels) as FoodGroup[]
const ranges = (rules: VarietyRules) => JSON.stringify([rules.maxSameMain, groups.map(group => [rules.groups[group].min, rules.groups[group].max])])
export const sameVarietyRules = (a: VarietyRules, b: VarietyRules) => ranges(a) === ranges(b)

/** Weekly frequencies used by the generator, editable by the professional. */
export function VarietyFields({ rules, onChange, save, onSaveChange }: { rules: VarietyRules; onChange: (rules: VarietyRules) => void; save: boolean; onSaveChange: (save: boolean) => void }) {
  const change = (group: FoodGroup, limit: 'min' | 'max', value: string) => onChange({ ...rules, groups: { ...rules.groups, [group]: { ...rules.groups[group], [limit]: Number(value) } } })
  const isDefault = sameVarietyRules(rules, defaultVarietyRules)
  return <details className="generator-review variety-rules"><summary>Varietà della settimana: {isDefault ? 'regole predefinite' : 'regole modificate da te'}</summary><div className="form-stack">
    <p>Quante volte ogni gruppo può comparire come secondo nei 14 pranzi e cene. Il massimo non viene mai superato; se un minimo non è raggiungibile te lo segnalo.</p>
    <table><thead><tr><th scope="col">Gruppo</th><th scope="col">Minimo</th><th scope="col">Massimo</th></tr></thead><tbody>{groups.map(group => <tr key={group}><th scope="row">{groupLabels[group]}</th>{(['min', 'max'] as const).map(limit => <td key={limit}><input type="number" required min="0" max="14" step="1" aria-label={`${groupLabels[group]}: ${limit === 'min' ? 'minimo' : 'massimo'} di pasti a settimana`} value={rules.groups[group][limit]} onChange={event => change(group, limit, event.target.value)} /></td>)}</tr>)}</tbody></table>
    <label>Stesso secondo, al massimo volte a settimana<input type="number" required min="1" max="14" step="1" value={rules.maxSameMain} onChange={event => onChange({ ...rules, maxSameMain: Number(event.target.value) })} /></label>
    <p>I valori di partenza vengono dalla <a href={servingSource.url} target="_blank" rel="noreferrer">tabella IEO Smartfood</a> (fonti: LARN V revisione 2024 e linee guida CREA 2018), letta il 20/12/2026. Il limite sullo stesso secondo è una scelta dell’app.</p>
    <label className="inline-check"><input type="checkbox" checked={save} onChange={event => onSaveChange(event.target.checked)} />Ricorda queste regole per il paziente</label>
    {!isDefault && <button type="button" className="text-link" onClick={() => onChange(structuredClone(defaultVarietyRules))}>Torna alle regole predefinite</button>}
  </div></details>
}
