import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://GVESKS.in";
  const routes = [
    "",
    "/about",
    "/history",
    "/mission-vision",
    "/objectives",
    "/director-message",
    "/team",
    "/courses",
    "/admission",
    "/register",
    "/notices",
    "/news",
    "/events",
    "/gallery/photos",
    "/gallery/videos",
    "/testimonials",
    "/results",
    "/verify-certificate",
    "/contact",
    "/faq",
    "/privacy-policy",
    "/terms",
  ];

  return routes.map((route) => ({
    url: `${baseUrl}${route}`,
    lastModified: new Date(),
    changeFrequency: route === "" || route === "/notices" || route === "/news" ? "daily" : "weekly",
    priority: route === "" ? 1.0 : route === "/courses" || route === "/admission" ? 0.9 : 0.7,
  }));
}
