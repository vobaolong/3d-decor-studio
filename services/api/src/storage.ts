import { z } from "zod";
import { AppError } from "./error.js";
import { v7 as uuidv7 } from "uuid";

export const MAX_GLB_BYTES = 25 * 1024 * 1024;
export const MAX_IMAGE_BYTES = 15 * 1024 * 1024;

export const PresignedUploadSchema = z.object({
  upload_url: z.string(),
  object_key: z.string(),
  expires_in_secs: z.number(),
  public_url: z.string(),
});
export type PresignedUpload = z.infer<typeof PresignedUploadSchema>;

export interface ObjectStorage {
  presignUpload(
    objectKey: string,
    contentType: string,
    expiresInSecs: number,
  ): Promise<PresignedUpload>;
  presignDownload(objectKey: string, expiresInSecs: number): Promise<string>;
}

/** Deterministic stub storage used in local dev and automated tests when R2 credentials are absent. */
export class StubObjectStorage implements ObjectStorage {
  readonly publicBaseUrl: string;

  constructor(publicBaseUrl?: string) {
    this.publicBaseUrl =
      publicBaseUrl ??
      process.env.R2_PUBLIC_BASE_URL ??
      "https://assets.local.example";
  }

  async presignUpload(
    objectKey: string,
    contentType: string,
    expiresInSecs: number,
  ): Promise<PresignedUpload> {
    const base = this.publicBaseUrl.replace(/\/+$/, "");
    const encodedCt = contentType.replace("/", "%2F");
    return {
      upload_url: `${base}/upload/${objectKey}?contentType=${encodedCt}&expiresIn=${expiresInSecs}`,
      object_key: objectKey,
      expires_in_secs: expiresInSecs,
      public_url: `${base}/${objectKey}`,
    };
  }

  async presignDownload(
    objectKey: string,
    expiresInSecs: number,
  ): Promise<string> {
    const base = this.publicBaseUrl.replace(/\/+$/, "");
    return `${base}/${objectKey}?expiresIn=${expiresInSecs}`;
  }
}

export function validateUploadRequest(
  filename: string,
  contentType: string,
  sizeBytes: number,
): "models" | "images" {
  const lower = filename.trim().toLowerCase();
  if (
    !lower ||
    lower.includes("..") ||
    lower.includes("/") ||
    lower.includes("\\")
  ) {
    throw AppError.badRequest("Invalid filename.");
  }

  if (lower.endsWith(".glb") || lower.endsWith(".gltf")) {
    const okMime = [
      "model/gltf-binary",
      "model/gltf+json",
      "application/octet-stream",
    ].includes(contentType);
    if (!okMime) {
      throw AppError.badRequest(
        "3D model uploads must use model/gltf-binary, model/gltf+json, or application/octet-stream.",
      );
    }
    if (sizeBytes <= 0 || sizeBytes > MAX_GLB_BYTES) {
      throw AppError.badRequest(
        "3D model size must be between 1 byte and 25 MB.",
      );
    }
    return "models";
  }

  if ([".png", ".jpg", ".jpeg", ".webp"].some((ext) => lower.endsWith(ext))) {
    const okMime = ["image/png", "image/jpeg", "image/webp"].includes(
      contentType,
    );
    if (!okMime) {
      throw AppError.badRequest(
        "Image uploads must use image/png, image/jpeg, or image/webp.",
      );
    }
    if (sizeBytes <= 0 || sizeBytes > MAX_IMAGE_BYTES) {
      throw AppError.badRequest("Image size must be between 1 byte and 15 MB.");
    }
    return "images";
  }

  throw AppError.badRequest(
    "Unsupported file extension. Allowed: .glb, .gltf, .png, .jpg, .jpeg, .webp.",
  );
}

export function buildObjectKey(
  workspaceId: string,
  scope: string,
  filename: string,
): string {
  const id = uuidv7();
  const safeName = filename
    .trim()
    .split("")
    .map((ch) => {
      const isSafe = /[a-z0-9.\-_]/i.test(ch);
      return isSafe ? ch.toLowerCase() : "_";
    })
    .join("");
  return `workspaces/${workspaceId}/${scope}/${id}/${safeName}`;
}
