import { lazy } from 'react'
import { PlaceholderPage } from './PlaceholderPage'

// React Flow is only needed here: the other pages do not download it.
export const WorkflowBuilderPage = lazy(() =>
  import('../builder/WorkflowBuilderPage').then((module) => ({ default: module.WorkflowBuilderPage })),
)

export const HomePage = () => <PlaceholderPage page="home" />

export const LoginPage = () => <PlaceholderPage page="login" issue="M17" />

export const RegisterPage = () => <PlaceholderPage page="register" issue="M17" />

export const ServicesPage = () => <PlaceholderPage page="services" issue="M18" />

export const WorkflowsPage = () => <PlaceholderPage page="workflows" issue="M20" />

export const RunsPage = () => <PlaceholderPage page="runs" issue="M20" />

export const NotFoundPage = () => <PlaceholderPage page="notFound" />
