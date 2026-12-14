import { createRootRoute, createRoute, createRouter, redirect } from '@tanstack/react-router'
import { readSession } from './api/session'
import { ConfirmPage } from './features/auth/ConfirmPage'
import { ForgotPasswordPage } from './features/auth/ForgotPasswordPage'
import { GoogleReturnPage } from './features/auth/GoogleReturnPage'
import { LoginPage } from './features/auth/LoginPage'
import { RegisterPage } from './features/auth/RegisterPage'
import { WorkflowBuilderPage } from './features/builder/WorkflowBuilderPage'
import { ServiceDetailPage } from './features/services/ServiceDetailPage'
import { ServicesPage } from './features/services/ServicesPage'
import { SettingsPage } from './features/settings/SettingsPage'
import { RunsPage } from './features/workflows/RunsPage'
import { WorkflowDetailPage } from './features/workflows/WorkflowDetailPage'
import { WorkflowsPage } from './features/workflows/WorkflowsPage'
import { AppLayout } from './layouts/AppLayout'
import { AuthLayout } from './layouts/AuthLayout'
import { RootLayout } from './layouts/RootLayout'
import { NotFoundPage } from './pages/NotFoundPage'

// Code-based routes (ADR-0013): every <Link to>, its params and its search are checked by tsc.

const rootRoute = createRootRoute({ component: RootLayout, notFoundComponent: NotFoundPage })

// Search params are read as plain strings; anything else is dropped.
const optionalString = (value: unknown) => (typeof value === 'string' && value !== '' ? value : undefined)

// ---- Pages for visitors (login, sign-up): no app navigation.
const authLayout = createRoute({ getParentRoute: () => rootRoute, id: 'auth', component: AuthLayout })

// Already logged in: the login and sign-up pages have nothing to offer.
const guestOnly = () => {
  if (readSession()) throw redirect({ to: '/workflows' })
}

const loginRoute = createRoute({
  getParentRoute: () => authLayout,
  path: '/login',
  validateSearch: (search: Record<string, unknown>): { redirect?: string } => ({ redirect: optionalString(search.redirect) }),
  beforeLoad: guestOnly,
  component: LoginPage,
})
const registerRoute = createRoute({ getParentRoute: () => authLayout, path: '/register', beforeLoad: guestOnly, component: RegisterPage })
const forgotRoute = createRoute({ getParentRoute: () => authLayout, path: '/forgot-password', component: ForgotPasswordPage })
const confirmRoute = createRoute({
  getParentRoute: () => authLayout,
  path: '/confirm',
  validateSearch: (search: Record<string, unknown>): { token?: string } => ({ token: optionalString(search.token) }),
  component: ConfirmPage,
})
// Google sends the browser back here (ADR-0018); the page reads the raw query itself.
const googleReturnRoute = createRoute({ getParentRoute: () => authLayout, path: '/auth/google', component: GoogleReturnPage })

// ---- Pages behind login.
const appLayout = createRoute({
  getParentRoute: () => rootRoute,
  id: 'app',
  beforeLoad: ({ location }) => {
    if (!readSession()) throw redirect({ to: '/login', search: { redirect: location.href } })
  },
  component: AppLayout,
})

// The workflows are the home page (mockups): `/` only sends there.
const homeRoute = createRoute({
  getParentRoute: () => appLayout,
  path: '/',
  beforeLoad: () => {
    throw redirect({ to: '/workflows', replace: true })
  },
})
const servicesRoute = createRoute({ getParentRoute: () => appLayout, path: '/services', component: ServicesPage })
const serviceRoute = createRoute({
  getParentRoute: () => appLayout,
  path: '/services/$service',
  component: function ServiceRoute() {
    const { service } = serviceRoute.useParams()
    return <ServiceDetailPage key={service} name={service} />
  },
})
const settingsRoute = createRoute({ getParentRoute: () => appLayout, path: '/settings', component: SettingsPage })
const workflowsRoute = createRoute({ getParentRoute: () => appLayout, path: '/workflows', component: WorkflowsPage })

const newWorkflowRoute = createRoute({
  getParentRoute: () => appLayout,
  path: '/workflows/new',
  component: () => <WorkflowBuilderPage />,
})
const workflowRoute = createRoute({
  getParentRoute: () => appLayout,
  path: '/workflows/$workflowId',
  component: function WorkflowRoute() {
    const { workflowId } = workflowRoute.useParams()
    return <WorkflowDetailPage key={workflowId} workflowId={workflowId} />
  },
})
const editWorkflowRoute = createRoute({
  getParentRoute: () => appLayout,
  path: '/workflows/$workflowId/edit',
  component: function EditWorkflowRoute() {
    const { workflowId } = editWorkflowRoute.useParams()
    return <WorkflowBuilderPage key={workflowId} workflowId={workflowId} />
  },
})
const runsRoute = createRoute({ getParentRoute: () => appLayout, path: '/runs', component: RunsPage })

const routeTree = rootRoute.addChildren([
  authLayout.addChildren([loginRoute, registerRoute, forgotRoute, confirmRoute, googleReturnRoute]),
  appLayout.addChildren([
    homeRoute,
    servicesRoute,
    serviceRoute,
    settingsRoute,
    workflowsRoute,
    newWorkflowRoute,
    workflowRoute,
    editWorkflowRoute,
    runsRoute,
  ]),
])

export const router = createRouter({ routeTree, defaultPreload: 'intent', scrollRestoration: true })

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
  interface HistoryState {
    // Set by the workflow flow after a save: the detail page it opens says it is saved.
    savedWorkflow?: string
  }
}
