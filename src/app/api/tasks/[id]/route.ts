import { NextResponse } from "next/server";
import { deleteTask, getTaskById, updateTask } from "@/lib/store";

interface RouteParams {
  params: { id: string };
}

export async function GET(_request: Request, { params }: RouteParams) {
  // BUG #8: no null check on the find() result. When the id does not
  // exist, `task` is undefined and reading `task.id` throws:
  //   TypeError: Cannot read properties of undefined (reading 'id')
  // The route returns HTTP 500 with an unhandled exception.
  const task = getTaskById(params.id);
  return NextResponse.json({
    id: task!.id,
    title: task!.title,
    description: task!.description,
    status: task!.status,
  });
}

export async function PUT(request: Request, { params }: RouteParams) {
  const body = await request.json().catch(() => ({}));
  const task = updateTask(params.id, {
    title: body.title,
    description: body.description,
    status: body.status,
  });
  if (!task) {
    return NextResponse.json({ error: "Task not found" }, { status: 404 });
  }
  return NextResponse.json(task);
}

export async function DELETE(_request: Request, { params }: RouteParams) {
  const ok = deleteTask(params.id);
  if (!ok) {
    return NextResponse.json({ error: "Task not found" }, { status: 404 });
  }
  return new NextResponse(null, { status: 204 });
}
