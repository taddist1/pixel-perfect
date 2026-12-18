import { z } from "zod";

/** Browser key that keeps a guest's private tracking token. */
export const TRACK_KEY = "qahwati_emergency_track";
export const GUEST_CONSENT = "رقمك كيبان غير للتقني اللي قبل الطلب ديالك.";
export const GUEST_LIMIT_MESSAGE = "صيفطتي بزاف ديال الطلبات اليوم. عاود المحاولة غدا ولا سجّل الدخول.";
export const INVALID_PHONE_MESSAGE = "رقم الهاتف غير صحيح — كتب رقم مغربي كيبدا بـ 06 أو 07 أو 05.";

/** Accepts 06…, 07…, 05…, +212… or 00212… and returns the 9 national digits, or null when the number cannot be real. */
export function emergencyPhoneDigits(value: string): string | null {
  const digits = value.replace(/\D/g, "").replace(/^(00)?212/, "").replace(/^0+/, "");
  if (!/^[567]\d{8}$/.test(digits)) return null;
  if (/^(\d)\1{7}$/.test(digits.slice(1))) return null;
  return digits;
}

export const guestCallSchema = z.object({
  city: z.string().trim().min(1, "اختار المدينة.").max(60),
  phone: z.string().max(30).transform((value, ctx) => {
    const digits = emergencyPhoneDigits(value);
    if (!digits) {
      ctx.addIssue({ code: "custom", message: INVALID_PHONE_MESSAGE });
      return z.NEVER;
    }
    return digits;
  }),
  description: z.string().trim().min(3, "كتب المشكل فـ 3 حروف على الأقل.").max(500, "الوصف طويل بزاف."),
  name: z.string().trim().max(60).default(""),
  consent: z.literal(true, { message: "خاصك توافق باش نصيفطو الطلب." }),
});
export type GuestCallInput = z.input<typeof guestCallSchema>;

export const trackTokenSchema = z.string().regex(/^[a-f0-9]{64}$/);

export function firstName(name: string | null | undefined): string {
  return (name ?? "").trim().split(/\s+/)[0] ?? "";
}

type GuestCallRow = { status: string; city: string; description: string; created_at: string; taker_name: string | null; taker_phone: string | null };
export type GuestCallView = {
  status: "open" | "taken" | "closed";
  city: string;
  description: string;
  created_at: string;
  technician: { name: string; phone: string | null } | null;
};

/** What a guest may see through the tracking link: technician details exist only once the request is accepted. */
export function guestCallView(row: GuestCallRow): GuestCallView {
  const status = row.status === "taken" || row.status === "closed" ? row.status : "open";
  return {
    status, city: row.city, description: row.description, created_at: row.created_at,
    technician: status === "taken" ? { name: firstName(row.taker_name), phone: row.taker_phone?.trim() || null } : null,
  };
}
