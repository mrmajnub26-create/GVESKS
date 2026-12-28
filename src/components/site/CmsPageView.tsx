"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, Phone } from "lucide-react";
import { useAppStore } from "@/lib/store";
import { PublicShell } from "@/components/site/PublicShell";
import { PageHero } from "@/components/site/PageHero";

interface CmsPageViewProps {
  slug: string;
  fallbackTitle: string;
}

export function CmsPageView({ slug, fallbackTitle }: CmsPageViewProps) {
  const { state } = useAppStore();
  const page = state.pages.find((p) => p.slug === slug);
  const { settings } = state;

  return (
    <PublicShell>
      <PageHero
        title={page?.title || fallbackTitle}
        subtitle={page?.subtitle}
        imageUrl={page?.hero_image_url}
        breadcrumb={[{ label: page?.title || fallbackTitle }]}
      />

      <section className="mx-auto max-w-5xl px-4 py-14 sm:px-6 lg:py-16">
        <div className="space-y-8">
          {(page?.sections ?? []).map((section, idx) => (
            <article key={idx} className="surface-card rounded-2xl p-6 sm:p-8">
              <div className="flex items-center gap-3 mb-3">
                <span className="h-6 w-1 rounded-full bg-gold-500" />
                <h2 className="font-display text-2xl font-bold text-navy-900">
                  {section.heading}
                </h2>
              </div>
              <p className="text-base leading-relaxed text-ink-700 whitespace-pre-line">
                {section.body}
              </p>
            </article>
          ))}
        </div>

        <div className="mt-12 rounded-2xl border border-gold-300/60 bg-gold-100/45 p-6 sm:p-8 flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="font-display text-xl font-bold text-navy-900">
              Need more information?
            </h3>
            <p className="mt-1 text-sm text-ink-700">
              Reach out to {settings.org_name} directly at{" "}
              <span className="font-semibold text-navy-900">{settings.phone}</span>.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <a
              href={`tel:${settings.phone}`}
              className="inline-flex items-center gap-2 rounded-lg border border-navy-900/20 bg-white px-4 py-2.5 text-sm font-semibold text-navy-900 hover:bg-surface-subtle"
            >
              <Phone className="h-4 w-4 text-gold-600" />
              Call {settings.phone}
            </a>
            <Link
              href="/admission"
              className="btn-navy inline-flex items-center gap-2 rounded-lg px-5 py-2.5 text-sm"
            >
              Online Admission <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>
    </PublicShell>
  );
}
