import React from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";

interface PageHeroProps {
  title: string;
  subtitle?: string;
  breadcrumb?: { label: string; href?: string }[];
  imageUrl?: string;
}

export function PageHero({ title, subtitle, breadcrumb, imageUrl }: PageHeroProps) {
  return (
    <section className="relative overflow-hidden navy-panel text-white">
      {imageUrl ? (
        <img
          src={imageUrl}
          alt={title}
          className="absolute inset-0 h-full w-full object-cover opacity-18"
        />
      ) : null}
      <div className="relative mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:py-16">
        {breadcrumb && breadcrumb.length > 0 && (
          <nav aria-label="Breadcrumb" className="mb-4 flex flex-wrap items-center gap-1.5 text-xs text-white/75">
            <Link href="/" className="hover:text-gold-300">Home</Link>
            {breadcrumb.map((item, idx) => (
              <React.Fragment key={idx}>
                <ChevronRight className="h-3.5 w-3.5 text-gold-300/70" />
                {item.href ? (
                  <Link href={item.href} className="hover:text-gold-300">{item.label}</Link>
                ) : (
                  <span className="text-gold-300">{item.label}</span>
                )}
              </React.Fragment>
            ))}
          </nav>
        )}
        <h1 className="font-display text-3xl sm:text-4xl lg:text-[2.6rem] font-bold tracking-tight text-white">
          {title}
        </h1>
        <div className="gold-rule mt-4" />
        {subtitle ? (
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-white/80">
            {subtitle}
          </p>
        ) : null}
      </div>
    </section>
  );
}
