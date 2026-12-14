import { useId, type ComponentProps, type ReactNode } from 'react'
import { cx } from './cx'
import { controlClass, describedBy } from './styles'

type FieldShellProps = {
  id: string
  label: ReactNode
  hint?: ReactNode
  error?: ReactNode
  required?: boolean
  className?: string
  children: ReactNode
}

// Label, hint and error around one control; the ids tie them together for screen readers.
export function FieldShell({ id, label, hint, error, required, className, children }: FieldShellProps) {
  return (
    <div className={cx('flex flex-col gap-1.5 max-w-lg', className)}>
      <label htmlFor={id} className="type-label">
        {label}
        {required && <span aria-hidden="true"> *</span>}
      </label>
      {hint && (
        <p id={`${id}-hint`} className="type-caption text-muted">
          {hint}
        </p>
      )}
      {children}
      {error && (
        <p id={`${id}-error`} className="type-caption font-semibold text-danger">
          {error}
        </p>
      )}
    </div>
  )
}

type Common = { label: ReactNode; hint?: ReactNode; error?: ReactNode; fieldClassName?: string }

export function TextField({ label, hint, error, fieldClassName, id, className, required, ...props }: Common & ComponentProps<'input'>) {
  const generated = useId()
  const inputId = id ?? generated
  return (
    <FieldShell id={inputId} label={label} hint={hint} error={error} required={required} className={fieldClassName}>
      <input
        id={inputId}
        className={cx(controlClass, className)}
        required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(inputId, hint, error)}
        {...props}
      />
    </FieldShell>
  )
}

export function SelectField({ label, hint, error, fieldClassName, id, className, required, children, ...props }: Common & ComponentProps<'select'>) {
  const generated = useId()
  const inputId = id ?? generated
  return (
    <FieldShell id={inputId} label={label} hint={hint} error={error} required={required} className={fieldClassName}>
      <select
        id={inputId}
        className={cx(controlClass, className)}
        required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(inputId, hint, error)}
        {...props}
      >
        {children}
      </select>
    </FieldShell>
  )
}

export function TextAreaField({ label, hint, error, fieldClassName, id, className, required, ...props }: Common & ComponentProps<'textarea'>) {
  const generated = useId()
  const inputId = id ?? generated
  return (
    <FieldShell id={inputId} label={label} hint={hint} error={error} required={required} className={fieldClassName}>
      <textarea
        id={inputId}
        className={cx(controlClass, 'py-3 min-h-24', className)}
        required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(inputId, hint, error)}
        {...props}
      />
    </FieldShell>
  )
}
