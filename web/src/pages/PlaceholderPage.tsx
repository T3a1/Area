import { useEffect } from 'react'
import './PlaceholderPage.css'

type PlaceholderPageProps = {
  title: string
  description: string
  issue?: string
}

// Stands in for a screen until its own issue builds it.
export function PlaceholderPage({ title, description, issue }: PlaceholderPageProps) {
  useEffect(() => {
    document.title = `${title} · AREA`
  }, [title])

  return (
    <section className="placeholder" aria-labelledby="page-title">
      <h1 id="page-title">{title}</h1>
      <p className="placeholder__description">{description}</p>
      {issue && <p className="placeholder__issue">Built in {issue}.</p>}
    </section>
  )
}
