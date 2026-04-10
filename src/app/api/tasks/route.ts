import { NextResponse } from "next/server";
import { createTask, getTasksForUser } from "@/lib/store";
import { getCurrentUserId } from "@/lib/auth";

export async function GET() {
  const userId = getCurrentUserId() ?? "1"; // fall back to demo user
  const userTasks = getTasksForUser(userId);

  // BUG #3 (server side): inconsistent response shape.
  // When there are no tasks, return a bare array; otherwise return
  // { tasks: [...] }. The dashboard assumes the wrapped shape always,
  // so an empty list crashes the client.
  if (userTasks.length === 0) {
    return NextResponse.json([]);
  }
  return NextResponse.json({ tasks: userTasks });
}

export async function POST(request: Request) {
  const userId = getCurrentUserId() ?? "1";
  const body = await request.json().catch(() => ({}));
  const task = createTask({
    userId,
    title: body.title ?? "",
    description: body.description ?? "",
    status: body.status ?? "todo",
  });
  return NextResponse.json(task, { status: 201 });
}
