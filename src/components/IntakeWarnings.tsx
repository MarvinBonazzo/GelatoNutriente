import type { IntakeWarning } from '../domain/intake-warnings'

/** Signals for the professional: they never block saving or assigning. */
export function IntakeWarnings({ warnings, title }: { warnings: IntakeWarning[]; title: string }) {
  if (!warnings.length) return null
  return <details className="intake-warnings"><summary>{title}: {warnings.map(warning => warning.title.charAt(0).toLocaleLowerCase('it') + warning.title.slice(1)).join(' · ')}</summary>
    <ul>{warnings.map(warning => <li key={warning.id}><strong>{warning.title}</strong><span>{warning.detail}</span>{warning.source && <a href={warning.source.url} target="_blank" rel="noreferrer">{warning.source.label}</a>}</li>)}</ul>
    <p className="field-hint">Sono segnalazioni per il professionista, non una valutazione clinica: non bloccano il piano e la decisione resta tua.</p>
  </details>
}
