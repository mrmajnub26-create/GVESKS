import type { Metadata } from "next";
import { Inter, Playfair_Display } from "next/font/google";
import "./globals.css";
import { AppStoreProvider } from "@/lib/store";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

const playfair = Playfair_Display({
  variable: "--font-playfair",
  subsets: ["latin"],
  display: "swap",
});

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://GVESKS.in";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Gramin Vikash Evam Samaj Kalyan Samiti Bundu | GVESKS.in",
    template: "%s | GVESKS Bundu",
  },
  description:
    "Official website of Gramin Vikash Evam Samaj Kalyan Samiti Bundu, Jharkhand, India. Explore courses, online admissions, notices, results, and certificate verification.",
  openGraph: {
    title: "Gramin Vikash Evam Samaj Kalyan Samiti Bundu",
    description:
      "Education, skill training, and community welfare portal in Bundu, Jharkhand, India. Contact: 6201687379.",
    type: "website",
    locale: "en_IN",
    siteName: "GVESKS Bundu",
  },
  alternates: {
    canonical: siteUrl,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "EducationalOrganization",
    name: "Gramin Vikash Evam Samaj Kalyan Samiti Bundu",
    url: siteUrl,
    telephone: "+91-6201687379",
    address: {
      "@type": "PostalAddress",
      addressLocality: "Bundu",
      addressRegion: "Jharkhand",
      addressCountry: "IN",
    },
  };

  return (
    <html lang="en" className={`${inter.variable} ${playfair.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col bg-white text-ink-900">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
        <AppStoreProvider>{children}</AppStoreProvider>
      </body>
    </html>
  );
}
