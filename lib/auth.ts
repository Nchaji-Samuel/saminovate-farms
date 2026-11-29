
import mongoose from "mongoose";
import { connectDB } from "./db";
import { readSession } from "./session";
import { User } from "./models/User";

export async function getCurrentUser() {
  const session = await readSession();

  if (!session || !mongoose.isValidObjectId(session.id)) {
    return null;
  }

  await connectDB();

  const user = await User.findById(session.id)
    .select("name email image role status")
    .lean();

  if (!user || user.status !== "active") {
    return null;
  }

  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    image: user.image || null,
    role: user.role,
    provider: session.provider,
  };
}
