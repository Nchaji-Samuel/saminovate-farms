function W($path, $text) {
  $dir = Split-Path $path -Parent
  if ($dir -and -not (Test-Path $dir)) { New-Item -ItemType Directory -Force $dir | Out-Null }
  $full = Join-Path (Get-Location) $path
  [System.IO.File]::WriteAllText($full, $text.Replace("`r`n", "`n"), (New-Object System.Text.UTF8Encoding($false)))
  "Wrote $path"
}

foreach ($d in "lib","lib\models","app\api","app\api\health","app\api\auth","app\api\auth\register","app\api\auth\login","app\api\auth\logout","app\api\auth\me","app\api\auth\google","app\api\auth\google\callback") {
  if (Test-Path $d -PathType Leaf) { Remove-Item $d -Force; "Removed a stray FILE named $d" }
  if (-not (Test-Path $d)) { New-Item -ItemType Directory -Force $d | Out-Null }
}

W "lib\db.ts" @'
import mongoose from "mongoose";

type Cache = {
  conn: typeof mongoose | null;
  promise: Promise<typeof mongoose> | null;
};

const globalForMongoose = globalThis as unknown as { _mongoose?: Cache };
const cached: Cache =
  globalForMongoose._mongoose ??
  (globalForMongoose._mongoose = { conn: null, promise: null });

export async function connectDB() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI is not set in .env.local");

  if (cached.conn) return cached.conn;

  if (!cached.promise) {
    cached.promise = mongoose.connect(uri, {
      bufferCommands: false,
      serverSelectionTimeoutMS: 10000,
    });
  }

  try {
    cached.conn = await cached.promise;
  } catch (error) {
    cached.promise = null;
    throw error;
  }
  return cached.conn;
}
'@

W "lib\session.ts" @'
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";

export const SESSION_COOKIE = "sf_session";
const MAX_AGE = 60 * 60 * 24 * 7; // 7 days

export type SessionPayload = { id: string; provider: "google" | "password" };

function secret() {
  const s = process.env.AUTH_SECRET;
  if (!s || s.length < 32) {
    throw new Error("AUTH_SECRET must be set to 32+ characters in .env.local");
  }
  return new TextEncoder().encode(s);
}

export async function createSessionToken(payload: SessionPayload) {
  return new SignJWT({ provider: payload.provider })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(payload.id)
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE}s`)
    .sign(secret());
}

export async function readSession(): Promise<SessionPayload | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret(), { algorithms: ["HS256"] });
    if (!payload.sub) return null;
    if (payload.provider !== "google" && payload.provider !== "password") return null;
    return { id: payload.sub, provider: payload.provider };
  } catch {
    return null;
  }
}

export const sessionCookieOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
  maxAge: MAX_AGE,
};
'@

W "lib\models\User.ts" @'
import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

const userSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 254,
    },
    phone: { type: String, trim: true, maxlength: 20 },
    passwordHash: { type: String, select: false },
    googleId: { type: String, unique: true, sparse: true },
    role: { type: String, enum: ["customer", "staff", "admin"], default: "customer" },
    status: { type: String, enum: ["active", "suspended"], default: "active" },
    failedLogins: { type: Number, default: 0 },
    lockUntil: { type: Date },
  },
  { timestamps: true }
);

export type UserDoc = InferSchemaType<typeof userSchema>;

export const User: Model<UserDoc> =
  (mongoose.models.User as Model<UserDoc> | undefined) ??
  mongoose.model<UserDoc>("User", userSchema);
'@

W "lib\validate.ts" @'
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
'@

W "lib\rateLimit.ts" @'
type Entry = { count: number; resetAt: number };

const buckets = new Map<string, Entry>();

export function rateLimit(key: string, limit: number, windowMs: number) {
  const now = Date.now();

  if (buckets.size > 5000) {
    for (const [k, v] of buckets) if (v.resetAt <= now) buckets.delete(k);
  }

  const entry = buckets.get(key);
  if (!entry || entry.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { ok: true, retryAfter: 0 };
  }

  entry.count += 1;
  if (entry.count > limit) {
    return { ok: false, retryAfter: Math.ceil((entry.resetAt - now) / 1000) };
  }
  return { ok: true, retryAfter: 0 };
}
'@

W "lib\security.ts" @'
import type { NextRequest } from "next/server";

export function clientIp(req: NextRequest): string {
  const forwarded = req.headers.get("x-forwarded-for");
  return forwarded?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "unknown";
}

// Blocks cross-site form posts: browsers always send Origin on POST requests.
export function isSameOrigin(req: NextRequest): boolean {
  const origin = req.headers.get("origin");
  const host = req.headers.get("host");
  if (!origin || !host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}
'@

W "lib\auth.ts" @'
import mongoose from "mongoose";
import { connectDB } from "./db";
import { readSession } from "./session";
import { User } from "./models/User";

export async function getCurrentUser() {
  const session = await readSession();
  if (!session || !mongoose.isValidObjectId(session.id)) return null;

  await connectDB();
  const user = await User.findById(session.id).select("name email role status").lean();
  if (!user || user.status !== "active") return null;

  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    role: user.role,
    provider: session.provider,
  };
}
'@

W "app\api\health\route.ts" @'
import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";

export async function GET() {
  try {
    const m = await connectDB();
    await m.connection.db?.admin().ping();
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error(
      "Database health check failed:",
      error instanceof Error ? error.message : "unknown error"
    );
    return NextResponse.json(
      { ok: false, message: "Database connection failed" },
      { status: 503 }
    );
  }
}
'@

W "app\api\auth\register\route.ts" @'
import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { connectDB } from "@/lib/db";
import { User } from "@/lib/models/User";
import { rateLimit } from "@/lib/rateLimit";
import { clientIp, isSameOrigin } from "@/lib/security";
import { validateRegister } from "@/lib/validate";

const fail = (message: string, status: number, headers?: HeadersInit) =>
  NextResponse.json({ message }, { status, headers });

export async function POST(req: NextRequest) {
  if (!isSameOrigin(req)) return fail("Request blocked.", 403);

  const limit = rateLimit(`register:${clientIp(req)}`, 5, 60 * 60 * 1000);
  if (!limit.ok) {
    return fail("Too many sign-up attempts. Please try again later.", 429, {
      "Retry-After": String(limit.retryAfter),
    });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return fail("Invalid request.", 400);
  }

  const result = validateRegister(body);
  if (!result.ok) return fail(result.message, 400);
  const { name, email, phone, password } = result.data;

  try {
    await connectDB();

    if (await User.exists({ email })) {
      return fail("An account with this email already exists. Try signing in.", 409);
    }

    const passwordHash = await bcrypt.hash(password, 12);
    await User.create({ name, email, phone, passwordHash });

    return NextResponse.json({ ok: true }, { status: 201 });
  } catch (error) {
    if ((error as { code?: number }).code === 11000) {
      return fail("An account with this email already exists. Try signing in.", 409);
    }
    console.error("Register error:", error instanceof Error ? error.message : "unknown");
    return fail("Something went wrong. Please try again.", 500);
  }
}
'@

W "app\api\auth\login\route.ts" @'
import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { connectDB } from "@/lib/db";
import { User } from "@/lib/models/User";
import { rateLimit } from "@/lib/rateLimit";
import { clientIp, isSameOrigin } from "@/lib/security";
import { normalizeEmail } from "@/lib/validate";
import { SESSION_COOKIE, createSessionToken, sessionCookieOptions } from "@/lib/session";

const DUMMY_HASH = bcrypt.hashSync("not-a-real-password", 12);

const fail = (message: string, status: number, headers?: HeadersInit) =>
  NextResponse.json({ message }, { status, headers });

export async function POST(req: NextRequest) {
  if (!isSameOrigin(req)) return fail("Request blocked.", 403);

  const ipLimit = rateLimit(`login-ip:${clientIp(req)}`, 20, 15 * 60 * 1000);
  if (!ipLimit.ok) {
    return fail("Too many attempts. Please try again later.", 429, {
      "Retry-After": String(ipLimit.retryAfter),
    });
  }

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return fail("Invalid request.", 400);
  }

  const email = normalizeEmail(body.email);
  const password = typeof body.password === "string" ? body.password : "";
  if (!email || !password || password.length > 200) {
    return fail("Enter your email and password.", 400);
  }

  const emailLimit = rateLimit(`login-email:${email}`, 10, 15 * 60 * 1000);
  if (!emailLimit.ok) {
    return fail("Too many attempts. Please try again later.", 429, {
      "Retry-After": String(emailLimit.retryAfter),
    });
  }

  try {
    await connectDB();
    const user = await User.findOne({ email }).select("+passwordHash");

    if (user?.lockUntil && user.lockUntil > new Date()) {
      return fail("Too many failed attempts. Please try again in a few minutes.", 429);
    }

    const matches = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);

    if (!user || !user.passwordHash || !matches) {
      if (user) {
        const fails = (user.failedLogins ?? 0) + 1;
        await User.updateOne(
          { _id: user._id },
          fails >= 5
            ? { $set: { failedLogins: 0, lockUntil: new Date(Date.now() + 15 * 60 * 1000) } }
            : { $set: { failedLogins: fails } }
        );
      }
      return fail("Incorrect email or password.", 401);
    }

    if (user.status !== "active") {
      return fail("This account is not available. Please contact support.", 403);
    }

    await User.updateOne(
      { _id: user._id },
      { $set: { failedLogins: 0 }, $unset: { lockUntil: 1 } }
    );

    const token = await createSessionToken({ id: String(user._id), provider: "password" });
    const res = NextResponse.json({ ok: true });
    res.cookies.set(SESSION_COOKIE, token, sessionCookieOptions);
    return res;
  } catch (error) {
    console.error("Login error:", error instanceof Error ? error.message : "unknown");
    return fail("Something went wrong. Please try again.", 500);
  }
}
'@

W "app\api\auth\logout\route.ts" @'
import { NextRequest, NextResponse } from "next/server";
import { SESSION_COOKIE, sessionCookieOptions } from "@/lib/session";
import { isSameOrigin } from "@/lib/security";

export async function POST(req: NextRequest) {
  if (!isSameOrigin(req)) {
    return NextResponse.json({ message: "Request blocked." }, { status: 403 });
  }
  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE, "", { ...sessionCookieOptions, maxAge: 0 });
  return res;
}
'@

W "app\api\auth\me\route.ts" @'
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";

export async function GET() {
  try {
    const user = await getCurrentUser();
    return NextResponse.json(
      {
        user: user
          ? { name: user.name, email: user.email, provider: user.provider, role: user.role }
          : null,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("Me error:", error instanceof Error ? error.message : "unknown");
    return NextResponse.json({ user: null }, { status: 503 });
  }
}
'@

W "app\api\auth\google\route.ts" @'
import { NextRequest, NextResponse } from "next/server";
import { createHash, randomBytes } from "node:crypto";
import { safeNext } from "@/lib/nextUrl";

const b64url = (buf: Buffer) => buf.toString("base64url");

export async function GET(req: NextRequest) {
  const appUrl = process.env.APP_URL ?? "http://localhost:3000";
  const clientId = process.env.GOOGLE_CLIENT_ID;

  if (!clientId || !process.env.GOOGLE_CLIENT_SECRET) {
    return NextResponse.redirect(new URL("/login?error=google_not_configured", appUrl));
  }

  const next = safeNext(req.nextUrl.searchParams.get("next"));
  const state = b64url(randomBytes(24));
  const nonce = b64url(randomBytes(24));
  const verifier = b64url(randomBytes(32));
  const challenge = b64url(createHash("sha256").update(verifier).digest());

  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.search = new URLSearchParams({
    client_id: clientId,
    redirect_uri: `${appUrl}/api/auth/google/callback`,
    response_type: "code",
    scope: "openid email profile",
    state,
    nonce,
    code_challenge: challenge,
    code_challenge_method: "S256",
    prompt: "select_account",
  }).toString();

  const res = NextResponse.redirect(url);
  const opts = {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/api/auth/google",
    maxAge: 600,
  };
  res.cookies.set("g_state", state, opts);
  res.cookies.set("g_nonce", nonce, opts);
  res.cookies.set("g_verifier", verifier, opts);
  res.cookies.set("g_next", next, opts);
  return res;
}
'@

W "app\api\auth\google\callback\route.ts" @'
import { NextRequest, NextResponse } from "next/server";
import { createRemoteJWKSet, jwtVerify } from "jose";
import { connectDB } from "@/lib/db";
import { User } from "@/lib/models/User";
import { SESSION_COOKIE, createSessionToken, sessionCookieOptions } from "@/lib/session";
import { safeNext } from "@/lib/nextUrl";

const JWKS = createRemoteJWKSet(new URL("https://www.googleapis.com/oauth2/v3/certs"));
const TEMP_COOKIES = ["g_state", "g_nonce", "g_verifier", "g_next"];

function clearTemp(res: NextResponse) {
  for (const name of TEMP_COOKIES) {
    res.cookies.set(name, "", { path: "/api/auth/google", maxAge: 0 });
  }
  return res;
}

function fail(appUrl: string, code: string) {
  return clearTemp(NextResponse.redirect(new URL(`/login?error=${code}`, appUrl)));
}

export async function GET(req: NextRequest) {
  const appUrl = process.env.APP_URL ?? "http://localhost:3000";
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (!clientId || !clientSecret) return fail(appUrl, "google_not_configured");

  const params = req.nextUrl.searchParams;
  if (params.get("error")) return fail(appUrl, "google_cancelled");

  const code = params.get("code");
  const state = params.get("state");
  const savedState = req.cookies.get("g_state")?.value;
  const nonce = req.cookies.get("g_nonce")?.value;
  const verifier = req.cookies.get("g_verifier")?.value;
  const next = safeNext(req.cookies.get("g_next")?.value);

  if (!code || !state || !savedState || state !== savedState || !nonce || !verifier) {
    return fail(appUrl, "google_failed");
  }

  try {
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: `${appUrl}/api/auth/google/callback`,
        grant_type: "authorization_code",
        code_verifier: verifier,
      }),
    });
    if (!tokenRes.ok) return fail(appUrl, "google_failed");

    const { id_token } = (await tokenRes.json()) as { id_token?: string };
    if (!id_token) return fail(appUrl, "google_failed");

    const { payload } = await jwtVerify(id_token, JWKS, {
      issuer: ["https://accounts.google.com", "accounts.google.com"],
      audience: clientId,
    });

    if (
      payload.nonce !== nonce ||
      payload.email_verified !== true ||
      typeof payload.email !== "string" ||
      !payload.sub
    ) {
      return fail(appUrl, "google_failed");
    }

    const email = payload.email.toLowerCase();
    const name =
      typeof payload.name === "string" && payload.name.trim()
        ? payload.name.trim().slice(0, 100)
        : email.split("@")[0];

    await connectDB();

    let user = await User.findOne({ googleId: payload.sub });
    if (!user) {
      user = await User.findOne({ email });
      if (user) {
        user.googleId = payload.sub;
        await user.save();
      } else {
        user = await User.create({ name, email, googleId: payload.sub });
      }
    }

    if (user.status !== "active") return fail(appUrl, "google_failed");

    const token = await createSessionToken({ id: String(user._id), provider: "google" });
    const res = NextResponse.redirect(new URL(next, appUrl));
    res.cookies.set(SESSION_COOKIE, token, sessionCookieOptions);
    return clearTemp(res);
  } catch (error) {
    console.error("Google callback error:", error instanceof Error ? error.message : "unknown");
    return fail(appUrl, "google_failed");
  }
}
'@

# ---- .env.local: add AUTH_SECRET and APP_URL without printing them ----
$envPath = ".env.local"
if (-not (Test-Path $envPath)) { New-Item $envPath -ItemType File | Out-Null }
$envText = Get-Content $envPath -Raw -ErrorAction SilentlyContinue
if ($null -eq $envText) { $envText = "" }
if ($envText.Length -gt 0 -and -not $envText.EndsWith("`n")) { Add-Content -Encoding ascii $envPath "" }
if ($envText -notmatch "(?m)^AUTH_SECRET=") {
  $bytes = New-Object byte[] 32
  [System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
  $secret = ($bytes | ForEach-Object { $_.ToString("x2") }) -join ""
  Add-Content -Encoding ascii $envPath "AUTH_SECRET=$secret"
  Remove-Variable secret
  "Added AUTH_SECRET to .env.local (not shown)"
}
if ($envText -notmatch "(?m)^APP_URL=") {
  Add-Content -Encoding ascii $envPath "APP_URL=http://localhost:3000"
  "Added APP_URL to .env.local"
}
if ($envText -notmatch "(?m)^MONGODB_URI=") {
  "REMINDER: add your MONGODB_URI line to .env.local yourself in VS Code"
}

""
"Names found in .env.local:"
Get-Content $envPath | ForEach-Object { if ($_ -match '^\s*([A-Z_]+)=') { "  " + $Matches[1] } }
""
"Files:"
Get-ChildItem lib, app\api -Recurse -File | Select-Object @{n="File";e={$_.FullName.Replace((Get-Location).Path + "\","")}}, Length | Format-Table -AutoSize