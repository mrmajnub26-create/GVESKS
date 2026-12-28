"use client";

import React from "react";
import Link from "next/link";
import { Video } from "lucide-react";
import { useAppStore } from "@/lib/store";
import { extractYouTubeEmbedUrl } from "@/lib/validation";
import { PublicShell } from "@/components/site/PublicShell";
import { PageHero } from "@/components/site/PageHero";

export default function VideoGalleryPage() {
  const { state } = useAppStore();
  const videos = state.galleryItems.filter(
    (g) => g.is_published && (g.media_type === "video_file" || g.media_type === "video_link")
  );

  return (
    <PublicShell>
      <PageHero
        title="Video Gallery"
        subtitle="Watch highlights from workshops, community programs, and educational activities."
        breadcrumb={[{ label: "Video Gallery" }]}
      />
      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        {videos.length === 0 ? (
          <div className="surface-card rounded-2xl p-10 text-center">
            <Video className="mx-auto h-10 w-10 text-gold-600" />
            <h2 className="mt-3 font-display text-2xl font-bold text-navy-900">No Videos Added Yet</h2>
            <p className="mt-2 text-sm text-ink-500">
              Add video files or YouTube links from{" "}
              <Link href="/admin" className="font-semibold text-navy-800 underline">
                Admin Dashboard → Gallery Management
              </Link>
              .
            </p>
          </div>
        ) : (
          <div className="grid gap-6 md:grid-cols-2">
            {videos.map((v) => {
              const yt = extractYouTubeEmbedUrl(v.media_url);
              return (
                <article key={v.id} className="surface-card rounded-2xl overflow-hidden">
                  {yt ? (
                    <iframe
                      src={yt}
                      title={v.caption || "Video"}
                      className="aspect-video w-full"
                      allowFullScreen
                    />
                  ) : (
                    <video src={v.media_url} controls className="aspect-video w-full bg-black" />
                  )}
                  <p className="p-4 text-sm text-ink-700 font-medium">{v.caption || "Video highlight"}</p>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </PublicShell>
  );
}
