import type { ReactNode } from 'react'
import { useDocumentTitle } from '../lib/hooks'

type PageHeaderProps = { title: string; description?: ReactNode; actions?: ReactNode; children?: ReactNode }

// Every page starts with this: the h1 the skip link and the router focus land on, and the tab title.
export function PageHeader({ title, description, actions, children }: PageHeaderProps) {
  useDocumentTitle(title)
  return (
    <header className="flex flex-wrap items-start justify-between gap-4 mb-8">
      <div className="flex flex-col gap-2 min-w-0">
        <h1 id="page-title" tabIndex={-1} className="type-screen-title focus:outline-none">
          {title}
        </h1>
        {description && <p className="text-muted max-w-measure">{description}</p>}
        {children}
      </div>
      {actions && <div className="flex flex-wrap gap-3">{actions}</div>}
    </header>
  )
}
