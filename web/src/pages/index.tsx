import { lazy } from 'react'
import { PlaceholderPage } from './PlaceholderPage'

// React Flow is only needed here: the other pages do not download it.
export const WorkflowBuilderPage = lazy(() =>
  import('../builder/WorkflowBuilderPage').then((module) => ({ default: module.WorkflowBuilderPage })),
)

export const HomePage = () => <PlaceholderPage page="home" />

export { ConfirmPage } from '../auth/ConfirmPage'
export { GoogleReturnPage } from '../auth/GoogleReturnPage'
export { LoginPage } from '../auth/LoginPage'
export { RegisterPage } from '../auth/RegisterPage'

export const ServicesPage = () => <PlaceholderPage page="services" issue="M18" />

export { WorkflowsPage } from '../workflows/WorkflowsPage'
export { RunsPage } from '../workflows/RunsPage'

export const NotFoundPage = () => <PlaceholderPage page="notFound" />
