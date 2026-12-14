import { Suspense, type ComponentType } from 'react'
import { AppShell } from './components/AppShell'
import {
  ConfirmPage,
  GoogleReturnPage,
  HomePage,
  LoginPage,
  NotFoundPage,
  RegisterPage,
  RunsPage,
  ServicesPage,
  WorkflowBuilderPage,
  WorkflowsPage,
} from './pages'

// Temporary path lookup with full page loads, replaced by the router once ADR-0013 is accepted.
const pages: Record<string, ComponentType> = {
  '/': HomePage,
  '/login': LoginPage,
  '/register': RegisterPage,
  '/confirm': ConfirmPage,
  '/auth/google': GoogleReturnPage,
  '/services': ServicesPage,
  '/workflows': WorkflowsPage,
  '/workflows/new': WorkflowBuilderPage,
  '/runs': RunsPage,
}

function App() {
  const path = window.location.pathname
  const Page = pages[path] ?? NotFoundPage

  return (
    <AppShell currentPath={path}>
      <Suspense fallback={null}>
        <Page />
      </Suspense>
    </AppShell>
  )
}

export default App
