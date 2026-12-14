import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { baseUrl } from '../../api/client'
import { normalizeServerAddress, readServerAddress, saveServerAddress } from '../../api/serverAddress'
import { clearSession } from '../../api/session'
import { Button, TextField } from '../../ui'
import { Icon } from '../../ui/Icon'

type ServerAddressDialogProps = { onClose: () => void }

// Asks the new server if it answers before keeping it, then reloads: every request, and the
// session, belong to one server.
async function answers(address: string): Promise<boolean> {
  try {
    const response = await fetch(`${address}/health`)
    return response.ok
  } catch {
    return false
  }
}

function switchServer(address: string | null) {
  saveServerAddress(address)
  clearSession('loggedOut')
  window.location.reload()
}

// "Change the server" from the login page (as on mobile): a modal <dialog>, Escape closes it.
export function ServerAddressDialog({ onClose }: ServerAddressDialogProps) {
  const { t } = useTranslation()
  const ref = useRef<HTMLDialogElement>(null)
  const custom = readServerAddress()
  const [value, setValue] = useState(custom ?? (/^https?:/.test(baseUrl) ? baseUrl : ''))
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    const dialog = ref.current
    if (dialog && !dialog.open) dialog.showModal()
  }, [])

  async function submit(event: FormEvent) {
    event.preventDefault()
    const address = normalizeServerAddress(value)
    if (address === null) {
      setError(t('auth.server.invalid'))
      return
    }
    setBusy(true)
    const ok = await answers(address)
    setBusy(false)
    if (!ok) {
      setError(t('auth.server.noAnswer', { address }))
      return
    }
    switchServer(address)
  }

  return (
    <dialog
      ref={ref}
      aria-labelledby="server-dialog-title"
      onClose={onClose}
      className="m-auto w-[min(520px,calc(100vw-32px))] rounded-5xl bg-paper p-7 text-ink backdrop:bg-overlay"
    >
      <form noValidate onSubmit={submit} className="flex flex-col gap-5">
        <div className="flex items-center justify-between gap-4">
          <h2 id="server-dialog-title" className="text-xl font-extrabold">
            {t('auth.server.dialogTitle')}
          </h2>
          <button
            type="button"
            onClick={() => ref.current?.close()}
            className="flex size-11 items-center justify-center rounded-full bg-surface cursor-pointer hover:bg-line"
          >
            <Icon name="close" />
            <span className="sr-only">{t('common.close')}</span>
          </button>
        </div>
        <TextField
          label={t('auth.server.label')}
          hint={t('auth.server.hint')}
          error={error}
          type="url"
          inputMode="url"
          autoComplete="url"
          spellCheck={false}
          placeholder="https://"
          value={value}
          onChange={(event) => {
            setValue(event.target.value)
            setError(null)
          }}
          autoFocus
        />
        <div className="flex flex-wrap gap-3">
          <Button type="submit" busy={busy}>
            {busy ? t('auth.server.checking') : t('auth.server.save')}
          </Button>
          {custom !== null && (
            <Button variant="secondary" onClick={() => switchServer(null)}>
              {t('auth.server.useDefault')}
            </Button>
          )}
        </div>
      </form>
    </dialog>
  )
}
