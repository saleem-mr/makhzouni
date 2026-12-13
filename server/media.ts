import fs from "node:fs";
import path from "node:path";

// Convert a /public path (e.g. "/media/x.png") to an inline data: URL for the model.
export function toDataUrl(publicPath: string | null | undefined): string | null {
  if (!publicPath) return null;
  const abs = path.join(process.cwd(), "public", publicPath.replace(/^\//, ""));
  if (!fs.existsSync(abs)) return null;
  const buf = fs.readFileSync(abs);
  const ext = (path.extname(abs).slice(1) || "png").toLowerCase();
  const mime = ext === "jpg" ? "jpeg" : ext === "svg" ? "svg+xml" : ext;
  return `data:image/${mime};base64,${buf.toString("base64")}`;
}