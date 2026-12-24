import { Injectable } from '@nestjs/common';
import {
  NotSubscribedError,
  SubscriptionsService,
} from '../../../oauth/subscriptions.service.js';
import { ReconnectRequiredError } from '../../node.types.js';
import { GOOGLE_CALENDAR } from './google-calendar.info.js';

const API_URL = 'https://www.googleapis.com/calendar/v3';

/** The events of the user's main calendar. */
export const EVENTS_PATH = '/calendars/primary/events';

/** A timed event has `dateTime`; an all-day event only has `date`. */
interface GoogleEventTime {
  dateTime?: string;
  date?: string;
}

/** The fields we read; Google leaves out the ones that are empty. */
export interface GoogleEvent {
  id: string;
  status?: string;
  summary?: string;
  description?: string;
  location?: string;
  htmlLink?: string;
  start?: GoogleEventTime;
  end?: GoogleEventTime;
}

export interface GoogleEventList {
  /** Time zone of the calendar, e.g. `"Europe/Paris"`. */
  timeZone?: string;
  items?: GoogleEvent[];
  nextPageToken?: string;
}

export class GoogleCalendarApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = 'GoogleCalendarApiError';
  }
}

@Injectable()
export class GoogleCalendarApi {
  constructor(private readonly subscriptions: SubscriptionsService) {}

  async get<T>(
    userId: string,
    path: string,
    query: Record<string, string> = {},
  ): Promise<T> {
    const url = new URL(`${API_URL}${path}`);
    for (const [key, value] of Object.entries(query)) {
      url.searchParams.set(key, value);
    }
    return this.send<T>(userId, url, { method: 'GET' });
  }

  async post<T>(userId: string, path: string, body: unknown): Promise<T> {
    return this.send<T>(userId, new URL(`${API_URL}${path}`), {
      method: 'POST',
      body: JSON.stringify(body),
    });
  }

  private async send<T>(
    userId: string,
    url: URL,
    init: { method: string; body?: string },
  ): Promise<T> {
    const token = await this.token(userId);
    let response: Response;
    try {
      response = await fetch(url, {
        ...init,
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
          'User-Agent': 'area-server',
        },
        signal: AbortSignal.timeout(10_000),
      });
    } catch {
      throw new GoogleCalendarApiError(502, 'Google Calendar did not answer');
    }
    if (!response.ok) {
      // An expired or revoked token: only reconnecting can fix it.
      if (response.status === 401) {
        throw new ReconnectRequiredError(
          GOOGLE_CALENDAR.name,
          'Google Calendar refused the token of the user (401)',
        );
      }
      throw new GoogleCalendarApiError(
        response.status,
        `Google Calendar answered ${response.status} on ${init.method} ${url.pathname}`,
      );
    }
    return (await response.json()) as T;
  }

  private async token(userId: string): Promise<string> {
    try {
      return await this.subscriptions.accessToken(userId, GOOGLE_CALENDAR.name);
    } catch (error) {
      if (error instanceof NotSubscribedError) {
        throw new ReconnectRequiredError(GOOGLE_CALENDAR.name);
      }
      throw error;
    }
  }
}
