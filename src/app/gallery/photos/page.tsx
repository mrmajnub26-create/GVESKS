"use client";

import React, { useState } from "react";
import { X } from "lucide-react";
import { useAppStore } from "@/lib/store";
import { PublicShell } from "@/components/site/PublicShell";
import { PageHero } from "@/components/site/PageHero";
import type { GalleryItem } from "@/types/database";

export default function PhotoGalleryPage() {
  const { state } = useAppStore();
  const [category, setCategory] = useState<string>("all");
  const [lightbox, setLightbox] = useState<GalleryItem | null>(null);

  const publishedAlbums = state.albums.filter((a) => a.is_published);
  const photos = state.galleryItems.filter((item) => {
    if (!item.is_published || item.media_type !== "photo") return false;
    if (category === "all") return true;
    const album = publishedAlbums.find((a) => a.id === item.album_id);
    return album?.category === category;
  });

  return (
    <PublicShell>
      <PageHero
        title="Photo Gallery"
        subtitle="Browse photographs from events, training programs, and community activities."
        breadcrumb={[{ label: "Photo Gallery" }]}
      />
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <div className="mb-8 flex flex-wrap gap-2">
          {[
            { id: "all", label: "All Albums" },
            { id: "training", label: "Training Programs" },
            { id: "events", label: "Events" },
            { id: "activities", label: "Activities" },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setCategory(tab.id)}
              className={`rounded-full px-4 py-2 text-sm font-semibold transition-colors ${
                category === tab.id
                  ? "bg-navy-900 text-white"
                  : "border border-border-subtle bg-white text-ink-700 hover:bg-surface-subtle"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {photos.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setLightbox(item)}
              className="surface-card rounded-2xl overflow-hidden text-left group"
            >
              <div className="overflow-hidden">
                <img
                  src={item.media_url}
                  alt={item.caption || "Gallery photo"}
                  className="h-64 w-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
              </div>
              <p className="p-4 text-sm text-ink-700">{item.caption || "Organization activity"}</p>
            </button>
          ))}
        </div>

        {lightbox && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4"
            onClick={() => setLightbox(null)}
          >
            <div className="relative max-w-4xl w-full" onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                onClick={() => setLightbox(null)}
                aria-label="Close lightbox"
                className="absolute -top-11 right-0 rounded-full bg-white/15 p-2 text-white hover:bg-white/25"
              >
                <X className="h-5 w-5" />
              </button>
              <img
                src={lightbox.media_url}
                alt={lightbox.caption || "Expanded photo"}
                className="max-h-[80vh] w-full rounded-xl object-contain bg-black"
              />
              {lightbox.caption && (
                <p className="mt-3 text-center text-sm text-white/90">{lightbox.caption}</p>
              )}
            </div>
          </div>
        )}
      </section>
    </PublicShell>
  );
}
