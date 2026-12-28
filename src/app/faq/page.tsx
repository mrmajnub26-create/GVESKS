"use client";

import React, { useState } from "react";
import { ChevronDown } from "lucide-react";
import { useAppStore } from "@/lib/store";
import { PublicShell } from "@/components/site/PublicShell";
import { PageHero } from "@/components/site/PageHero";

export default function FaqPage() {
  const { state } = useAppStore();
  const [openId, setOpenId] = useState<string | null>(state.faqs[0]?.id ?? null);

  const faqs = state.faqs
    .filter((f) => f.is_published)
    .sort((a, b) => a.display_order - b.display_order);

  return (
    <PublicShell>
      <PageHero
        title="Frequently Asked Questions"
        subtitle="Answers to common questions about admissions, courses, results, and verification."
        breadcrumb={[{ label: "FAQs" }]}
      />
      <section className="mx-auto max-w-4xl px-4 py-14 sm:px-6">
        <div className="space-y-3">
          {faqs.map((faq) => {
            const open = openId === faq.id;
            return (
              <div key={faq.id} className="surface-card rounded-xl overflow-hidden">
                <button
                  type="button"
                  onClick={() => setOpenId(open ? null : faq.id)}
                  className="flex w-full items-center justify-between gap-4 px-6 py-4 text-left"
                >
                  <span className="font-semibold text-navy-900">{faq.question}</span>
                  <ChevronDown
                    className={`h-5 w-5 shrink-0 text-gold-600 transition-transform ${open ? "rotate-180" : ""}`}
                  />
                </button>
                {open && (
                  <div className="border-t border-border-subtle bg-surface-subtle/60 px-6 py-4 text-sm leading-relaxed text-ink-700">
                    {faq.answer}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </PublicShell>
  );
}
