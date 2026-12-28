"use client";

import React from "react";
import Link from "next/link";
import { Newspaper } from "lucide-react";
import { useAppStore } from "@/lib/store";
import { PublicShell } from "@/components/site/PublicShell";
import { PageHero } from "@/components/site/PageHero";

export default function NewsPage() {
  const { state } = useAppStore();
  const posts = state.news
    .filter((p) => p.is_published)
    .sort((a, b) => b.published_at.localeCompare(a.published_at));

  return (
    <PublicShell>
      <PageHero
        title="Latest News and Updates"
        subtitle="Stay informed about announcements, educational drives, and organizational updates."
        breadcrumb={[{ label: "News & Updates" }]}
      />
      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        {posts.length === 0 ? (
          <div className="surface-card rounded-2xl p-10 text-center">
            <Newspaper className="mx-auto h-10 w-10 text-gold-600" />
            <h2 className="mt-3 font-display text-2xl font-bold text-navy-900">No News Updates Yet</h2>
            <p className="mt-2 text-sm text-ink-500">
              Add articles and updates from{" "}
              <Link href="/admin" className="font-semibold text-navy-800 underline">
                Admin Dashboard → News Management
              </Link>
              .
            </p>
          </div>
        ) : (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {posts.map((post) => (
              <article key={post.id} className="surface-card rounded-2xl overflow-hidden flex flex-col">
                {post.cover_image_url && (
                  <img src={post.cover_image_url} alt={post.title} className="h-48 w-full object-cover" />
                )}
                <div className="p-6 flex-1 flex flex-col">
                  <div className="flex items-center justify-between text-xs text-gold-700 font-semibold">
                    <span>{post.category || "Update"}</span>
                    <span>{post.published_at}</span>
                  </div>
                  <h2 className="mt-2 font-display text-xl font-bold text-navy-900">{post.title}</h2>
                  <p className="mt-2 text-sm text-ink-500 line-clamp-3">{post.summary || post.content}</p>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </PublicShell>
  );
}
