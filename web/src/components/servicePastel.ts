// Blocs pastel of each service family (docs/design, section 3). A service not listed here
// takes the least used pastel, as the guidelines ask: add it to this map when it ships.
export type Pastel = 'violet' | 'mint' | 'yellow' | 'pink' | 'blue'

const pastels: Record<string, Pastel> = {
  github: 'violet',
  discord: 'violet',
  timer: 'mint',
  spotify: 'mint',
  gmail: 'yellow',
  google: 'yellow',
  google_calendar: 'yellow',
  drive: 'pink',
  google_drive: 'pink',
  weather: 'pink',
  outlook: 'blue',
  microsoft: 'blue',
  microsoft_todo: 'blue',
}

export function servicePastel(service: string): Pastel {
  return pastels[service] ?? 'blue'
}
