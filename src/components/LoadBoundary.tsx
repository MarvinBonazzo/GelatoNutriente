import { Component, type ReactNode } from 'react'
import { Link } from 'react-router-dom'

/** Keeps the app usable when a part cannot be downloaded: the open plan lives in the store and is not lost. */
export class LoadBoundary extends Component<{ children: ReactNode; inline?: boolean }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() {
    if (!this.state.failed) return this.props.children
    if (this.props.inline) return <p className="error" role="alert">Questo strumento non si è caricato. Salva il piano e ricarica la pagina quando la connessione è attiva: senza rete l’app non si riapre.</p>
    return <div className="large-empty panel" role="alert"><h1>Questa sezione non si è aperta</h1><p>Può succedere senza connessione o subito dopo un aggiornamento dell’app. Le modifiche al piano aperto sono ancora qui: torna ai piani e salvale, poi ricarica quando la connessione è attiva.</p><div className="save-actions"><Link className="button" to="/piani">Torna ai piani</Link><button className="button secondary" onClick={() => window.location.reload()}>Ricarica la pagina</button></div></div>
  }
}
