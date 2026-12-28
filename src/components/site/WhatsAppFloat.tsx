"use client";

import React from "react";
import { MessageCircle } from "lucide-react";
import { useAppStore } from "@/lib/store";

export function WhatsAppFloat() {
  const { state } = useAppStore();
  const { settings } = state;
  const href = `https://wa.me/${settings.whatsapp_number}?text=${encodeURIComponent(
    `Hello ${settings.org_name}, I would like to inquire about courses and admissions.`
  )}`;

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Contact us on WhatsApp"
      className="fixed bottom-5 right-5 z-40 no-print inline-flex items-center gap-2 rounded-full bg-[#16A34A] px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-emerald-900/30 transition-all hover:scale-105 hover:bg-[#15803D]"
    >
      <MessageCircle className="h-5 w-5" />
      <span className="hidden sm:inline">WhatsApp</span>
    </a>
  );
}
