export type PingResult = { ok: true; status: string } | { ok: false; error: string };

/** Calls GET <serverUrl>/ping with a 5 s timeout. Never throws. */
export async function ping(serverUrl: string): Promise<PingResult> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(`${serverUrl}/ping`, { signal: controller.signal });
    if (!res.ok)
      return { ok: false, error: `HTTP ${res.status}` };
    const body = await res.json();
    if (body?.status !== 'ok')
      return { ok: false, error: 'unexpected body' };
    return { ok: true, status: body.status };
  } catch (e) {
    return { ok: false, error: controller.signal.aborted ? 'timeout' : String(e) };
  } finally {
    clearTimeout(timer);
  }
}
