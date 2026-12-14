import { useTranslation } from 'react-i18next'
import { changeLanguage, currentLanguage, languages } from '../i18n'
import { cx } from '../ui'

// Buttons rather than a <select>: arrow keys on a select would switch the language on every press.
// `short` is the FR / EN pill of the top bar; the full names are kept for screen readers.
export function LanguageSwitch({ short = false, className }: { short?: boolean; className?: string }) {
  const { t } = useTranslation()
  const active = currentLanguage()

  return (
    <div
      className={cx('inline-flex p-1 rounded-full', short ? 'bg-surface' : 'bg-paper rounded-m', className)}
      role="group"
      aria-label={t('app.language')}
    >
      {languages.map(({ code, name }) => (
        <button
          key={code}
          type="button"
          lang={code}
          aria-pressed={code === active}
          onClick={() => void changeLanguage(code)}
          className={cx(
            'cursor-pointer font-bold text-ink hover:bg-line aria-pressed:bg-ink aria-pressed:text-paper',
            short ? 'min-w-11 min-h-8 px-3 rounded-full text-sm' : 'min-h-11 px-5 rounded-s text-[15px]',
          )}
        >
          {short ? (
            <>
              {code.toUpperCase()}
              <span className="sr-only"> {name}</span>
            </>
          ) : (
            name
          )}
        </button>
      ))}
    </div>
  )
}
