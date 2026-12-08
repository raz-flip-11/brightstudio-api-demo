import { createRemoteJWKSet, jwtVerify } from 'jose';
type Env = {
  FLIPSNACK_API_KEY: string;
  FLIPSNACK_API_SECRET: string;
  // Comma-separated collection hashes every demo visitor sees. Anything else in the
  // demo account (other visitors' uploads, stray files) stays hidden.
  BASE_COLLECTIONS: string;
  flipbooks: KVNamespace;
  WRITE_LIMITER: RateLimit;
  // Cloudflare Access in front of /sales and /api/sales/*. Unset = sales uploads are refused.
  ACCESS_TEAM_DOMAIN?: string;
  ACCESS_AUD?: string;
  // Local development only: wrangler dev on localhost signs in as this email.
  DEV_BYPASS_EMAIL?: string;
};

type Creds = { apiKey: string; apiSecret: string };

type TempUploadRecord = {
  collectionHash: string;
  collectionTitle: string;
  sessionId: string;
  uploadedAt: string;
  expiresAt: string;
};

type Access = 'read' | 'own' | 'simulate' | 'create';

// Every action the browser may ask for. Anything not listed is rejected.
// read:     any base flipbook or the visitor's own upload
// own:      only the visitor's own upload (demo account)
// simulate: never sent on the demo account (it emails real people); real with the visitor's keys
// create:   makes a new flipbook, tracked and auto-deleted like an upload
const ACTIONS: Record<string, { method: 'GET' | 'POST'; access: Access }> = {
  'collection.getList': { method: 'GET', access: 'read' },
  'collection.getCollection': { method: 'GET', access: 'read' },
  'collection.getEmbed': { method: 'GET', access: 'read' },
  'collection.getStats': { method: 'GET', access: 'read' },
  'collection.getPermissions': { method: 'GET', access: 'read' },
  'collection.downloadHTML': { method: 'GET', access: 'read' },
  'user.getStats': { method: 'GET', access: 'read' },
  'collection.update': { method: 'GET', access: 'own' },
  'collection.setPermissions': { method: 'GET', access: 'simulate' },
  'collection.sendEmail': { method: 'POST', access: 'simulate' },
  'collection.createFromTemplate': { method: 'POST', access: 'create' },
};

const TEMP_PREFIX = 'temp-upload:';
const SESSION_PREFIX = 'session:';
const TEMP_TTL_SECONDS = 60 * 60 * 2;
// KV must outlive expiresAt, otherwise KV drops the record before the cron sees it
// and the flipbook is never deleted.
const KV_GRACE_SECONDS = 60 * 60 * 24;
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
const SESSION_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

function normalizeSignedParams(params: Record<string, string>) {
  const normalized: Record<string, string> = {};

  for (const [key, value] of Object.entries(params)) {
    if (key === 'signature' || key === 'file') continue;
    if (value === '') continue;
    normalized[key] = value;
  }

  return normalized;
}

async function signParams(params: Record<string, string>, secret: string): Promise<string> {
  const normalized = normalizeSignedParams(params);
  let payload = secret;
  for (const key of Object.keys(normalized).sort()) {
    payload += key + normalized[key];
  }

  const hashBuffer = await crypto.subtle.digest('MD5', new TextEncoder().encode(payload));
  return Array.from(new Uint8Array(hashBuffer))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
}

async function parseJsonResponse(response: Response) {
  const rawText = await response.text();

  if (!rawText) {
    throw new Error(`Empty response from Flipsnack. HTTP ${response.status}`);
  }

  try {
    return JSON.parse(rawText);
  } catch {
    throw new Error(`Non-JSON response from Flipsnack. HTTP ${response.status}. Body: ${rawText.slice(0, 500)}`);
  }
}

async function callApi(
  action: string,
  params: Record<string, string>,
  creds: Creds,
  method: 'GET' | 'POST' = 'GET',
) {
  const signed = normalizeSignedParams({ ...params, action, apiKey: creds.apiKey });
  signed.signature = await signParams(signed, creds.apiSecret);

  const url = new URL('https://api.flipsnack.com/v1/');
  let response: Response;

  if (method === 'GET') {
    for (const [key, value] of Object.entries(signed)) url.searchParams.set(key, value);
    response = await fetch(url.toString(), { headers: { Accept: 'application/json' } });
  } else {
    const form = new FormData();
    for (const [key, value] of Object.entries(signed)) form.append(key, value);
    response = await fetch(url.toString(), { method: 'POST', body: form, headers: { Accept: 'application/json' } });
  }

  return parseJsonResponse(response);
}

// collection.create options, by their exact API names. Anything else in the form is dropped.
const HEX = /^#?[0-9a-fA-F]{3,8}$/;
const GRADIENT = /^(linear|radial)-gradient\([^;{}<>"']{1,300}\)$/;
const HTTP_URL = /^https?:\/\/[^\s<>"']{1,2000}$/;
const LANGUAGES = ['Basque', 'Bosanski', 'Català', 'Czech', 'Dansk', 'Deutsch', 'English', 'Español', 'כשר', 'Française', 'ελληνικά', 'Hrvatski', 'Indonesian', 'Italiano', 'Magyar', 'Nederlands', 'Norsk', 'Polski', 'Português', 'Português do Brasil', 'Română', 'Pусский', 'Cрпски', 'Slovene', 'Suomi', 'Slovak', 'Swedish', 'Turkish'];

const oneOf = (...values: string[]) => (v: string) => values.includes(v);
const text = (max: number) => (v: string) => v.length <= max;
const intRange = (min: number, max: number) => (v: string) => /^\d+$/.test(v) && +v >= min && +v <= max;

const TEXT_OPTIONS: Record<string, (value: string) => boolean> = {
  title: text(200),
  description: text(2000),
  folder: (v) => /^[A-Za-z0-9 ]{1,60}(\/[A-Za-z0-9 ]{1,60}){0,2}$/.test(v),
  collectionStatus: oneOf('public', 'unlisted', 'private', 'editable'),
  collectionWidth: intRange(100, 4000),
  collectionHeight: intRange(100, 4000),
  tooltipsLanguage: oneOf(...LANGUAGES),
  playerSkin: oneOf('classic', 'default'),
  playerAccentColor: (v) => HEX.test(v),
  layoutStyle: oneOf('smartView', 'singlePage', 'doublePage'),
  pageTransition: oneOf('flip', 'slide', 'scroll'),
  mobilePageTransition: oneOf('flip', 'slide', 'scroll'),
  background: oneOf('color', 'transparent', 'image'),
  color: (v) => HEX.test(v) || GRADIENT.test(v),
  backgroundScaleType: oneOf('scaleCrop', 'center', 'tile'),
  logoUrl: (v) => HTTP_URL.test(v),
  autoFlipDelay: intRange(1, 120),
  googleAnalyticsID: (v) => /^G-[A-Z0-9]{4,20}$/.test(v),
  googleTagManagerID: (v) => /^GTM-[A-Z0-9]{4,20}$/.test(v),
};

const FLAG_OPTIONS = [
  'showControls', 'enableDownload', 'enablePrint', 'enableFullScreen', 'enableSearch', 'navigationArrows',
  'enableThumbView', 'enableRemoteControl', 'enableToc', 'startWithTOCOpen', 'showPageShadows', 'autoFlip',
  'rightToLeftOrientation', 'singlePageView', 'enableShareOptions', 'shareLink', 'allowIPAnonymization',
  'backgroundAudioEnabled', 'backgroundAudioLoop', 'backgroundAudioAutoplay',
];

// Extra files collection.create accepts, with the API's own format and size limits.
const MB = 1024 * 1024;
const ASSET_OPTIONS: Record<string, { types: string[]; maxBytes: (file: File) => number; label: string }> = {
  logoImage: {
    types: ['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'image/avif', 'image/svg+xml'],
    maxBytes: (file) => (file.type === 'image/svg+xml' ? 10 * MB : 2 * MB),
    label: 'Logo',
  },
  backgroundImage: { types: ['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'image/avif'], maxBytes: () => 20 * MB, label: 'Background image' },
  backgroundAudio: { types: ['audio/mpeg', 'audio/mp3'], maxBytes: () => 20 * MB, label: 'Background audio' },
};

/** The document itself: PDF or JPG, checked by content, not by name. */
async function documentKind(file: File) {
  const head = new Uint8Array(await file.slice(0, 5).arrayBuffer());
  if (String.fromCharCode(...head) === '%PDF-') return 'pdf';
  if (head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff) return 'jpg';
  return null;
}

async function readUploadForm(form: FormData, isDemo: boolean) {
  const params: Record<string, string> = {};

  for (const [key, check] of Object.entries(TEXT_OPTIONS)) {
    const raw = form.get(key);
    if (typeof raw !== 'string' || !raw.trim()) continue;
    const value = raw.trim();
    if (!check(value)) throw new HttpError(400, `Invalid value for ${key}.`);
    params[key] = value;
  }
  for (const key of FLAG_OPTIONS) {
    const raw = form.get(key);
    if (raw === 'true' || raw === '1') params[key] = '1';
    else if (raw === 'false' || raw === '0') params[key] = '0';
  }
  // Folders outlive the auto-deleted upload, so demo uploads always land in the account root.
  if (isDemo) delete params.folder;

  const assets: Record<string, File> = {};
  for (const [key, rule] of Object.entries(ASSET_OPTIONS)) {
    const value: unknown = form.get(key);
    if (!(value instanceof File) || value.size === 0) continue;
    if (!rule.types.includes(value.type)) throw new HttpError(400, `${rule.label}: unsupported file type.`);
    if (value.size > rule.maxBytes(value)) throw new HttpError(413, `${rule.label} is too large.`);
    assets[key] = value;
  }

  const file: unknown = form.get('file');
  const rawUrl = form.get('fileUrl');
  const fileUrl = typeof rawUrl === 'string' ? rawUrl.trim() : '';

  if (file instanceof File && file.size > 0) {
    if (file.size > MAX_UPLOAD_BYTES && isDemo) throw new HttpError(413, 'On the demo account, files must be under 5 MB.');
    if (!(await documentKind(file))) throw new HttpError(400, 'Upload a PDF or JPG file.');
    return { params, assets, file };
  }
  if (fileUrl) {
    if (!HTTP_URL.test(fileUrl)) throw new HttpError(400, 'Enter a full http(s) link to the file.');
    // The API can't attach customize files to a URL upload; they'd be silently dropped.
    if (Object.keys(assets).length) throw new HttpError(400, 'Logo, background and audio files need a file upload, not a link.');
    params.fileUrl = fileUrl;
    return { params, assets, file: null };
  }
  throw new HttpError(400, 'Choose a file or enter a link to one.');
}

async function callUploadApi(upload: Awaited<ReturnType<typeof readUploadForm>>, creds: Creds) {
  const params = normalizeSignedParams({ ...upload.params, action: 'collection.create', apiKey: creds.apiKey });
  params.signature = await signParams(params, creds.apiSecret);

  const upstreamFormData = new FormData();
  for (const [key, value] of Object.entries(params)) upstreamFormData.append(key, value);
  if (upload.file) upstreamFormData.append('file', upload.file, upload.file.name);
  for (const [key, asset] of Object.entries(upload.assets)) upstreamFormData.append(key, asset, asset.name);

  const response = await fetch('https://upload.flipsnack.com/v1', {
    method: 'POST',
    body: upstreamFormData,
    headers: { Accept: 'application/json' },
  });

  const data = await parseJsonResponse(response);

  if (!response.ok || data?.status !== 'OK' || !data?.data?.collectionHash) {
    throw new Error(typeof data?.status === 'string' ? data.status : `Upload failed with HTTP ${response.status}`);
  }

  return data;
}

function baseHashes(env: Env) {
  return new Set((env.BASE_COLLECTIONS ?? '').split(',').map((hash) => hash.trim()).filter(Boolean));
}

async function sessionHashes(env: Env, sessionId: string): Promise<string[]> {
  const raw = await env.flipbooks.get(`${SESSION_PREFIX}${sessionId}`);
  try {
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
}

async function trackUpload(env: Env, sessionId: string, collectionHash: string, collectionTitle: string) {
  const uploadedAt = new Date();
  const record: TempUploadRecord = {
    collectionHash,
    collectionTitle,
    sessionId,
    uploadedAt: uploadedAt.toISOString(),
    expiresAt: new Date(uploadedAt.getTime() + TEMP_TTL_SECONDS * 1000).toISOString(),
  };
  const kvTtl = TEMP_TTL_SECONDS + KV_GRACE_SECONDS;

  await env.flipbooks.put(`${TEMP_PREFIX}${collectionHash}`, JSON.stringify(record), { expirationTtl: kvTtl });

  // ponytail: read-modify-write; two uploads finishing at once can drop one from the session index.
  // It then shows only until reload, and the cron still deletes it through its own record.
  const hashes = await sessionHashes(env, sessionId);
  hashes.push(collectionHash);
  await env.flipbooks.put(`${SESSION_PREFIX}${sessionId}`, JSON.stringify(hashes), { expirationTtl: kvTtl });
}

async function ownsUpload(env: Env, sessionId: string, collectionHash: string) {
  const raw = await env.flipbooks.get(`${TEMP_PREFIX}${collectionHash}`);
  if (!raw) return false;
  try {
    return (JSON.parse(raw) as TempUploadRecord).sessionId === sessionId;
  } catch {
    return false;
  }
}

async function deleteUpload(env: Env, collectionHash: string) {
  try {
    await callApi('collection.deleteCollection', { collectionHash }, demoCreds(env));
  } catch {
    // ignore: the cron retries while the record exists, and the KV grace period ends it
  }
  await env.flipbooks.delete(`${TEMP_PREFIX}${collectionHash}`);
}

async function cleanupSession(env: Env, sessionId: string) {
  for (const hash of await sessionHashes(env, sessionId)) {
    if (await ownsUpload(env, sessionId, hash)) await deleteUpload(env, hash);
  }
  await env.flipbooks.delete(`${SESSION_PREFIX}${sessionId}`);
}

async function cleanupExpiredUploads(env: Env) {
  // ponytail: one KV list page (1000 keys); paginate if the demo ever holds more live uploads
  const listed = await env.flipbooks.list({ prefix: TEMP_PREFIX });
  const now = Date.now();

  for (const item of listed.keys) {
    const raw = await env.flipbooks.get(item.name);
    if (!raw) continue;

    let record: TempUploadRecord | null = null;
    try {
      record = JSON.parse(raw) as TempUploadRecord;
    } catch {
      await env.flipbooks.delete(item.name);
      continue;
    }

    const expiresAt = new Date(record.expiresAt).getTime();
    if (!Number.isFinite(expiresAt) || expiresAt <= now) {
      await deleteUpload(env, record.collectionHash);
    }
  }
}

function demoCreds(env: Env): Creds {
  return { apiKey: env.FLIPSNACK_API_KEY, apiSecret: env.FLIPSNACK_API_SECRET };
}

// Shape the simulated reply like the real one, so the UI and inspector treat both the same.
function simulate(action: string, params: Record<string, string>) {
  if (action === 'collection.sendEmail') {
    // Match the real API's validation, so the demo doesn't accept requests Flipsnack would reject.
    const missing = ['collectionHash', 'recipients', 'subject', 'title', 'message'].filter((key) => !params[key]?.trim());
    if (missing.length) return { code: 30, status: `Missing mandatory parameter: ${missing.join(', ')}` };
    const recipients = (params.recipients ?? '').split(',').map((r) => r.trim()).filter(Boolean);
    return {
      code: 20,
      status: 'OK',
      simulated: true,
      data: {
        emailsQueued: recipients.length,
        dailyLimit: 1000,
        emailsSentToday: 0,
        emailsRemainingToday: 1000 - recipients.length,
        skippedRecipients: [],
        invalidRecipients: [],
      },
    };
  }

  let permissions: unknown = [];
  try {
    permissions = (JSON.parse(params.permissions ?? '{}') as { permissions?: unknown }).permissions ?? [];
  } catch {
    throw new HttpError(400, 'permissions must be valid JSON.');
  }
  return { code: 20, status: 'OK', simulated: true, data: { permissions } };
}

function readParams(value: unknown): Record<string, string> {
  if (value === undefined) return {};
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new HttpError(400, 'params must be an object.');

  const entries = Object.entries(value as Record<string, unknown>);
  if (entries.length > 40) throw new HttpError(400, 'Too many params.');

  const params: Record<string, string> = {};
  for (const [key, raw] of entries) {
    if (typeof raw !== 'string' || raw.length > 20000) throw new HttpError(400, `Invalid value for ${key}.`);
    if (key === 'apiKey' || key === 'signature' || key === 'action') continue;
    params[key] = raw;
  }
  return params;
}

async function limitWrites(env: Env, request: Request) {
  const key = request.headers.get('cf-connecting-ip') ?? 'unknown';
  const { success } = await env.WRITE_LIMITER.limit({ key });
  if (!success) throw new HttpError(429, 'Too many changes in a short time. Wait a minute and try again.');
}

async function handleAction(request: Request, env: Env, creds: Creds, sessionId: string | null, isDemo: boolean) {
  const body = (await request.json()) as { action?: unknown; params?: unknown };
  const action = typeof body.action === 'string' ? body.action : '';
  const spec = ACTIONS[action];

  if (!spec) throw new HttpError(400, 'Action not allowed.');

  const params = readParams(body.params);

  // Visitor's own keys: their account, their rules. Run everything for real.
  if (!isDemo) return callApi(action, params, creds, spec.method);

  if (!sessionId) throw new HttpError(400, 'Missing demo session.');
  const sid = sessionId;
  const hash = params.collectionHash;

  if (hash && action !== 'collection.getList') {
    const visible = baseHashes(env).has(hash) || (await ownsUpload(env, sid, hash));
    if (!visible) throw new HttpError(404, 'Publication not found.');
    if (spec.access === 'own' && !(await ownsUpload(env, sid, hash))) {
      throw new HttpError(403, 'Upload your own PDF to try this. The sample flipbooks are read-only.');
    }
  }

  if (spec.access === 'simulate') return simulate(action, params);

  if (spec.access === 'own' || spec.access === 'create') await limitWrites(env, request);
  // Folders outlive the auto-deleted flipbook, so demo creates always land in the account root.
  if (spec.access === 'create') delete params.folder;

  const data = await callApi(action, params, creds, spec.method);

  if (action === 'collection.getList' && Array.isArray(data?.data?.collections)) {
    const visible = new Set([...baseHashes(env), ...(await sessionHashes(env, sid))]);
    data.data.collections = data.data.collections.filter((item: { collectionHash?: string }) =>
      visible.has(String(item.collectionHash ?? '')),
    );
    data.data.collectionsCount = data.data.collections.length;
  }

  if (spec.access === 'create' && typeof data?.data?.collectionHash === 'string') {
    await trackUpload(env, sid, data.data.collectionHash, params.title ?? 'From template');
  }

  return data;
}

async function handleUpload(request: Request, env: Env, creds: Creds, sessionId: string | null, isDemo: boolean) {
  if (isDemo && !sessionId) throw new HttpError(400, 'Missing demo session.');
  if (isDemo) await limitWrites(env, request);

  const upload = await readUploadForm(await request.formData(), isDemo);
  const data = await callUploadApi(upload, creds);

  // Only demo-account uploads are temporary. Uploads made with the visitor's own keys stay in their account.
  if (isDemo) {
    const title = typeof data?.data?.collectionTitle === 'string' ? data.data.collectionTitle : upload.file?.name ?? 'Upload';
    await trackUpload(env, sessionId as string, data.data.collectionHash, title);
  }

  return data;
}

// ---------- Sales: client logos (behind Cloudflare Access, Flipsnack Google sign-in) ----------

const LOGO_PREFIX = 'logo:';
const MAX_LOGO_BYTES = 500 * 1024;
const LOGO_TYPES = ['image/png', 'image/jpeg', 'image/svg+xml', 'image/webp'];
let jwks: ReturnType<typeof createRemoteJWKSet> | undefined;

// Same check as the Catalogy /admin worker: identity only from the signed Access token.
async function salesEmail(request: Request, env: Env): Promise<string> {
  const host = new URL(request.url).hostname;
  if (env.DEV_BYPASS_EMAIL && (host === 'localhost' || host === '127.0.0.1')) return env.DEV_BYPASS_EMAIL;
  if (!env.ACCESS_TEAM_DOMAIN || !env.ACCESS_AUD) throw new HttpError(503, 'Sign-in is not set up yet.');
  const token = request.headers.get('Cf-Access-Jwt-Assertion') ?? /CF_Authorization=([^;]+)/.exec(request.headers.get('Cookie') ?? '')?.[1];
  if (!token) throw new HttpError(401, 'Sign in with your Flipsnack email.');
  const issuer = `https://${env.ACCESS_TEAM_DOMAIN}`;
  jwks ??= createRemoteJWKSet(new URL(`${issuer}/cdn-cgi/access/certs`));
  try {
    const { payload } = await jwtVerify(token, jwks, { issuer, audience: env.ACCESS_AUD });
    if (typeof payload.email === 'string' && payload.email.endsWith('@flipsnack.com')) return payload.email;
  } catch {
    // Falls through to the refusal below.
  }
  throw new HttpError(401, 'Sign in with your Flipsnack email.');
}

async function saveLogo(request: Request, env: Env, origin: string) {
  await salesEmail(request, env);
  const type = (request.headers.get('Content-Type') ?? '').split(';')[0];
  if (!LOGO_TYPES.includes(type)) throw new HttpError(400, 'Use a PNG, JPG, SVG or WebP logo.');
  const body = await request.arrayBuffer();
  if (!body.byteLength || body.byteLength > MAX_LOGO_BYTES) throw new HttpError(400, 'Use a logo under 500 KB.');
  const id = crypto.randomUUID();
  await env.flipbooks.put(`${LOGO_PREFIX}${id}`, body, { metadata: { type } });
  return { url: `${origin}/api/logo/${id}` };
}

async function serveLogo(env: Env, id: string): Promise<Response> {
  const { value, metadata } = await env.flipbooks.getWithMetadata<{ type: string }>(`${LOGO_PREFIX}${id}`, 'arrayBuffer');
  if (!value || !metadata) return new Response('Not found.', { status: 404 });
  return new Response(value, {
    headers: {
      'Content-Type': metadata.type,
      'Cache-Control': 'public, max-age=86400',
      // SVG logos can hold scripts: never let them run.
      'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'",
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    const userApiKey = request.headers.get('x-user-api-key');
    const userApiSecret = request.headers.get('x-user-api-secret');
    const hasUserKeys = Boolean(userApiKey && userApiSecret);
    const creds: Creds = hasUserKeys
      ? { apiKey: userApiKey as string, apiSecret: userApiSecret as string }
      : demoCreds(env);

    const rawSession = request.headers.get('x-demo-session');
    const sessionId = rawSession && SESSION_RE.test(rawSession) ? rawSession : null;

    try {
      if (request.method === 'GET' && url.pathname === '/api/sales/me') {
        return Response.json({ email: await salesEmail(request, env) });
      }
      if (request.method === 'POST' && url.pathname === '/api/sales/logo') {
        return Response.json(await saveLogo(request, env, url.origin));
      }
      const logo = /^\/api\/logo\/([0-9a-f-]{36})$/.exec(url.pathname);
      if (request.method === 'GET' && logo) return serveLogo(env, logo[1]);

      if (request.method === 'POST' && url.pathname === '/api/flipsnack') {
        return Response.json(await handleAction(request, env, creds, sessionId, !hasUserKeys));
      }

      if (request.method === 'POST' && url.pathname === '/api/upload-publication') {
        return Response.json(await handleUpload(request, env, creds, sessionId, !hasUserKeys));
      }

      // Sent with navigator.sendBeacon when the tab closes or reloads, so no custom headers.
      if (request.method === 'POST' && url.pathname === '/api/cleanup-session') {
        const body = JSON.parse((await request.text()) || '{}') as { sessionId?: unknown };
        if (typeof body.sessionId === 'string' && SESSION_RE.test(body.sessionId)) {
          await cleanupSession(env, body.sessionId);
        }
        return Response.json({ ok: true });
      }

      if (request.method === 'POST' && url.pathname === '/api/delete-publication') {
        const body = (await request.json()) as { collectionHash?: unknown };
        const hash = typeof body.collectionHash === 'string' ? body.collectionHash : '';

        if (!sessionId || !hash || !(await ownsUpload(env, sessionId, hash))) {
          throw new HttpError(403, 'Only your own demo uploads can be deleted here.');
        }

        await deleteUpload(env, hash);
        return Response.json({ ok: true });
      }

      return Response.json({ error: 'Not found.' }, { status: 404 });
    } catch (error) {
      const status = error instanceof HttpError ? error.status : 500;
      return Response.json(
        { error: error instanceof Error ? error.message : 'Unknown error' },
        { status },
      );
    }
  },

  async scheduled(_controller: ScheduledController, env: Env): Promise<void> {
    await cleanupExpiredUploads(env);
  },
};
