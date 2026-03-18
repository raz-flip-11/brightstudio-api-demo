type Env = {
  FLIPSNACK_API_KEY: string;
  FLIPSNACK_API_SECRET: string;
  flipbooks: KVNamespace;
};

type ActionName =
  | 'collection.getList'
  | 'collection.getCollection'
  | 'collection.getEmbed'
  | 'collection.getStats'
  | 'collection.deleteCollection'
  | 'user.getStats';

type TempUploadRecord = {
  collectionHash: string;
  collectionTitle: string;
  uploadedAt: string;
  expiresAt: string;
};

const TEMP_PREFIX = 'temp-upload:';
const TEMP_TTL_SECONDS = 60 * 60 * 24;

async function signParams(params: Record<string, string>, secret: string): Promise<string> {
  const sortedKeys = Object.keys(params)
    .filter((key) => key !== 'signature' && key !== 'file')
    .sort();

  let payload = secret;
  for (const key of sortedKeys) {
    payload += key + params[key];
  }

  const bytes = new TextEncoder().encode(payload);
  const hashBuffer = await crypto.subtle.digest('MD5', bytes);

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

async function callReadApi(action: ActionName, params: Record<string, string>, env: Env) {
  const signedParams: Record<string, string> = {
    action,
    apiKey: env.FLIPSNACK_API_KEY,
    ...params,
  };

  signedParams.signature = await signParams(signedParams, env.FLIPSNACK_API_SECRET);

  const url = new URL('https://api.flipsnack.com/v1');
  Object.entries(signedParams).forEach(([key, value]) => {
    url.searchParams.set(key, value);
  });

  const response = await fetch(url.toString(), {
    method: 'GET',
    headers: { Accept: 'application/json' },
  });

  return parseJsonResponse(response);
}

async function callUploadApi(file: File, env: Env) {
  const params: Record<string, string> = {
    action: 'Upload API endpoint',
    apiKey: env.FLIPSNACK_API_KEY,
  };

  params.signature = await signParams(params, env.FLIPSNACK_API_SECRET);

  const formData = new FormData();
  Object.entries(params).forEach(([key, value]) => {
    formData.append(key, value);
  });
  formData.append('file', file, file.name);

  const response = await fetch('https://upload.flipsnack.com/v1', {
    method: 'POST',
    body: formData,
  });

  return parseJsonResponse(response);
}

function getKv(env: Env) {
  if (!env.flipbooks) {
    throw new Error('flipbooks KV binding is missing.');
  }
  return env.flipbooks;
}

async function saveTempUpload(env: Env, collectionHash: string, collectionTitle: string) {
  const kv = getKv(env);
  const uploadedAt = new Date();
  const expiresAt = new Date(uploadedAt.getTime() + TEMP_TTL_SECONDS * 1000);

  const record: TempUploadRecord = {
    collectionHash,
    collectionTitle,
    uploadedAt: uploadedAt.toISOString(),
    expiresAt: expiresAt.toISOString(),
  };

  await kv.put(`${TEMP_PREFIX}${collectionHash}`, JSON.stringify(record));
}

async function listTempHashes(env: Env) {
  const kv = getKv(env);
  const result = await kv.list({ prefix: TEMP_PREFIX });
  return result.keys.map((item) => item.name.replace(TEMP_PREFIX, ''));
}

async function deleteTrackedPublication(env: Env, collectionHash: string) {
  const kv = getKv(env);
  const key = `${TEMP_PREFIX}${collectionHash}`;
  const existing = await kv.get(key);

  if (!existing) {
    throw new Error('Only uploaded demo publications can be deleted from this app.');
  }

  await callReadApi('collection.deleteCollection', { collectionHash }, env);
  await kv.delete(key);
}

async function cleanupExpiredUploads(env: Env) {
  const kv = env.flipbooks;
  const listed = await kv.list({ prefix: TEMP_PREFIX });
  const now = Date.now();

  for (const item of listed.keys) {
    const raw = await kv.get(item.name);
    if (!raw) continue;

    try {
      const record = JSON.parse(raw) as TempUploadRecord;
      const expiresAt = new Date(record.expiresAt).getTime();

      if (Number.isFinite(expiresAt) && expiresAt <= now) {
        try {
          await callReadApi('collection.deleteCollection', { collectionHash: record.collectionHash }, env);
        } catch {
        }

        await kv.delete(item.name);
      }
    } catch {
      await kv.delete(item.name);
    }
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    try {
      if (request.method === 'POST' && url.pathname === '/api/flipsnack') {
        const body = (await request.json()) as {
          action?: ActionName;
          params?: Record<string, string>;
        };

        if (!body.action) {
          return Response.json({ error: 'Missing action.' }, { status: 400 });
        }

        const data = await callReadApi(body.action, body.params ?? {}, env);
        return Response.json(data);
      }

      if (request.method === 'GET' && url.pathname === '/api/temp-publications') {
        if (!env.flipbooks) {
          return Response.json({ error: 'KV binding "flipbooks" is missing.' }, { status: 500 });
        }

        const hashes = await listTempHashes(env);
        return Response.json({ hashes });
      }

      if (request.method === 'POST' && url.pathname === '/api/upload-publication') {
        const form = await request.formData();
        const file = form.get('file');

        if (!(file instanceof File)) {
          return Response.json({ error: 'Missing file.' }, { status: 400 });
        }

        if (file.type !== 'application/pdf') {
          return Response.json({ error: 'Only PDF files are allowed.' }, { status: 400 });
        }

        const data = await callUploadApi(file, env);

        const collectionHash =
          typeof data?.data?.collectionHash === 'string' ? data.data.collectionHash : '';
        const collectionTitle =
          typeof data?.data?.collectionTitle === 'string' ? data.data.collectionTitle : file.name;

        if (collectionHash) {
          await saveTempUpload(env, collectionHash, collectionTitle);
        }

        return Response.json(data);
      }

      if (request.method === 'POST' && url.pathname === '/api/delete-publication') {
        const body = (await request.json()) as { collectionHash?: string };

        if (!body.collectionHash) {
          return Response.json({ error: 'Missing collection hash.' }, { status: 400 });
        }

        await deleteTrackedPublication(env, body.collectionHash);
        return Response.json({ ok: true });
      }

      return Response.json({ error: 'Not found.' }, { status: 404 });
    } catch (error) {
      return Response.json(
        { error: error instanceof Error ? error.message : 'Unknown error' },
        { status: 500 },
      );
    }
  },

  async scheduled(_controller: ScheduledController, env: Env): Promise<void> {
    await cleanupExpiredUploads(env);
  },
};
