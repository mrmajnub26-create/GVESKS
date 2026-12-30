import { z } from "zod";
import { isValidDateString } from "@/lib/sync-utils";

export const validDobSchema = z
  .string()
  .trim()
  .refine((val) => isValidDateString(val, { minYear: 1900, disallowFuture: true }), {
    message: "Enter a valid Date of Birth (YYYY-MM-DD, not in the future)",
  });

export const nullableDateSchema = z
  .string()
  .trim()
  .refine((val) => val === "" || isValidDateString(val, { minYear: 1900 }), {
    message: "Enter a valid date (YYYY-MM-DD) or leave blank",
  });

export const admissionSchema = z.object({
  full_name: z.string().trim().min(2, "Full name is required").max(120),
  father_name: z.string().trim().min(2, "Father's name is required").max(120),
  mother_name: z.string().trim().min(2, "Mother's name is required").max(120),
  dob: validDobSchema,
  gender: z.enum(["Male", "Female", "Other"]),
  mobile: z
    .string()
    .trim()
    .regex(/^[6-9]\d{9}$/, "Enter a valid 10-digit Indian mobile number"),
  email: z.string().trim().email("Enter a valid email").or(z.literal("")),
  address: z.string().trim().min(5, "Full address is required").max(300),
  district: z.string().trim().min(2, "District is required").max(80),
  state: z.string().trim().min(2, "State is required").max(80),
  qualification: z.string().trim().min(2, "Educational qualification is required").max(120),
  course_id: z.string().trim().min(1, "Please select a course or inquiry program"),
});

export const contactSchema = z.object({
  name: z.string().trim().min(2, "Name is required").max(120),
  phone: z
    .string()
    .trim()
    .regex(/^[0-9+\-\s]{10,15}$/, "Enter a valid phone number"),
  email: z.string().trim().email("Enter a valid email").or(z.literal("")),
  subject: z.string().trim().min(2, "Subject is required").max(140),
  message: z.string().trim().min(5, "Message must be at least 5 characters").max(2000),
  website: z.string().optional(), // honeypot spam field
});

const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
const ALLOWED_DOC_TYPES = ["application/pdf", "image/jpeg", "image/png", "image/webp"];

export function validateUploadFile(
  file: File,
  kind: "photo" | "document",
  maxMb: number
): string | null {
  const allowed = kind === "photo" ? ALLOWED_IMAGE_TYPES : ALLOWED_DOC_TYPES;
  if (!allowed.includes(file.type)) {
    return kind === "photo"
      ? "Only JPG, PNG, or WebP images are allowed."
      : "Only PDF, JPG, PNG, or WebP files are allowed.";
  }
  if (file.size > maxMb * 1024 * 1024) {
    return `File exceeds the maximum size limit of ${maxMb} MB.`;
  }
  return null;
}

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || `item-${Date.now()}`;
}

export function extractYouTubeEmbedUrl(url: string): string | null {
  const trimmed = url.trim();
  const patterns = [
    /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([A-Za-z0-9_-]{11})/,
  ];
  for (const p of patterns) {
    const match = trimmed.match(p);
    if (match) {
      return `https://www.youtube.com/embed/${match[1]}`;
    }
  }
  return null;
}
