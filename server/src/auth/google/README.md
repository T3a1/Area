# Google sign-in (ADR-0018)

The server talks to Google; web and mobile only talk to the server.

## Setup

1. In the Google Cloud console, create an OAuth client of type **Web application**.
2. Register this redirect URI (it must be `localhost` or HTTPS):
   `<OAUTH_CALLBACK_BASE_URL>/auth/google/callback`, by default
   `http://localhost:8080/auth/google/callback`.
3. Set on the server:

| Variable | Default | Content |
|---|---|---|
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | none | Without them the routes answer 503 |
| `OAUTH_CALLBACK_BASE_URL` | `http://localhost:8080` | Public address of the server |
| `AUTH_RETURN_URLS` | `<WEB_BASE_URL>/auth/google,area://auth/google` | Allowed client addresses, comma separated |
| `OAUTH_STATE_SECRET` | random at each start | Signs `state` |

## Redirect URIs for the clients

| Client | `redirect_uri` |
|---|---|
| Web | `http://localhost:8081/auth/google` |
| Android | `area://auth/google` |

## Flow for a client

1. Create a random `state` and a PKCE code verifier, then open in a browser:
   `GET /auth/google?redirect_uri=…&state=…&code_challenge=…&code_challenge_method=S256`
2. The browser comes back to `redirect_uri` with `state` and `code` or `error`.
   Check that `state` is the one you sent.
3. `POST /auth/google/session` with `{ "code", "codeVerifier" }` returns
   `{ "token", "expiresAt" }`, like `/auth/login`. The code works once, for 60 s.

With `expo-auth-session`, use `<server>/auth/google` as `authorizationEndpoint`
and send `request.codeVerifier` to `/auth/google/session`.

On an Android phone, Google refuses `http://<LAN address>` as a redirect URI:
use an HTTPS server, or `adb reverse tcp:8080 tcp:8080` and
`http://localhost:8080` as the server address.
