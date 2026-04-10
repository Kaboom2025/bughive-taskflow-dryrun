import { NextResponse } from "next/server";
import { createUser, getUserByEmail } from "@/lib/store";
import { setUserCookie } from "@/lib/auth";

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));
  const { name, email, password } = body as {
    name?: string;
    email?: string;
    password?: string;
  };

  if (!name || !email || !password) {
    return NextResponse.json(
      { error: "Missing required fields" },
      { status: 400 },
    );
  }

  if (getUserByEmail(email)) {
    return NextResponse.json(
      { error: "Email already registered" },
      { status: 409 },
    );
  }

  const user = createUser({ name, email, password });
  setUserCookie(user.id);
  return NextResponse.json({ user: { id: user.id, name, email } }, { status: 201 });
}
