const EMAIL = /^[^\s@]{1,64}@[^\s@]+\.[^\s@]{2,}$/;
const GH_PHONE = /^(?:\+233|233|0)(20|23|24|25|26|27|28|50|53|54|55|56|57|59)\d{7}$/;

export function normalizeEmail(value: unknown): string {
  return typeof value === "string" ? value.trim().toLowerCase().slice(0, 254) : "";
}

export function isValidEmail(email: string): boolean {
  return EMAIL.test(email);
}

export function passwordProblem(pw: unknown): string | null {
  if (typeof pw !== "string") return "Enter a password.";
  if (pw.length < 8) return "Password must be at least 8 characters.";
  if (Buffer.byteLength(pw, "utf8") > 72) return "Password is too long (72 bytes maximum).";
  if (!/[A-Za-z]/.test(pw) || !/\d/.test(pw)) {
    return "Password needs at least one letter and one number.";
  }
  return null;
}

export type RegisterResult =
  | { ok: true; data: { name: string; email: string; phone?: string; password: string } }
  | { ok: false; message: string };

export function validateRegister(body: unknown): RegisterResult {
  const b = (body ?? {}) as Record<string, unknown>;

  const name =
    typeof b.name === "string"
      ? b.name.replace(/[\u0000-\u001f\u007f]/g, "").trim()
      : "";
  if (name.length < 2 || name.length > 100) {
    return { ok: false, message: "Enter your full name." };
  }

  const email = normalizeEmail(b.email);
  if (!isValidEmail(email)) {
    return { ok: false, message: "Enter a valid email address." };
  }

  const phoneRaw = typeof b.phone === "string" ? b.phone.replace(/\s/g, "") : "";
  let phone: string | undefined;
  if (phoneRaw) {
    if (!GH_PHONE.test(phoneRaw)) {
      return { ok: false, message: "Enter a valid Ghana phone number, e.g. 024 123 4567." };
    }
    phone = "+233" + phoneRaw.replace(/^(\+233|233|0)/, "");
  }

  const problem = passwordProblem(b.password);
  if (problem) return { ok: false, message: problem };

  return { ok: true, data: { name, email, phone, password: b.password as string } };
}