"use client";

import React from "react";
import Link from "next/link";
import { Users } from "lucide-react";
import { useAppStore } from "@/lib/store";
import { PublicShell } from "@/components/site/PublicShell";
import { PageHero } from "@/components/site/PageHero";

export default function TeamPage() {
  const { state } = useAppStore();
  const members = state.team
    .filter((m) => m.is_published)
    .sort((a, b) => a.display_order - b.display_order);

  return (
    <PublicShell>
      <PageHero
        title="Our Team"
        subtitle="Meet the leadership, educators, and coordinators of Gramin Vikash Evam Samaj Kalyan Samiti Bundu."
        breadcrumb={[{ label: "Our Team" }]}
        imageUrl="/images/about-community.jpg"
      /><img src="/images/team%20group.jpeg" alt="GVESKS team" className="mx-auto mt-10 w-full max-w-5xl rounded-2xl px-4" />
      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        {members.length === 0 ? (
          <div className="surface-card rounded-2xl p-10 text-center">
            <Users className="mx-auto h-10 w-10 text-gold-600" />
            <h2 className="mt-3 font-display text-2xl font-bold text-navy-900">
              Team Profiles Ready to Add
            </h2>
            <p className="mx-auto mt-2 max-w-lg text-sm text-ink-500">
              No placeholder staff names are invented. Add verified team members, designations, photos, and bios from{" "}
              <Link href="/admin" className="font-semibold text-navy-800 underline">
                Admin Dashboard → Team & CMS
              </Link>
              .
            </p>
          </div>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {members.map((m) => (
              <article key={m.id} className="surface-card rounded-2xl overflow-hidden text-center p-6">
                <img
                  src={m.photo_url || "/images/emblem-logo.jpg"}
                  alt={m.name}
                  className="mx-auto h-28 w-28 rounded-full border-2 border-gold-300 object-cover"
                />
                <h3 className="mt-4 font-display text-xl font-bold text-navy-900">{m.name}</h3>
                <p className="text-xs font-semibold uppercase tracking-wider text-gold-700 mt-1">
                  {m.designation}
                </p>
                {m.bio ? <p className="mt-3 text-sm text-ink-500 leading-relaxed">{m.bio}</p> : null}
              </article>
            ))}
          </div>
        )}
      </section>
    </PublicShell>
  );
}
