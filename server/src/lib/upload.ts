import { mkdir, unlink, writeFile } from "node:fs/promises";
import { basename, join } from "node:path";
import { randomUUID } from "node:crypto";
import multer from "multer";
import sharp, { type OutputInfo } from "sharp";
import { db } from "./db";
import { env } from "./env";
import { ApiError } from "./http";

const MAX_FILES = 150;
export const receiveImage = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 2 } }).single("file");

/** Decodes and re-encodes, so only pixels are kept: no metadata, scripts or trailing data. */
export async function storeImage(ownerId: string, file: Buffer, avatar: boolean) {
  if ((await db.upload.count({ where: { ownerId } })) >= MAX_FILES) throw new ApiError(400, "UPLOAD", `You have reached the limit of ${MAX_FILES} images.`);
  let out: { data: Buffer; info: OutputInfo };
  try {
    const image = sharp(file, { limitInputPixels: 40_000_000 });
    const { format } = await image.metadata();
    if (!["jpeg", "png", "webp"].includes(format ?? "")) throw new Error("format");
    out = await image
      .rotate()
      .resize(avatar ? { width: 400, height: 400, fit: "cover" } : { width: 2000, height: 2000, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 84 })
      .toBuffer({ resolveWithObject: true });
  } catch {
    throw new ApiError(400, "UPLOAD", "Use a JPG, PNG or WebP image.");
  }
  const name = `${randomUUID()}.webp`;
  await mkdir(env.UPLOAD_DIR, { recursive: true });
  await writeFile(join(env.UPLOAD_DIR, name), out.data);
  return db.upload.create({ data: { ownerId, url: `/uploads/${name}`, width: out.info.width, height: out.info.height, bytes: out.info.size } });
}

export const localFile = (url: string) => (url.startsWith("/uploads/") ? join(env.UPLOAD_DIR, basename(url)) : null);

export async function removeUserFiles(ownerId: string) {
  for (const u of await db.upload.findMany({ where: { ownerId } })) {
    const path = localFile(u.url);
    if (path) await unlink(path).catch(() => undefined);
  }
}

export async function assertOwned(ownerId: string, ids: (string | null | undefined)[]) {
  const wanted = [...new Set(ids.filter((i): i is string => !!i))];
  if (wanted.length && (await db.upload.count({ where: { ownerId, id: { in: wanted } } })) !== wanted.length)
    throw new ApiError(400, "UPLOAD", "One of the images is no longer available. Upload it again.");
}
