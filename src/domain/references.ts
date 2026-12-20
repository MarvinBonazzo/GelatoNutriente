import type { LocalDate } from './models'

/** "checked" is the day the figures were read on the source; without it the source was not readable. */
export interface Reference { label: string; url?: string; checked?: LocalDate }

const checked = '2026-12-20'
export const references = {
  efsa: { label: 'EFSA, Dietary Reference Values, rapporto di sintesi (4 dicembre 2017)', url: 'https://www.efsa.europa.eu/sites/default/files/2017_09_DRVs_summary_report.pdf', checked },
  energyFactors: { label: 'Regolamento (UE) 1169/2011, allegato XIV', url: 'https://www.legislation.gov.uk/eur/2011/1169/annex/XIV', checked },
  lowEnergyDiets: { label: 'Regolamento delegato (UE) 2017/1798, articolo 5', url: 'https://www.legislation.gov.uk/eur/2017/1798/data.html', checked },
} satisfies Record<string, Reference>
