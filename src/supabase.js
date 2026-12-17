import { createClient } from '@supabase/supabase-js';
import { products } from './products.js';

const url = import.meta.env.VITE_SUPABASE_URL?.trim();
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim();
const publicKey = typeof key === 'string' && (key.startsWith('sb_publishable_') || (() => {
  try {
    return JSON.parse(atob(key.split('.')[1].replaceAll('-', '+').replaceAll('_', '/'))).role === 'anon';
  } catch {
    return false;
  }
})());

export const supabase = url && publicKey ? createClient(url, key, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
}) : null;

export const publicSupabase = url && publicKey ? createClient(url, key, {
  accessToken: async () => null,
}) : null;

const bundledProductPhotos = new Map(products.map(({ slug, photo, previousPhoto }) => [slug, { photo, previousPhoto }]));

export function productImageUrl(image, assetUrl, productSlug) {
  if (image?.storage_path && supabase) {
    return supabase.storage.from('product-images').getPublicUrl(image.storage_path).data.publicUrl;
  }
  const bundled = bundledProductPhotos.get(productSlug);
  if (bundled && (!image?.asset_key || image.asset_key === bundled.previousPhoto)) {
    const artwork = assetUrl(bundled.photo);
    if (artwork) return artwork;
  }
  return image?.asset_key ? assetUrl(image.asset_key) : undefined;
}

// PostgREST limits rows per request. Stable ordering lets larger catalogues load in pages.
export async function readAll(query, signal) {
  const records = [];
  for (let start = 0; ; start += 500) {
    const request = query().range(start, start + 499);
    const { data, error } = await (signal ? request.abortSignal(signal) : request);
    if (error) throw error;
    records.push(...data);
    if (data.length < 500) return records;
  }
}

export async function checked(request) {
  const { data, error } = await request;
  if (error) throw error;
  return data;
}
