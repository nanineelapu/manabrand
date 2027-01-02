/**
 * Shrinks the product photos in Supabase Storage IN PLACE (same file name, same web address) so the shop downloads far less data.
 * Phone photos are ~900 KB and 2000+ px wide; the shop never shows them larger than 1600 px, and every time Vercel makes a smaller version of a photo
 * it first downloads the whole original from Supabase (that is what fills the "Cached Egress" meter).
 *
 * SAFE BY DESIGN
 *  - Without --apply it only downloads and REPORTS what it would save. It changes nothing.
 *  - With --apply it first makes a server-side COPY of every original into  backup-originals/<same path>  (nothing is lost), then uploads the small version.
 *  - It only replaces a photo when the new one is valid and at least 20% smaller. Photos already under 300 KB are left alone.
 *  - Re-running is safe: photos that already have a backup are skipped.
 *
 * Usage (from the project folder):
 *   node scripts/compress-product-images.mjs --limit 20            # report only, 20 biggest photos
 *   node scripts/compress-product-images.mjs --apply --limit 20    # really do 20
 *   node scripts/compress-product-images.mjs --apply               # do all
 * Note: downloading the originals counts as Supabase "Egress" once (about 0.7 GB for everything), so do it right after the billing cycle resets or on a paid plan.
 */
import { readFileSync } from "node:fs";
import sharp from "sharp";
import { createClient } from "@supabase/supabase-js";

const env = Object.fromEntries(readFileSync(".env.local", "utf8").split(/\r?\n/).filter((l) => l.includes("=") && !l.startsWith("#")).map((l) => { const i = l.indexOf("="); return [l.slice(0, i).trim(), l.slice(i + 1).trim().replace(/^["']|["']$/g, "")]; }));
const db = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY);
const BUCKET = "product-images", BACKUP = "backup-originals";
const APPLY = process.argv.includes("--apply");
const limitArg = process.argv.indexOf("--limit"); const LIMIT = limitArg > -1 ? Number(process.argv[limitArg + 1]) : Infinity;
const MIN_BYTES = 300 * 1024, MAX_EDGE = 1600;

async function listAll(prefix = "") {
  const out = [];
  for (let off = 0; ; off += 1000) {
    const { data, error } = await db.storage.from(BUCKET).list(prefix, { limit: 1000, offset: off });
    if (error || !data?.length) break;
    for (const it of data) {
      const path = prefix ? `${prefix}/${it.name}` : it.name;
      if (!it.metadata) out.push(...(await listAll(path))); else out.push({ path, size: it.metadata.size });
    }
    if (data.length < 1000) break;
  }
  return out;
}

const all = await listAll();
const backedUp = new Set(all.filter((f) => f.path.startsWith(BACKUP + "/")).map((f) => f.path.slice(BACKUP.length + 1)));
const todo = all.filter((f) => !f.path.startsWith(BACKUP + "/") && f.size >= MIN_BYTES && !backedUp.has(f.path)).sort((a, b) => b.size - a.size).slice(0, LIMIT);
console.log(`${all.length} files in ${BUCKET}; ${todo.length} to look at${APPLY ? " (APPLY)" : " (report only)"}`);

let before = 0, after = 0, changed = 0, skipped = 0, failed = 0;
for (const f of todo) {
  try {
    const { data: blob, error } = await db.storage.from(BUCKET).download(f.path);
    if (error || !blob) throw new Error(error?.message ?? "download failed");
    const buf = Buffer.from(await blob.arrayBuffer());
    const ext = f.path.split(".").pop().toLowerCase();
    let img = sharp(buf).rotate().resize({ width: MAX_EDGE, height: MAX_EDGE, fit: "inside", withoutEnlargement: true });
    let type;
    if (ext === "png") { img = img.png({ compressionLevel: 9 }); type = "image/png"; }
    else if (ext === "webp") { img = img.webp({ quality: 80 }); type = "image/webp"; }
    else { img = img.jpeg({ quality: 82, mozjpeg: true }); type = "image/jpeg"; }
    const out = await img.toBuffer();
    const meta = await sharp(out).metadata();
    if (!meta.width || out.length > buf.length * 0.8) { skipped++; continue; }
    before += buf.length; after += out.length;
    if (APPLY) {
      const cp = await db.storage.from(BUCKET).copy(f.path, `${BACKUP}/${f.path}`);
      if (cp.error) throw new Error("backup failed: " + cp.error.message);
      const up = await db.storage.from(BUCKET).upload(f.path, out, { contentType: type, upsert: true, cacheControl: "31536000" });
      if (up.error) throw new Error("upload failed: " + up.error.message);
    }
    changed++;
    console.log(`${APPLY ? "done " : "would"} ${f.path}  ${(buf.length / 1024).toFixed(0)} KB → ${(out.length / 1024).toFixed(0)} KB`);
  } catch (e) { failed++; console.log(`FAILED ${f.path}: ${e.message}`); }
}
console.log(`\n${changed} photo(s) ${APPLY ? "shrunk" : "could be shrunk"}: ${(before / 1048576).toFixed(0)} MB → ${(after / 1048576).toFixed(0)} MB (saves ${((before - after) / 1048576).toFixed(0)} MB) | skipped ${skipped} | failed ${failed}`);
