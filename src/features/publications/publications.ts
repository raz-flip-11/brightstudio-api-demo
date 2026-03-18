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
  avgTimeSpent: number;
  clicks: number;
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
    totalViews?: number | string;
    timeSpent?: number | string;
    totalClicks?: number | string;
  };
};

type UploadResponse = {
  code?: number;
  status?: string;
  data?: {
    collectionHash?: string;
    collectionTitle?: string;
  };
  error?: string;
};

type TempHashesResponse = {
  hashes?: string[];
};

type DeleteResponse = {
  ok?: boolean;
  error?: string;
};

async function requestJson<T>(action: string, params: Record<string, string>): Promise<T> {
  const response = await fetch('/api/flipsnack', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, params }),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      typeof data?.error === 'string'
        ? data.error
        : typeof data?.status === 'string'
          ? data.status
          : 'Request failed.',
    );
  }

  return data as T;
}

function mapCollection(item: FlipsnackCollection, index: number): Publication {
  const status = item.collectionStatus ?? '';
  return {
    id: String(item.collectionHash ?? index),
    title: item.collectionTitle ?? 'Untitled publication',
    collectionHash: item.collectionHash ?? '',
    directLink: item.directLink ?? '',
    description: item.collectionDescription ?? 'Interactive publication',
    thumbnailUrl: item.coverImage || 'https://placehold.co/500x700/e2e8f0/475569?text=Publication',
    createdDate: item.createdDate ?? '',
    status,
    isProcessing: status.toLowerCase() === 'processing',
    isTemporary: false,
  };
}

export async function getPublications(query: string) {
  const params = {
    from: '0',
    to: '24',
    ...(query.trim() ? { query: query.trim() } : {}),
  };
  const data = await requestJson<FlipsnackListResponse>('collection.getList', params);
  return (data.data?.collections ?? []).map(mapCollection);
}

export async function getTemporaryPublicationHashes() {
  const response = await fetch('/api/temp-publications');
  const data = (await response.json()) as TempHashesResponse;

  if (!response.ok) {
    throw new Error(typeof (data as { error?: unknown }).error === 'string' ? String((data as { error?: unknown }).error) : 'Failed to load temporary publications.');
  }

  return new Set(data.hashes ?? []);
}

export function mergeTemporaryFlags(
  publications: Publication[],
  temporaryHashes: Set<string>,
): Publication[] {
  return publications.map((item) => ({
    ...item,
    isTemporary: temporaryHashes.has(item.collectionHash),
  }));
}

export async function getPublication(collectionHash: string) {
  const data = await requestJson<FlipsnackCollectionResponse>('collection.getCollection', { collectionHash });
  if (!data.data) throw new Error('Publication details not found.');
  return mapCollection(data.data, 0);
}

export async function getPublicationEmbedUrl(collectionHash: string) {
  const data = await requestJson<FlipsnackEmbedResponse>('collection.getEmbed', { collectionHash });
  const embedCode = data.data?.embedCode ?? '';
  const match = embedCode.match(/src=["']([^"']+)["']/i);
  return match?.[1] ?? '';
}

export async function getPublicationStats(collectionHash: string): Promise<PublicationStats> {
  const data = await requestJson<FlipsnackStatsResponse>('collection.getStats', { collectionHash });
  return {
    views: Number(data.data?.totalViews ?? 0),
    avgTimeSpent: Number(data.data?.timeSpent ?? 0),
    clicks: Number(data.data?.totalClicks ?? 0),
  };
}

export async function uploadPublication(file: File) {
  const formData = new FormData();
  formData.append('file', file);

  const response = await fetch('/api/upload-publication', {
    method: 'POST',
    body: formData,
  });

  const data = (await response.json()) as UploadResponse;

  if (!response.ok) {
    throw new Error(
      typeof data?.error === 'string'
        ? data.error
        : typeof data?.status === 'string'
          ? data.status
          : 'Upload failed.',
    );
  }

  return data;
}

export async function deleteTemporaryPublication(collectionHash: string) {
  const response = await fetch('/api/delete-publication', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ collectionHash }),
  });

  const data = (await response.json()) as DeleteResponse;

  if (!response.ok) {
    throw new Error(typeof data.error === 'string' ? data.error : 'Delete failed.');
  }

  return data;
}
