import { PlaceholderPage } from './PlaceholderPage'

export const HomePage = () => (
  <PlaceholderPage
    title="Home"
    description="When something happens in one service, AREA runs reactions in others."
  />
)

export const LoginPage = () => (
  <PlaceholderPage title="Log in" description="Log in with your email or Google." issue="M17" />
)

export const RegisterPage = () => (
  <PlaceholderPage title="Create an account" description="Sign up with your email or Google." issue="M17" />
)

export const ServicesPage = () => (
  <PlaceholderPage
    title="Services"
    description="Connect the services your workflows can use, or disconnect them."
    issue="M18"
  />
)

export const WorkflowsPage = () => (
  <PlaceholderPage title="Workflows" description="Your workflows, and whether each one is on." issue="M20" />
)

export const WorkflowBuilderPage = () => (
  <PlaceholderPage
    title="New workflow"
    description="Pick a trigger, add a condition if you need one, then choose the reactions."
    issue="M19"
  />
)

export const RunsPage = () => (
  <PlaceholderPage title="Runs" description="Every time a workflow ran, and what happened." issue="M20" />
)

export const NotFoundPage = () => (
  <PlaceholderPage title="Page not found" description="Check the address, or go back to the home page." />
)
