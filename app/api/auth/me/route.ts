
import { connection, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";

export async function GET() {
  // Keep this outside try/catch so Next.js can handle prerendering.
  await connection();

  try {
    const user = await getCurrentUser();

    return NextResponse.json(
      {
        user: user
          ? {
              name: user.name,
              email: user.email,
              image: user.image,
              provider: user.provider,
              role: user.role,
            }
          : null,
      },
      {
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  } catch (error) {
    console.error(
      "Me error:",
      error instanceof Error ? error.message : "unknown"
    );

    return NextResponse.json(
      { user: null },
      { status: 503 }
    );
  }
}
