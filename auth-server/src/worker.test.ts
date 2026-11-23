import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { type Env, handle, seal, toB64url, unseal } from './worker';

const ORIGIN = 'https://app.example';

function memoryKv() {
  const map = new Map<string, string>();
  return {
    map,
    get: async (k: string) => map.get(k) ?? null,
    put: async (k: string, v: string) => void map.set(k, v),
    delete: async (k: string) => void map.delete(k),
  };
}

function idToken(sub: string) {
  const part = (o: object) => toB64url(new TextEncoder().encode(JSON.stringify(o)));
  return `${part({ alg: 'RS256' })}.${part({ sub })}.firma`;
}

let env: Env & { TOKENS: ReturnType<typeof memoryKv> };
let google: ReturnType<typeof vi.fn>;

function googleReplies(...bodies: object[]) {
  for (const body of bodies) {
    const ok = !('error' in body);
    google.mockResolvedValueOnce(new Response(JSON.stringify(body), { status: ok ? 200 : 400 }));
  }
}

function post(path: string, body: object, headers: Record<string, string> = {}) {
  return handle(
    new Request(`https://auth.example${path}`, {
      method: 'POST',
      headers: {
        Origin: ORIGIN,
        'Content-Type': 'application/json',
        'X-Requested-With': 'XmlHttpRequest',
        ...headers,
      },
      body: JSON.stringify(body),
    }),
    env,
  );
}

beforeEach(() => {
  env = {
    GOOGLE_CLIENT_ID: 'cliente',
    GOOGLE_CLIENT_SECRET: 'secreto',
    SESSION_KEY: toB64url(crypto.getRandomValues(new Uint8Array(32))),
    ALLOWED_ORIGINS: `${ORIGIN}, http://localhost:5173`,
    TOKENS: memoryKv(),
  };
  google = vi.fn();
  vi.stubGlobal('fetch', google);
});

afterEach(() => vi.unstubAllGlobals());

describe('sesión cifrada', () => {
  it('se descifra con la misma clave y no con otra', async () => {
    const sealed = await seal(env, 'hola');
    expect(sealed).not.toContain('hola');
    expect(await unseal(env, sealed)).toBe('hola');
    const other = { ...env, SESSION_KEY: toB64url(crypto.getRandomValues(new Uint8Array(32))) };
    expect(await unseal(other, sealed)).toBeNull();
    expect(await unseal(env, 'basura')).toBeNull();
  });
});

describe('peticiones', () => {
  it('rechaza orígenes no permitidos y peticiones sin la cabecera propia', async () => {
    expect(
      (await post('/token', { session: 'x' }, { Origin: 'https://malo.example' })).status,
    ).toBe(403);
    expect((await post('/token', { session: 'x' }, { 'X-Requested-With': '' })).status).toBe(400);
  });

  it('responde al preflight CORS', async () => {
    const res = await handle(
      new Request('https://auth.example/token', { method: 'OPTIONS', headers: { Origin: ORIGIN } }),
      env,
    );
    expect(res.status).toBe(204);
    expect(res.headers.get('Access-Control-Allow-Origin')).toBe(ORIGIN);
  });
});

describe('inicio de sesión y renovación', () => {
  it('canjea el código, guarda el refresh token cifrado y renueva sin ventanas', async () => {
    googleReplies({
      access_token: 'a1',
      expires_in: 3599,
      refresh_token: 'rt1',
      id_token: idToken('u1'),
      scope: 'openid drive.file',
    });
    const res = await post('/exchange', { code: 'c' });
    const data = (await res.json()) as { access_token: string; session: string };
    expect(res.status).toBe(200);
    expect(data.access_token).toBe('a1');
    expect(data.session).toBeTruthy();
    expect(data.session).not.toContain('rt1');
    const sent = google.mock.calls[0]![1] as RequestInit;
    expect(String(sent.body)).toContain('redirect_uri=postmessage');
    expect(String(sent.body)).toContain('client_secret=secreto');
    expect(await unseal(env, env.TOKENS.map.get('u1')!)).toBe('rt1');

    googleReplies({ access_token: 'a2', expires_in: 3599 });
    const renewed = await post('/token', { session: data.session });
    expect(renewed.status).toBe(200);
    expect(((await renewed.json()) as { access_token: string }).access_token).toBe('a2');
    expect(String((google.mock.calls[1]![1] as RequestInit).body)).toContain('refresh_token=rt1');
  });

  it('en un segundo dispositivo (Google ya no da refresh token) usa el guardado', async () => {
    env.TOKENS.map.set('u1', await seal(env, 'rt1'));
    googleReplies({ access_token: 'a1', expires_in: 3599, id_token: idToken('u1') });
    const data = (await (await post('/exchange', { code: 'c' })).json()) as { session?: string };
    expect(JSON.parse((await unseal(env, data.session!))!)).toEqual({ sub: 'u1', rt: 'rt1' });
  });

  it('sin refresh token ni guardado no hay sesión, pero sí token de una hora', async () => {
    googleReplies({ access_token: 'a1', expires_in: 3599, id_token: idToken('u1') });
    const data = (await (await post('/exchange', { code: 'c' })).json()) as {
      access_token: string;
      session?: string;
    };
    expect(data.access_token).toBe('a1');
    expect(data.session).toBeUndefined();
  });

  it('si el permiso se revocó responde 401 y lo olvida', async () => {
    env.TOKENS.map.set('u1', await seal(env, 'rt1'));
    const session = await seal(env, JSON.stringify({ sub: 'u1', rt: 'rt1' }));
    googleReplies({ error: 'invalid_grant' });
    expect((await post('/token', { session })).status).toBe(401);
    expect(env.TOKENS.map.has('u1')).toBe(false);
  });

  it('si otro dispositivo renovó el permiso, cambia a ese refresh token', async () => {
    env.TOKENS.map.set('u1', await seal(env, 'rt2'));
    const session = await seal(env, JSON.stringify({ sub: 'u1', rt: 'rt1' }));
    googleReplies({ error: 'invalid_grant' }, { access_token: 'a2', expires_in: 3599 });
    const data = (await (await post('/token', { session })).json()) as { session?: string };
    expect(JSON.parse((await unseal(env, data.session!))!)).toEqual({ sub: 'u1', rt: 'rt2' });
  });

  it('una sesión manipulada es 401', async () => {
    expect((await post('/token', { session: 'abc' })).status).toBe(401);
    expect(google).not.toHaveBeenCalled();
  });
});
