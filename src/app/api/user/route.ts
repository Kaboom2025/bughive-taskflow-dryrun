import { NextResponse } from "next/server";
import { getCurrentUserId } from "@/lib/auth";
import { getUserById, updateUser } from "@/lib/store";

export async function GET() {
  const userId = getCurrentUserId() ?? "1"; // fall back to demo user
  const user = getUserById(userId);
  if (!user) {
    return NextResponse.json({ user: null });
  }
  return NextResponse.json({
    user: { id: user.id, name: user.name, email: user.email },
  });
}

export async function PUT(request: Request) {
  const userId = getCurrentUserId() ?? "1";
  const body = await request.json().catch(() => ({}));
  const updated = updateUser(userId, {
    name: body.name,
    email: body.email,
  });
  if (!updated) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }
  return NextResponse.json({
    user: { id: updated.id, name: updated.name, email: updated.email },
  });
}
