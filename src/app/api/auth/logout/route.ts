import { NextResponse } from "next/server";
import { clearUserCookie } from "@/lib/auth";

export async function POST() {
  clearUserCookie();
  return new NextResponse(null, { status: 204 });
}
