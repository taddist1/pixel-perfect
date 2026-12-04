/** A signup may trigger the owner alert only shortly after the account was created. */
export const SIGNUP_ALERT_WINDOW_MS = 30 * 60 * 1000;

export function isFreshSignup(createdAt: string | null | undefined, now: number = Date.now()): boolean {
  if (!createdAt) return false;
  const created = Date.parse(createdAt);
  if (Number.isNaN(created)) return false;
  const age = now - created;
  return age >= -60_000 && age <= SIGNUP_ALERT_WINDOW_MS;
}

const PHONE_ACCOUNT = /^(212\d{9})@phone\.kahwaty\.online$/;

/** Phone accounts use a synthetic address; show the owner the real phone number instead. */
export function signupContact(email: string | null | undefined): { method: "phone" | "email"; contact: string } {
  const match = PHONE_ACCOUNT.exec(email ?? "");
  if (match?.[1]) return { method: "phone", contact: `+${match[1]}` };
  return { method: "email", contact: email ?? "" };
}
