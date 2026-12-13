// Minimal Bluesky (AT Protocol) poster with optional image embeds.
// Free, no app review, no developer key. Credentials resolve from DB settings (UI) or BLSKY_* env vars.
import fs from "node:fs";
import path from "node:path";
import { resolveSettings } from "../config";
import { clampText, limitFor } from "../domain/platforms";

export type PostResult = { url: string; hasImage: boolean } | null;

function mimeFor(ext: string): string {
  const e = ext.toLowerCase();
  if (e === "jpg" || e === "jpeg") return "image/jpeg";
  if (e === "png") return "image/png";
  if (e === "webp") return "image/webp";
  if (e === "gif") return "image/gif";
  return "application/octet-stream";
}

/** Resolve a public path like "/uploads/x.jpg" to an absolute file on disk. */
function localFileFor(publicPath: string | null | undefined): string | null {
  if (!publicPath) return null;
  const rel = publicPath.replace(/^\//, "");
  const abs = path.join(process.cwd(), "public", rel);
  return fs.existsSync(abs) ? abs : null;
}

async function uploadBlob(PDS: string, accessJwt: string, bytes: Buffer, mime: string) {
  const res = await fetch(`${PDS}/xrpc/com.atproto.repo.uploadBlob`, {
    method: "POST",
    headers: { "Content-Type": mime, Authorization: `Bearer ${accessJwt}` },
    body: new Uint8Array(bytes),
  });
  if (!res.ok) throw new Error(`bluesky_upload_failed:${res.status}`);
  const data: any = await res.json();
  return data.blob;
}

export async function postToBluesky(text: string, imagePublicPath?: string | null, altText?: string): Promise<PostResult> {
  const s = resolveSettings();
  const handle = s.blskyHandle;
  const password = s.blskyAppPassword;
  if (!handle || !password) return null;

  const PDS = s.blskyPds || "https://bsky.social";

  const sessionRes = await fetch(`${PDS}/xrpc/com.atproto.server.createSession`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ identifier: handle, password }),
  });
  if (!sessionRes.ok) throw new Error(`bluesky_login_failed:${sessionRes.status}`);
  const session: any = await sessionRes.json();

  // Optional image embed (agent decides whether to attach one).
  let embed: any = undefined;
  let hasImage = false;
  const file = localFileFor(imagePublicPath);
  if (file) {
    try {
      const bytes = fs.readFileSync(file);
      if (bytes.length <= 950_000) {
        const mime = mimeFor(path.extname(file));
        const blob = await uploadBlob(PDS, session.accessJwt, bytes, mime);
        embed = {
          $type: "app.bsky.embed.images",
          images: [{ alt: (altText || text).slice(0, 300), image: blob }],
        };
        hasImage = true;
      }
    } catch {
      /* fall back to text-only post */
    }
  }

  const record: any = {
    $type: "app.bsky.feed.post",
    text: clampText(text, limitFor("bluesky")),
    createdAt: new Date().toISOString(),
  };
  if (embed) record.embed = embed;

  const createRes = await fetch(`${PDS}/xrpc/com.atproto.repo.createRecord`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.accessJwt}` },
    body: JSON.stringify({ repo: session.did, collection: "app.bsky.feed.post", record }),
  });
  if (!createRes.ok) throw new Error(`bluesky_post_failed:${createRes.status}`);
  const created: any = await createRes.json();

  const rkey = String(created.uri || "").split("/").pop();
  const url = `https://bsky.app/profile/${handle}/post/${rkey}`;
  return { url, hasImage };
}
