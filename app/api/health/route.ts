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