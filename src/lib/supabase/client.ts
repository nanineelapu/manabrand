"use client";

import { createBrowserClient } from "@supabase/ssr";
import { SESSION_COOKIE_OPTIONS } from "./cookies";
import { isSupabaseConfigured, supabaseAnonKey, supabaseUrl } from "./env";

let client: ReturnType<typeof createBrowserClient> | null = null;
/** Browser client — used ONLY for file uploads straight to Storage (protected by the storage policies). */
export function browserClient() {
  if (!client) client = createBrowserClient(supabaseUrl, supabaseAnonKey, { cookieOptions: SESSION_COOKIE_OPTIONS });
  return client;
}

const MAX_BYTES = 5 * 1024 * 1024;
const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

export function validateImage(file: File): string | null {
  if (!IMAGE_TYPES.includes(file.type)) return "Use a JPG, PNG or WebP image.";
  if (file.size > MAX_BYTES) return "Images must be under 5 MB.";
  return null;
}

async function withRetry<T>(fn: () => Promise<T>, attempts = 3, delayMs = 800): Promise<T> {
  for (let i = 0; i < attempts; i++) {
    try { return await fn(); }
    catch (e) {
      if (i === attempts - 1) throw e;
      await new Promise((r) => setTimeout(r, delayMs * (i + 1)));
    }
  }
  throw new Error("Upload failed after retries.");
}

/**
 * Phone photos are 3-8 MB and 4000+ px wide. Before uploading, scale a big photo down to 1600 px on its longest side and re-compress it
 * (same file type, so the file name stays right). The shop never shows it larger than that, and every shopper downloads far less.
 * If anything about this fails, or the result is not smaller, the original is uploaded unchanged.
 */
export async function shrinkImage(file: File, maxEdge = 1600, quality = 0.82): Promise<File> {
  try {
    if (typeof createImageBitmap !== "function" || !["image/jpeg", "image/webp", "image/png"].includes(file.type)) return file;
    if (file.size < 250 * 1024) return file;   // already small
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, maxEdge / Math.max(bmp.width, bmp.height));
    const w = Math.round(bmp.width * scale), h = Math.round(bmp.height * scale);
    const canvas = document.createElement("canvas"); canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext("2d"); if (!ctx) return file;
    ctx.drawImage(bmp, 0, 0, w, h); bmp.close?.();
    const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, file.type, quality));
    return blob && blob.size < file.size ? new File([blob], file.name, { type: file.type, lastModified: Date.now() }) : file;
  } catch { return file; }
}

/** Uploads to a public bucket and returns the public URL. `path` MUST start with the seller's id folder. */
export async function uploadPublicImage(bucket: "product-images" | "seller-assets" | "banners", path: string, file: File): Promise<string> {
  if (!isSupabaseConfigured()) throw new Error("Storage is not connected.");
  const bad = validateImage(file); if (bad) throw new Error(bad);
  const supabase = browserClient();
  const small = await shrinkImage(file);
  return withRetry(async () => {
    const { error } = await supabase.storage.from(bucket).upload(path, small, { contentType: small.type, upsert: true, cacheControl: "31536000" });   // file names are unique ids, so browsers and the CDN may keep a photo for a year
    if (error) throw new Error(error.message);
    return supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl;
  });
}

/** Private KYC upload (PDF or image, up to 10 MB). Returns the storage path to record. */
export async function uploadKyc(path: string, file: File): Promise<string> {
  if (!["image/jpeg", "image/png", "application/pdf"].includes(file.type)) throw new Error("Use a PDF, JPG or PNG.");
  if (file.size > 10 * 1024 * 1024) throw new Error("Files must be under 10 MB.");
  const { error } = await browserClient().storage.from("seller-kyc").upload(path, file, { contentType: file.type, upsert: false });
  if (error) throw new Error(error.message);
  return path;
}

export const fileExt = (f: File) => (f.type === "image/png" ? "png" : f.type === "image/webp" ? "webp" : f.type === "application/pdf" ? "pdf" : "jpg");
