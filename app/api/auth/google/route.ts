
import { NextRequest, NextResponse } from "next/server";
import { createHash, randomBytes } from "node:crypto";
import { safeNext } from "@/lib/nextUrl";

const b64url = (buf: Buffer) => buf.toString("base64url");

const TEMP_COOKIE_PATH = "/api/auth/google";

export async function GET(req: NextRequest) {
  const appUrl = (
    process.env.APP_URL ?? "http://localhost:3000"
  ).replace(/\/+$/, "");

  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;

  if (!clientId || !clientSecret) {
    console.error("Google OAuth configuration is missing.");

    return NextResponse.redirect(
      new URL("/login?error=google_not_configured", appUrl)
    );
  }

  const next = safeNext(req.nextUrl.searchParams.get("next"));

  const state = b64url(randomBytes(24));
  const nonce = b64url(randomBytes(24));
  const verifier = b64url(randomBytes(32));

  const challenge = b64url(
    createHash("sha256").update(verifier).digest()
  );

  const redirectUri = `${appUrl}/api/auth/google/callback`;

  const googleUrl = new URL(
    "https://accounts.google.com/o/oauth2/v2/auth"
  );

  googleUrl.search = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: "openid email profile",
    state,
    nonce,
    code_challenge: challenge,
    code_challenge_method: "S256",
    prompt: "select_account",
  }).toString();

  const response = NextResponse.redirect(googleUrl);

  response.headers.set("Cache-Control", "no-store, max-age=0");

  const cookieOptions = {
    httpOnly: true,
    secure: appUrl.startsWith("https://"),
    sameSite: "lax" as const,
    path: TEMP_COOKIE_PATH,
    maxAge: 600,
  };

  response.cookies.set("g_state", state, cookieOptions);
  response.cookies.set("g_nonce", nonce, cookieOptions);
  response.cookies.set("g_verifier", verifier, cookieOptions);
  response.cookies.set("g_next", next, cookieOptions);

  return response;
}
