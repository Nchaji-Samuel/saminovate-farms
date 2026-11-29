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