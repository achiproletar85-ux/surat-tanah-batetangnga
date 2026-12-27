import crypto from "crypto";

export type UserRole = "admin" | "bendahara";

export const SESSION_COOKIE_NAME = "batetangnga_admin_session";
const SECRET =
  process.env.SESSION_SECRET ||
  process.env.ADMIN_PASSWORD ||
  "batetangnga-secret-key-2026";

export function getAdminPassword(): string {
  return process.env.ADMIN_PASSWORD || "batetangnga2026";
}

export function getBendaharaPassword(): string {
  return process.env.BENDAHARA_PASSWORD || "bendahara2026";
}

export function authenticatePassword(password: string): UserRole | null {
  if (!password) return null;
  if (password === getBendaharaPassword()) return "bendahara";
  if (password === getAdminPassword()) return "admin";
  return null;
}

export function createSessionToken(role: UserRole): string {
  const exp = Date.now() + 7 * 24 * 60 * 60 * 1000; // 7 hari
  const payload = `${role}.${exp}`;
  const sig = crypto
    .createHmac("sha256", SECRET)
    .update(payload)
    .digest("hex");
  return `${payload}.${sig}`;
}

export function verifySessionToken(token?: string): {
  valid: boolean;
  role: UserRole | null;
} {
  if (!token) return { valid: false, role: null };
  const parts = token.split(".");
  if (parts.length !== 3) return { valid: false, role: null };
  const [role, expStr, sig] = parts;
  if (role !== "admin" && role !== "bendahara") {
    return { valid: false, role: null };
  }
  const exp = Number(expStr);
  if (!exp || Date.now() > exp) return { valid: false, role: null };

  const expectedSig = crypto
    .createHmac("sha256", SECRET)
    .update(`${role}.${expStr}`)
    .digest("hex");

  try {
    const ok = crypto.timingSafeEqual(
      Buffer.from(sig, "hex"),
      Buffer.from(expectedSig, "hex")
    );
    return ok ? { valid: true, role } : { valid: false, role: null };
  } catch {
    return { valid: false, role: null };
  }
}
