// The two letters that stand for a service on its pastel (docs/design/mockup/web): GH, DC, HO…
// Known services use the letters of the mockups; any other takes the first two letters of its name.
const marks: Record<string, string> = {
  github: 'GH',
  gmail: 'GM',
  discord: 'DC',
  outlook: 'OL',
  google_calendar: 'AG',
  google_drive: 'DR',
  spotify: 'SP',
  weather: 'MÉ',
}

export function serviceMark(service: string, displayName: string): string {
  return marks[service] ?? displayName.replace(/[^\p{L}\p{N}]/gu, '').slice(0, 2).toUpperCase()
}

// The avatar letters of an account: the first two letters of the e-mail, before the @.
export function accountInitials(email: string): string {
  return email.split('@')[0].replace(/[^\p{L}\p{N}]/gu, '').slice(0, 2).toUpperCase() || '?'
}
