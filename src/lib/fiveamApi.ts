// fiveam-api, the shared 5 AM Apps backend. The app key only names the app (it ships inside the
// app, so it isn't a secret); the player's Supabase access token proves who they are.
const base = process.env.EXPO_PUBLIC_FIVEAM_API_URL?.replace(/\/$/, '');
const appKey = process.env.EXPO_PUBLIC_FIVEAM_API_KEY;
const TIMEOUT_MS = 20_000;

export function apiConfigured(): boolean {
  return !!base && !!appKey;
}

export async function apiRequest(
  path: string,
  token: string,
  init: { method: 'GET' | 'PUT' | 'DELETE'; body?: unknown },
): Promise<{ status: number; body: any }> {
  const abort = new AbortController();
  const timeout = setTimeout(() => abort.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(`${base}${path}`, {
      method: init.method,
      headers: {
        Authorization: `Bearer ${appKey}`,
        'X-User-Token': token,
        ...(init.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      },
      body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
      signal: abort.signal,
    });
    const text = await res.text();
    return { status: res.status, body: text ? JSON.parse(text) : null };
  } finally {
    clearTimeout(timeout);
  }
}
