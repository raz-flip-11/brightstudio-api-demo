import { logApiCall } from '../../shared/apiLog';

export type Publication = {
  id: string;
  title: string;
  collectionHash: string;
  directLink: string;
  description: string;
  thumbnailUrl: string;
  createdDate: string;
  status: string;
  isProcessing: boolean;
  isTemporary: boolean;
};

export type PublicationStats = {
  views: number;
  impressions: number;
  avgTimeSpent: number;
  clicks: number;
  downloads: number;
};

/** collection.create options, named exactly as the API names them. Empty strings mean "use Flipsnack's default". */
export type UploadOptions = {
  title: string;
  description: string;
  folder: string;
  collectionStatus: 'public' | 'unlisted' | 'private' | 'editable';
  // Player
  layoutStyle: '' | 'smartView' | 'singlePage' | 'doublePage';
  pageTransition: '' | 'flip' | 'slide' | 'scroll';
  mobilePageTransition: '' | 'flip' | 'slide' | 'scroll';
  playerSkin: '' | 'default' | 'classic';
  playerAccentColor: string;
  tooltipsLanguage: string;
  collectionWidth: string;
  collectionHeight: string;
  showControls: boolean;
  navigationArrows: boolean;
  enableThumbView: boolean;
  enableToc: boolean;
  startWithTOCOpen: boolean;
  showPageShadows: boolean;
  singlePageView: boolean;
  rightToLeftOrientation: boolean;
  autoFlip: boolean;
  autoFlipDelay: string;
  enableRemoteControl: boolean;
  // Reader options
  enableDownload: boolean;
  enablePrint: boolean;
  enableSearch: boolean;
  enableFullScreen: boolean;
  enableShareOptions: boolean;
  shareLink: boolean;
  // Branding
  background: 'color' | 'transparent' | 'image';
  color: string;
  backgroundScaleType: 'scaleCrop' | 'center' | 'tile';
  logoUrl: string;
  backgroundAudioEnabled: boolean;
  backgroundAudioLoop: boolean;
  backgroundAudioAutoplay: boolean;
  // Tracking
  googleAnalyticsID: string;
  allowIPAnonymization: boolean;
  googleTagManagerID: string;
};

/** Optional files sent with the upload. */
export type UploadAssets = { logoImage?: File; backgroundImage?: File; backgroundAudio?: File };

/** What to convert: a local PDF/JPG, or a link Flipsnack downloads it from. */
export type UploadSource = { kind: 'file'; file: File } | { kind: 'url'; url: string };

export type ApiCredentials = {
  apiKey: string;
  apiSecret: string;
};

export const PLACEHOLDER_PUBLICATION = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='500' height='700' viewBox='0 0 500 700'%3E%3Crect width='500' height='700' fill='%23f1f5f9'/%3E%3Ctext x='50%25' y='50%25' font-family='sans-serif' font-size='22' fill='%2394a3b8' text-anchor='middle' dy='.3em'%3EPublication%3C/text%3E%3C/svg%3E";
export const PLACEHOLDER_PROCESSING = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='500' height='700' viewBox='0 0 500 700'%3E%3Crect width='500' height='700' fill='%23f8fafc'/%3E%3Ctext x='50%25' y='50%25' font-family='sans-serif' font-size='22' fill='%2364748b' text-anchor='middle' dy='.3em'%3EProcessing...%3C/text%3E%3C/svg%3E";

export const DEFAULT_UPLOAD_OPTIONS: UploadOptions = {
  title: '',
  description: '',
  folder: '',
  collectionStatus: 'public',
  layoutStyle: '',
  pageTransition: '',
  mobilePageTransition: '',
  playerSkin: '',
  playerAccentColor: '',
  tooltipsLanguage: '',
  collectionWidth: '',
  collectionHeight: '',
  showControls: true,
  navigationArrows: true,
  enableThumbView: true,
  enableToc: false,
  startWithTOCOpen: false,
  showPageShadows: true,
  singlePageView: false,
  rightToLeftOrientation: false,
  autoFlip: false,
  autoFlipDelay: '6',
  enableRemoteControl: false,
  enableDownload: true,
  enablePrint: true,
  enableSearch: true,
  enableFullScreen: true,
  enableShareOptions: true,
  shareLink: true,
  background: 'color',
  color: '',
  backgroundScaleType: 'scaleCrop',
  logoUrl: '',
  backgroundAudioEnabled: true,
  backgroundAudioLoop: false,
  backgroundAudioAutoplay: false,
  googleAnalyticsID: '',
  allowIPAnonymization: false,
  googleTagManagerID: '',
};

type FlipsnackCollection = {
  collectionHash?: string;
  collectionTitle?: string;
  collectionDescription?: string;
  directLink?: string;
  coverImage?: string;
  createdDate?: string;
  collectionStatus?: string;
};

type FlipsnackListResponse = {
  code: number;
  status: string;
  data?: {
    collections?: FlipsnackCollection[];
  };
};

type FlipsnackCollectionResponse = {
  code: number;
  status: string;
  data?: FlipsnackCollection;
};

type FlipsnackEmbedResponse = {
  code: number;
  status: string;
  data?: {
    embedCode?: string;
  };
};

type FlipsnackStatsResponse = {
  code: number;
  status: string;
  data?: {
    impressions?: number | string;
    views?: number | string;
    time_spent?: number | string;
    downloads?: number | string;
    pages?: Array<{
      clicks?: number | string;
    }>;
  };
};

type UploadResponse = {
  code?: number;
  status?: string;
  data?: {
    collectionHash?: string;
    collectionTitle?: string;
    collectionDescription?: string;
    collectionStatus?: string;
    coverImage?: string;
    directLink?: string;
    createdDate?: string;
  };
  error?: string;
};

type DeleteResponse = {
  ok?: boolean;
  error?: string;
};

// One id per page load. A reload starts a clean demo, and the old session's uploads are deleted.
export const SESSION_ID = crypto.randomUUID();

function authHeaders(credentials?: ApiCredentials): Record<string, string> {
  const headers: Record<string, string> = { 'X-Demo-Session': SESSION_ID };
  if (credentials?.apiKey && credentials?.apiSecret) {
    headers['X-User-Api-Key'] = credentials.apiKey;
    headers['X-User-Api-Secret'] = credentials.apiSecret;
  }
  return headers;
}

function errorText(data: any, fallback: string): string {
  if (typeof data?.error === 'string') return data.error;
  const errors = data?.data?.errors;
  if (Array.isArray(errors) && errors.length) return errors.join(' ');
  if (typeof data?.status === 'string' && data.status !== 'OK') return data.status;
  return fallback;
}

async function send<T>(
  logAction: string,
  logParams: Record<string, string>,
  path: string,
  init: RequestInit,
): Promise<T> {
  const started = performance.now();
  const response = await fetch(path, init);
  const data = await response.json().catch(() => ({ error: `HTTP ${response.status}` }));

  logApiCall({
    action: logAction,
    params: logParams,
    status: response.status,
    ms: Math.round(performance.now() - started),
    simulated: Boolean(data?.simulated),
    response: data,
  });

  // Flipsnack answers HTTP 200 with its own error codes, so check both.
  if (!response.ok || (typeof data?.code === 'number' && data.code !== 20)) {
    throw new Error(errorText(data, 'Request failed.'));
  }

  return data as T;
}

export async function requestJson<T>(
  action: string,
  params: Record<string, string>,
  credentials?: ApiCredentials,
): Promise<T> {
  return send<T>(action, params, '/api/flipsnack', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders(credentials) },
    body: JSON.stringify({ action, params }),
  });
}

/** Best effort: deletes this page's demo uploads when the tab closes or reloads. */
export function cleanupSessionOnLeave() {
  navigator.sendBeacon('/api/cleanup-session', JSON.stringify({ sessionId: SESSION_ID }));
}

function mapCollection(item: FlipsnackCollection, index: number): Publication {
  const status = item.collectionStatus ?? '';

  return {
    id: String(item.collectionHash ?? index),
    title: item.collectionTitle ?? 'Untitled publication',
    collectionHash: item.collectionHash ?? '',
    directLink: item.directLink ?? '',
    description: item.collectionDescription ?? '',
    thumbnailUrl: item.coverImage || PLACEHOLDER_PUBLICATION,
    createdDate: item.createdDate ?? '',
    status,
    isProcessing: status.toLowerCase() === 'processing',
    isTemporary: false,
  };
}

export async function getPublications(query: string, credentials?: ApiCredentials) {
  const params = {
    from: '0',
    to: '100',
    ...(query.trim() ? { query: query.trim() } : {}),
  };

  const data = await requestJson<FlipsnackListResponse>('collection.getList', params, credentials);
  return (data.data?.collections ?? []).map(mapCollection);
}

export async function getPublication(collectionHash: string, credentials?: ApiCredentials) {
  const data = await requestJson<FlipsnackCollectionResponse>(
    'collection.getCollection', 
    { collectionHash }, 
    credentials
  );
  if (!data.data) {
    throw new Error('Publication details not found.');
  }
  return mapCollection(data.data, 0);
}

export async function getPublicationEmbedUrl(collectionHash: string, credentials?: ApiCredentials) {
  const data = await requestJson<FlipsnackEmbedResponse>(
    'collection.getEmbed', 
    { collectionHash }, 
    credentials
  );
  const embedCode = data.data?.embedCode ?? '';
  const match = embedCode.match(/src=["']([^"']+)["']/i);
  return match?.[1] ?? '';
}

export async function getPublicationStats(collectionHash: string, credentials?: ApiCredentials): Promise<PublicationStats> {
  const data = await requestJson<FlipsnackStatsResponse>(
    'collection.getStats', 
    {
      collectionHash,
      includePageStats: 'true',
    },
    credentials
  );

  const views = Number(data.data?.views ?? 0);
  const impressions = Number(data.data?.impressions ?? 0);
  const totalTimeSpent = Number(data.data?.time_spent ?? 0);
  const downloads = Number(data.data?.downloads ?? 0);

  const clicks = (data.data?.pages ?? []).reduce(
    (sum, page) => sum + Number(page.clicks ?? 0),
    0,
  );

  return {
    views,
    impressions,
    avgTimeSpent: views > 0 ? Math.round(totalTimeSpent / views) : 0,
    clicks,
    downloads,
  };
}

export async function uploadPublication(
  source: UploadSource,
  options: UploadOptions,
  assets: UploadAssets,
  credentials?: ApiCredentials,
) {
  const formData = new FormData();
  if (source.kind === 'file') formData.append('file', source.file);
  else formData.append('fileUrl', source.url.trim());

  const logParams: Record<string, string> = source.kind === 'file' ? { file: source.file.name } : { fileUrl: source.url.trim() };
  for (const [key, value] of Object.entries(options)) {
    const text = typeof value === 'boolean' ? String(value) : value.trim();
    if (!text) continue;
    // Background settings only matter for the background type that uses them.
    if (key === 'color' && options.background !== 'color') continue;
    if (key === 'backgroundScaleType' && options.background !== 'image') continue;
    if (key === 'autoFlipDelay' && !options.autoFlip) continue;
    formData.append(key, text);
    logParams[key] = text;
  }
  for (const [key, file] of Object.entries(assets)) {
    if (!file) continue;
    formData.append(key, file);
    logParams[key] = file.name;
  }

  return send<UploadResponse>('collection.create', logParams, '/api/upload-publication', {
    method: 'POST',
    headers: authHeaders(credentials),
    body: formData,
  });
}

export async function deleteTemporaryPublication(collectionHash: string, credentials?: ApiCredentials) {
  return send<DeleteResponse>('collection.deleteCollection', { collectionHash }, '/api/delete-publication', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders(credentials) },
    body: JSON.stringify({ collectionHash }),
  });
}
export type CustomizeOptions = {
  title: string;
  description: string;
  collectionStatus: 'public' | 'unlisted' | 'private';
  playerAccentColor: string;
  pageTransition: 'flip' | 'slide' | 'scroll';
  layoutStyle: 'smartView' | 'singlePage' | 'doublePage';
  autoFlip: boolean;
};

/** Sends only the fields passed in, so settings the visitor didn't touch keep their current values. */
export async function updatePublication(collectionHash: string, changes: Partial<CustomizeOptions>, credentials?: ApiCredentials) {
  const params: Record<string, string> = { collectionHash };
  for (const [key, value] of Object.entries(changes)) params[key] = String(value).trim();

  const data = await requestJson<FlipsnackCollectionResponse>('collection.update', params, credentials);
  return data.data ? mapCollection(data.data, 0) : null;
}

export type Permission = { type: 'teammate' | 'sso' | 'otp'; email?: string; group?: string };

type PermissionsResponse = { simulated?: boolean; data?: { permissions?: Permission[] } };

export async function getPermissions(collectionHash: string, credentials?: ApiCredentials) {
  const data = await requestJson<PermissionsResponse>('collection.getPermissions', { collectionHash }, credentials);
  return data.data?.permissions ?? [];
}

export async function setPermissions(collectionHash: string, permissions: Permission[], credentials?: ApiCredentials) {
  const data = await requestJson<PermissionsResponse>(
    'collection.setPermissions',
    { collectionHash, permissions: JSON.stringify({ permissions }) },
    credentials,
  );
  return { permissions: data.data?.permissions ?? [], simulated: Boolean(data.simulated) };
}

export type EmailDraft = { recipients: string; subject: string; title: string; message: string; ctaLabel: string };

type EmailResponse = {
  simulated?: boolean;
  data?: { emailsQueued?: number; emailsRemainingToday?: number; invalidRecipients?: string[] };
};

export async function sendPublicationEmail(collectionHash: string, draft: EmailDraft, credentials?: ApiCredentials) {
  const data = await requestJson<EmailResponse>(
    'collection.sendEmail',
    { collectionHash, ...draft },
    credentials,
  );
  return { ...data.data, simulated: Boolean(data.simulated) };
}

type DownloadResponse = { data?: { status?: string; resourceUrl?: string } };

/** Starts the HTML package build and polls until Flipsnack returns the zip link (valid for one minute). */
export async function downloadHtmlPackage(collectionHash: string, credentials?: ApiCredentials) {
  for (let attempt = 0; attempt < 30; attempt += 1) {
    const data = await requestJson<DownloadResponse>('collection.downloadHTML', { collectionHash }, credentials);
    const status = data.data?.status ?? '';

    if (status === 'COMPLETE' && data.data?.resourceUrl) return data.data.resourceUrl;
    if (status === 'FAILED') throw new Error('Flipsnack could not build the HTML package.');

    await new Promise((resolve) => window.setTimeout(resolve, 3000));
  }
  throw new Error('The HTML package is taking too long. Try again in a minute.');
}

export type TemplateSection = {
  sectionType: 'static';
  templates: Array<{ templateHash: string; templatePages?: number[] }>;
  elements: Array<{ name: string; value: string }>;
};

export async function createFromTemplate(title: string, sections: TemplateSection[], credentials?: ApiCredentials) {
  const data = await requestJson<{ data?: { collectionHash?: string } }>(
    'collection.createFromTemplate',
    { title: title.trim(), sections: JSON.stringify(sections) },
    credentials,
  );
  const collectionHash = data.data?.collectionHash;
  if (!collectionHash) throw new Error('Flipsnack did not return a collection hash.');
  return collectionHash;
}
