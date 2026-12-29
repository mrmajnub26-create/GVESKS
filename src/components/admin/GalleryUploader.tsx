"use client";

import React, { useState } from "react";
import { useAppStore } from "@/lib/store";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";

// Shrinks large phone photos before upload to save storage space.
async function shrinkPhoto(file: File): Promise<Blob> {
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85));
    return blob && blob.size < file.size ? blob : file;
  } catch {
    return file;
  }
}

export function GalleryUploader() {
  const { state, upsertGalleryItem } = useAppStore();
  const [albumId, setAlbumId] = useState("");
  const [caption, setCaption] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const handleFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.target;
    const files: File[] = input.files ? Array.from(input.files as ArrayLike<File>) : [];
    if (!files.length) return;
    const client = createBrowserSupabaseClient();
    if (!client) return setMessage("Cloud storage is not connected.");

    setBusy(true);
    const failed: string[] = [];
    let done = 0;
    for (const [index, file] of files.entries()) {
      setMessage(`Uploading ${index + 1} of ${files.length}...`);
      const isVideo = file.type.startsWith("video/");
      const body = isVideo ? file : await shrinkPhoto(file);
      const type = body.type || file.type;
      if (!["image/jpeg", "image/png", "image/webp", "video/mp4", "video/webm"].includes(type)) {
        failed.push(`${file.name}: only JPG, PNG, WEBP, MP4 or WEBM files are allowed`);
        continue;
      }
      if (body.size > 25 * 1024 * 1024) {
        failed.push(`${file.name}: larger than 25 MB`);
        continue;
      }
      const path = `gallery/${crypto.randomUUID()}.${type.split("/")[1].replace("jpeg", "jpg")}`;
      const { error } = await client.storage.from("public-media").upload(path, body, { contentType: type });
      if (error) {
        failed.push(`${file.name}: ${error.message}`);
        continue;
      }
      const url = client.storage.from("public-media").getPublicUrl(path).data.publicUrl;
      upsertGalleryItem({
        id: crypto.randomUUID(),
        album_id: albumId || state.albums[0]?.id || "",
        media_type: isVideo ? "video_file" : "photo",
        media_url: url,
        thumbnail_url: url,
        caption,
        display_order: state.galleryItems.length + index + 1,
        is_published: true,
      });
      done += 1;
    }
    setBusy(false);
    setCaption("");
    input.value = "";
    setMessage([`${done} file(s) uploaded.`, ...failed].join(" | "));
  };

  return (
    <div className="surface-card rounded-2xl p-5 space-y-3">
      <h3 className="font-semibold text-navy-900">Upload Photos / Videos</h3>
      <select className="input-field" value={albumId || state.albums[0]?.id || ""} onChange={(e) => setAlbumId(e.target.value)}>
        {state.albums.length === 0 && <option value="">No album yet</option>}
        {state.albums.map((a) => <option key={a.id} value={a.id}>{a.title}</option>)}
      </select>
      <input placeholder="Caption (optional)" className="input-field" value={caption} onChange={(e) => setCaption(e.target.value)} />
      <input type="file" multiple accept="image/jpeg,image/png,image/webp,video/mp4,video/webm" disabled={busy} onChange={handleFiles} className="input-field" />
      <p className="text-xs text-ink-500">Choose one or more files. Videos up to 25 MB.</p>
      {message && <p className="text-sm font-semibold text-navy-800">{message}</p>}
    </div>
  );
}
