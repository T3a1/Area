import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import en from './locales/en.json'
import fr from './locales/fr.json'

export const languages = [
  { code: 'en', name: 'English' },
  { code: 'fr', name: 'Français' },
] as const

export type Language = (typeof languages)[number]['code']

export const storageKey = 'area.language'

function isLanguage(value: string | null | undefined): value is Language {
  return languages.some((language) => language.code === value)
}

// Storage can throw (private mode, blocked site data): the app still works, the choice is just not kept.
function readStoredLanguage(): string | null {
  try {
    return localStorage.getItem(storageKey)
  } catch {
    return null
  }
}

function storeLanguage(language: Language) {
  try {
    localStorage.setItem(storageKey, language)
  } catch {
    // Ignored, see readStoredLanguage.
  }
}

// The saved choice first, then the browser's preferred languages, then English.
function detectLanguage(): Language {
  const stored = readStoredLanguage()
  if (isLanguage(stored)) return stored
  for (const tag of navigator.languages) {
    const base = tag.split('-')[0]
    if (isLanguage(base)) return base
  }
  return 'en'
}

i18n.on('languageChanged', (language) => {
  document.documentElement.lang = language
})

void i18n.use(initReactI18next).init({
  resources: { en: { translation: en }, fr: { translation: fr } },
  lng: detectLanguage(),
  fallbackLng: 'en',
  supportedLngs: languages.map((language) => language.code),
  // React already escapes rendered text.
  interpolation: { escapeValue: false },
})

export async function changeLanguage(language: Language) {
  await i18n.changeLanguage(language)
  storeLanguage(language)
}

export function currentLanguage(): Language {
  return isLanguage(i18n.resolvedLanguage) ? i18n.resolvedLanguage : 'en'
}

export default i18n
