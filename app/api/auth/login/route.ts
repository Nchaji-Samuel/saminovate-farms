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