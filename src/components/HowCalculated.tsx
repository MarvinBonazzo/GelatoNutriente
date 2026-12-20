import { useState } from 'react'
import { createPortal } from 'react-dom'
import { CircleHelp } from 'lucide-react'
import type { Explanation } from '../domain/explain'
import { Modal } from './Modal'

const dateLabel = (date: string) => new Date(`${date}T12:00:00`).toLocaleDateString('it-IT')

/** Opens one number: formula, values entered, result and source. The explanation is built only when asked. */
export function HowCalculated({ subject, explain }: { subject: string; explain: () => Explanation }) {
  const [explanation, setExplanation] = useState<Explanation | null>(null)
  return <>
    <button type="button" className="how-calculated" aria-label={`Come è calcolato: ${subject}`} onClick={() => setExplanation(explain())}><CircleHelp size={13} />Come è calcolato</button>
    {/* Rendered outside the page, so that it never sits inside another form. */}
    {explanation && createPortal(<Modal title={`Come è calcolato: ${subject}`} onClose={() => setExplanation(null)}><div className="form-stack explanation">
      <ol>{explanation.steps.map(step => <li key={step.label}><strong>{step.label}</strong><dl><dt>Formula</dt><dd>{step.formula}</dd><dt>Con i valori inseriti</dt><dd>{step.values}</dd><dt>Risultato</dt><dd className="result">{step.result}</dd></dl></li>)}</ol>
      {explanation.cautions.map(caution => <p key={caution}>{caution}</p>)}
      {!!explanation.sources.length && <div className="explanation-sources"><strong>Fonti</strong><ul>{explanation.sources.map(source => <li key={source.label}>{source.url ? <a href={source.url} target="_blank" rel="noreferrer">{source.label}</a> : source.label}{source.checked ? ` · controllata il ${dateLabel(source.checked)}` : ' · non ricontrollata'}</li>)}</ul></div>}
      <button type="button" className="button" onClick={() => setExplanation(null)}>Ho capito</button>
    </div></Modal>, document.body)}
  </>
}
