
import { NextRequest, NextResponse } from "next/server";
import { createRemoteJWKSet, jwtVerify } from "jose";
import { connectDB } from "@/lib/db";
import { User } from "@/lib/models/User";
import { cloudinary } from "@/lib/cloudinary";
import {
  SESSION_COOKIE,
  createSessionToken,
  sessionCookieOptions,
} from "@/lib/session";
import { safeNext } from "@/lib/nextUrl";

const JWKS = createRemoteJWKSet(
  new URL("https://www.googleapis.com/oauth2/v3/certs")
);

const TEMP_COOKIES = ["g_state", "g_nonce", "g_verifier", "g_next"];

function clearTemp(res: NextResponse) {
  for (const name of TEMP_COOKIES) {
    res.cookies.set(name, "", {
      path: "/api/auth/google",
      maxAge: 0,
      httpOnly: true,
      secure: true,
      sameSite: "lax",
    });
  }

  return res;
}

function fail(appUrl: string, code: string) {
  return clearTemp(
    NextResponse.redirect(
      new URL(`/login?error=${encodeURIComponent(code)}`, appUrl)
    )
  );
}

async function saveGoogleImage(
  imageUrl: string | undefined,
  googleId: string
): Promise<string | undefined> {
  if (!imageUrl) return undefined;

  try {
    const parsedUrl = new URL(imageUrl);

    if (
      parsedUrl.protocol !== "https:" ||
      !parsedUrl.hostname.endsWith(".googleusercontent.com")
    ) {
      return undefined;
    }

    const result = await cloudinary.uploader.upload(imageUrl, {
      folder: "saminovate/profiles",
      public_id: `google-${googleId}`,
      overwrite: true,
      resource_type: "image",
      invalidate: true,
    });

    return result.secure_url;
  } catch (error) {
    console.error(
      "Cloudinary profile upload failed:",
      error instanceof Error ? error.message : "unknown"
    );

    return undefined;
  }
}

export async function GET(req: NextRequest) {
  const appUrl = (
    process.env.APP_URL ?? "http://localhost:3000"
  ).replace(/\/+$/, "");

  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;

  if (!clientId || !clientSecret) {
    console.error("Google OAuth configuration is missing.");
    return fail(appUrl, "google_not_configured");
  }

  const params = req.nextUrl.searchParams;

  if (params.get("error")) {
    console.error("Google authorization was cancelled or rejected.");
    return fail(appUrl, "google_cancelled");
  }

  const code = params.get("code");
  const state = params.get("state");
  const savedState = req.cookies.get("g_state")?.value;
  const nonce = req.cookies.get("g_nonce")?.value;
  const verifier = req.cookies.get("g_verifier")?.value;
  const next = safeNext(req.cookies.get("g_next")?.value);

  if (
    !code ||
    !state ||
    !savedState ||
    state !== savedState ||
    !nonce ||
    !verifier
  ) {
    console.error("Google OAuth temporary cookie validation failed.", {
      hasCode: Boolean(code),
      hasState: Boolean(state),
      hasSavedState: Boolean(savedState),
      stateMatches: Boolean(state && savedState && state === savedState),
      hasNonce: Boolean(nonce),
      hasVerifier: Boolean(verifier),
    });

    return fail(appUrl, "google_state_failed");
  }

  try {
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: `${appUrl}/api/auth/google/callback`,
        grant_type: "authorization_code",
        code_verifier: verifier,
      }),
      cache: "no-store",
    });

    if (!tokenRes.ok) {
      let googleError = "unknown";

      try {
        const errorData = (await tokenRes.json()) as {
          error?: string;
        };

        if (
          typeof errorData.error === "string" &&
          /^[a-z_]+$/i.test(errorData.error)
        ) {
          googleError = errorData.error;
        }
      } catch {
        // Keep the safe generic error.
      }

      console.error("Google token exchange failed:", {
        status: tokenRes.status,
        error: googleError,
      });

      return fail(
        appUrl,
        `google_token_exchange_failed_${googleError}`
      );
    }

    const tokenData = (await tokenRes.json()) as {
      id_token?: string;
      access_token?: string;
    };

    const { id_token, access_token } = tokenData;

    if (!id_token) {
      console.error("Google token response did not contain an ID token.");
      return fail(appUrl, "google_id_token_missing");
    }

    let payload;

    try {
      const verified = await jwtVerify(id_token, JWKS, {
        issuer: [
          "https://accounts.google.com",
          "accounts.google.com",
        ],
        audience: clientId,
      });

      payload = verified.payload;
    } catch (error) {
      console.error(
        "Google ID token verification failed:",
        error instanceof Error ? error.message : "unknown"
      );

      return fail(appUrl, "google_id_token_invalid");
    }

    if (
      payload.nonce !== nonce ||
      payload.email_verified !== true ||
      typeof payload.email !== "string" ||
      !payload.sub
    ) {
      console.error("Google ID token claims validation failed.", {
        nonceMatches: payload.nonce === nonce,
        emailVerified: payload.email_verified === true,
        hasEmail: typeof payload.email === "string",
        hasSubject: Boolean(payload.sub),
      });

      return fail(appUrl, "google_claims_failed");
    }

    const email = payload.email.toLowerCase();

    const name =
      typeof payload.name === "string" && payload.name.trim()
        ? payload.name.trim().slice(0, 100)
        : email.split("@")[0];

    let googleImage: string | undefined;

    if (access_token) {
      try {
        const profileRes = await fetch(
          "https://www.googleapis.com/oauth2/v3/userinfo",
          {
            headers: {
              Authorization: `Bearer ${access_token}`,
            },
            cache: "no-store",
          }
        );

        if (profileRes.ok) {
          const profile = (await profileRes.json()) as {
            sub?: string;
            picture?: string;
          };

          if (
            profile.sub === payload.sub &&
            typeof profile.picture === "string" &&
            profile.picture.startsWith("https://")
          ) {
            googleImage = profile.picture;
          }
        }
      } catch {
        console.error("Google profile image lookup failed.");
      }
    }

    if (
      !googleImage &&
      typeof payload.picture === "string" &&
      payload.picture.startsWith("https://")
    ) {
      googleImage = payload.picture;
    }

    await connectDB();

    let user = await User.findOne({ googleId: payload.sub });

    if (!user) {
      user = await User.findOne({ email });

      if (user) {
        if (user.googleId && user.googleId !== payload.sub) {
          console.error("Google account conflict detected.");
          return fail(appUrl, "google_account_conflict");
        }

        if (user.status !== "active") {
          console.error("Google sign-in blocked: user is not active.");
          return fail(appUrl, "google_account_inactive");
        }

        if (!user.googleId) {
          user.googleId = payload.sub;
        }
      } else {
        user = await User.create({
          name,
          email,
          googleId: payload.sub,
          role: "customer",
          status: "active",
        });
      }
    }

    if (user.status !== "active") {
      console.error("Google sign-in blocked: user is not active.");
      return fail(appUrl, "google_account_inactive");
    }

    const cloudinaryImage = await saveGoogleImage(
      googleImage,
      payload.sub
    );

    if (cloudinaryImage) {
      user.image = cloudinaryImage;
      await user.save();
    }

    const token = await createSessionToken({
      id: String(user._id),
      provider: "google",
    });

    const res = NextResponse.redirect(new URL(next, appUrl));

    res.cookies.set(SESSION_COOKIE, token, sessionCookieOptions);

    return clearTemp(res);
  } catch (error) {
    console.error("Google callback error:", {
      name: error instanceof Error ? error.name : "UnknownError",
      message: error instanceof Error ? error.message : "Unknown error",
    });

    return fail(appUrl, "google_callback_exception");
  }
}
