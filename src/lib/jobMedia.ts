// Job before/after photos and client sign-off (Mobile ID-219, 220): resize ~1600px, upload to private bucket, online-only.
import * as Crypto from 'expo-crypto';
import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';
import { uploadPhoto } from './photoUpload';
import { supabase } from './supabase';

export type JobPhotoKind = 'before' | 'after';

export type JobPhotoItem = {
  id: string;
  kind: JobPhotoKind;
  storagePath: string;
  takenAt: string;
  url: string | null;
};

export type JobSignoffItem = {
  clientName: string;
  signedAt: string;
  url: string | null;
};

const MAX_EDGE = 1600;

export function isOfflineError(err: unknown): boolean {
  const msg = String((err as { message?: string })?.message ?? err ?? '').toLowerCase();
  return msg.includes('network') || msg.includes('fetch') || msg.includes('internet') || msg.includes('timeout') || msg.includes('offline');
}

export async function loadJobMedia(jobId: string): Promise<{ photos: JobPhotoItem[]; signoff: JobSignoffItem | null }> {
  const [photosRes, signoffRes] = await Promise.all([
    supabase.from('job_photos').select('id, kind, storage_path, taken_at').eq('job_id', jobId).order('taken_at', { ascending: true }),
    supabase.from('job_signoffs').select('client_name, signature_path, signed_at').eq('job_id', jobId).maybeSingle(),
  ]);
  if (photosRes.error) throw photosRes.error;
  if (signoffRes.error) throw signoffRes.error;

  const photoRows = photosRes.data ?? [];
  const signoffRow = signoffRes.data;
  const paths = [...photoRows.map((p) => p.storage_path), ...(signoffRow ? [signoffRow.signature_path] : [])];
  const urlByPath = new Map<string, string>();
  if (paths.length > 0) {
    const { data: signed } = await supabase.storage.from('job-photos').createSignedUrls(paths, 300);
    for (const s of signed ?? []) {
      if (s.path && s.signedUrl) urlByPath.set(s.path, s.signedUrl);
    }
  }

  return {
    photos: photoRows.map((p) => ({
      id: p.id,
      kind: p.kind as JobPhotoKind,
      storagePath: p.storage_path,
      takenAt: p.taken_at,
      url: urlByPath.get(p.storage_path) ?? null,
    })),
    signoff: signoffRow
      ? {
          clientName: signoffRow.client_name,
          signedAt: signoffRow.signed_at,
          url: urlByPath.get(signoffRow.signature_path) ?? null,
        }
      : null,
  };
}

async function resizeForUpload(uri: string, width?: number, height?: number): Promise<string> {
  const actions: { resize: { width?: number; height?: number } }[] = [];
  if (width && height) {
    if (width >= height && width > MAX_EDGE) actions.push({ resize: { width: MAX_EDGE } });
    else if (height > width && height > MAX_EDGE) actions.push({ resize: { height: MAX_EDGE } });
  } else {
    actions.push({ resize: { width: MAX_EDGE } });
  }
  const res = await manipulateAsync(uri, actions, { compress: 0.78, format: SaveFormat.JPEG });
  return res.uri;
}

export async function addJobPhoto(
  jobId: string,
  kind: JobPhotoKind,
  asset: { uri: string; width?: number; height?: number },
): Promise<void> {
  const resized = await resizeForUpload(asset.uri, asset.width, asset.height);
  const path = `${jobId}/${kind}/${Crypto.randomUUID()}.jpg`;
  await uploadPhoto('job-photos', path, resized);
  const { error } = await supabase.from('job_photos').insert({ job_id: jobId, kind, storage_path: path });
  if (error) throw error;
}

export async function saveClientSignoff(jobId: string, clientName: string, signatureUri: string): Promise<void> {
  const path = `${jobId}/signature/${Crypto.randomUUID()}.png`;
  await uploadPhoto('job-photos', path, signatureUri);
  const { error } = await supabase.from('job_signoffs').insert({
    job_id: jobId,
    client_name: clientName.trim(),
    signature_path: path,
  });
  if (error) throw error;
}
