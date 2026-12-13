import type { components } from '../api/schema';

/** Workflow as the API returns it. */
export type Workflow = components['schemas']['WorkflowDto'];

/** Service as `GET /about.json` describes it: display name, logo and color. */
export type Service = components['schemas']['AboutServiceDto'];
