/** Loads a part of the app on first use. The browser's own message would be in English and of little help. */
export async function loadPart<T>(part: () => Promise<T>): Promise<T> {
  try { return await part() }
  catch { throw new Error('Questa parte dell’app non si è caricata: forse manca la connessione o l’app è stata aggiornata. Salva il lavoro aperto e ricarica la pagina quando la connessione è attiva.') }
}
