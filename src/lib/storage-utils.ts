import type { SupabaseClient } from "@supabase/supabase-js";
import { validateUploadFile } from "@/lib/validation";
import {
  buildPrivateStoragePath,
  executeWithRetry,
  formatSupabaseError,
  isStoredStoragePath,
  type PrivateStorageFolder,
} from "@/lib/sync-utils";

export const PRIVATE_BUCKET = "private-documents";

async function compressImageIfNeeded(file: File): Promise<Blob> {
  if (!file.type.startsWith("image/") || typeof createImageBitmap !== "function") {
    return file;
  }
  try {
    const bitmap = await createImageBitmap(file);
    const maxDim = 1600;
    const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", 0.85)
    );
    return blob && blob.size < file.size ? blob : file;
  } catch {
    return file;
  }
}

export async function uploadPrivateDocument(
  client: SupabaseClient,
  params: {
    folder: PrivateStorageFolder;
    subFolder: string;
    file: File;
    kind: "photo" | "document";
    maxMb: number;
  }
): Promise<{ ok: true; path: string } | { ok: false; error: string }> {
  const validationError = validateUploadFile(params.file, params.kind, params.maxMb);
  if (validationError) {
    return { ok: false, error: validationError };
  }

  const uniqueId =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

  const payload = params.kind === "photo" ? await compressImageIfNeeded(params.file) : params.file;
  const contentType = payload.type || params.file.type;
  const extFromType = contentType.split("/")[1]?.replace("jpeg", "jpg") || "";
  const fileNameForPath = extFromType ? `upload.${extFromType}` : params.file.name;

  const pathResult = buildPrivateStoragePath(
    params.folder,
    params.subFolder,
    fileNameForPath,
    uniqueId
  );
  if (!pathResult.ok) {
    return pathResult;
  }

  try {
    await executeWithRetry(async () => {
      const { error } = await client.storage
        .from(PRIVATE_BUCKET)
        .upload(pathResult.path, payload, {
          contentType,
          upsert: false,
        });
      if (error) throw error;
    });
    return { ok: true, path: pathResult.path };
  } catch (err) {
    return { ok: false, error: formatSupabaseError(err) };
  }
}

export async function getPrivateDocumentSignedUrl(
  client: SupabaseClient,
  storedPath: string | null | undefined,
  expiresInSeconds = 300
): Promise<{ ok: true; url: string } | { ok: false; error: string }> {
  if (!storedPath || !storedPath.trim()) {
    return { ok: false, error: "No file attached." };
  }
  const trimmed = storedPath.trim();

  // Backward compatibility for legacy inline base64 previews or public URLs
  if (trimmed.startsWith("data:") || trimmed.startsWith("https://")) {
    return { ok: true, url: trimmed };
  }

  if (!isStoredStoragePath(trimmed)) {
    return {
      ok: false,
      error: "This older record only saved a filename (not uploaded to private storage).",
    };
  }

  try {
    const data = await executeWithRetry(async () => {
      const { data: signed, error } = await client.storage
        .from(PRIVATE_BUCKET)
        .createSignedUrl(trimmed, expiresInSeconds);
      if (error || !signed?.signedUrl) {
        throw error ?? new Error("Could not generate signed URL.");
      }
      return signed;
    });
    return { ok: true, url: data.signedUrl };
  } catch (err) {
    return { ok: false, error: formatSupabaseError(err) };
  }
}
