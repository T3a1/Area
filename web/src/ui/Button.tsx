import { forwardRef, type AnchorHTMLAttributes, type ButtonHTMLAttributes } from 'react'
import { createLink } from '@tanstack/react-router'
import { buttonClass, type ButtonVariant } from './styles'

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant; busy?: boolean }

// aria-disabled rather than disabled while busy: focus stays on the button and a second press is ignored.
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'primary', busy = false, className, type = 'button', onClick, ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      className={buttonClass(variant, className)}
      aria-disabled={busy || props['aria-disabled'] || undefined}
      onClick={busy ? (event) => event.preventDefault() : onClick}
      {...props}
    />
  )
})

type AnchorProps = AnchorHTMLAttributes<HTMLAnchorElement> & { variant?: ButtonVariant }

const StyledAnchor = forwardRef<HTMLAnchorElement, AnchorProps>(function StyledAnchor({ variant = 'primary', className, ...props }, ref) {
  return <a ref={ref} className={buttonClass(variant, className)} {...props} />
})

// A router link that looks like a button: `to` and `params` are checked by tsc (ADR-0013).
// oxlint-disable-next-line react/only-export-components -- createLink returns a component
export const ButtonLink = createLink(StyledAnchor)
