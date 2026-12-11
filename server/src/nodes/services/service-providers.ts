import type { Provider } from '@nestjs/common';
import { GithubApi } from './github/github-api.js';

export const SERVICE_PROVIDERS: Provider[] = [GithubApi];
