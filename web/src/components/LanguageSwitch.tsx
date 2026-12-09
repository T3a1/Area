import { useTranslation } from 'react-i18next'
import { changeLanguage, currentLanguage, languages } from '../i18n'
import './LanguageSwitch.css'

// Buttons rather than a <select>: arrow keys on a select would switch the language on every press.
export function LanguageSwitch() {
  const { t } = useTranslation()
  const active = currentLanguage()

  return (
    <div className="language-switch" role="group" aria-label={t('app.language')}>
      {languages.map(({ code, name }) => (
        <button
          key={code}
          type="button"
          className="language-switch__option"
          lang={code}
          aria-pressed={code === active}
          onClick={() => void changeLanguage(code)}
        >
          {name}
        </button>
      ))}
    </div>
  )
}
