"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

type TaskStatus = "todo" | "in-progress" | "done";

interface TaskDetail {
  id: string;
  title: string;
  description: string;
  status: TaskStatus;
}

export default function EditTaskPage({ params }: { params: { id: string } }) {
  const router = useRouter();
  const [task, setTask] = useState<TaskDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const res = await fetch(`/api/tasks/${params.id}`);
      if (cancelled) return;
      if (!res.ok) {
        setError(`Task not found (HTTP ${res.status})`);
        return;
      }
      const data = await res.json();
      setTask(data);
    })();
    return () => {
      cancelled = true;
    };
  }, [params.id]);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!task) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/tasks/${params.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: task.title,
          description: task.description,
          status: task.status,
        }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      router.push("/dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save");
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    const res = await fetch(`/api/tasks/${params.id}`, { method: "DELETE" });
    if (res.ok) router.push("/dashboard");
  };

  if (error) {
    return (
      <section>
        <p className="text-red-600">{error}</p>
        <Link href="/dashboard" className="mt-4 inline-block underline">
          Back to dashboard
        </Link>
      </section>
    );
  }

  if (!task) {
    return <p className="text-slate-500">Loading...</p>;
  }

  return (
    <section className="max-w-xl">
      <h1 className="text-2xl font-semibold text-slate-900">Edit Task</h1>

      <form onSubmit={handleSubmit} className="mt-6 space-y-4 bg-white border border-slate-200 rounded-lg p-6">
        <div>
          <label htmlFor="title" className="block text-sm text-slate-700">
            Title
          </label>
          <input
            id="title"
            type="text"
            className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
            value={task.title}
            onChange={(e) => setTask({ ...task, title: e.target.value })}
          />
        </div>
        <div>
          <label htmlFor="description" className="block text-sm text-slate-700">
            Description
          </label>
          <textarea
            id="description"
            rows={4}
            className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
            value={task.description}
            onChange={(e) =>
              setTask({ ...task, description: e.target.value })
            }
          />
        </div>
        <div>
          <label htmlFor="status" className="block text-sm text-slate-700">
            Status
          </label>
          <select
            id="status"
            className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 bg-white"
            value={task.status}
            onChange={(e) =>
              setTask({ ...task, status: e.target.value as TaskStatus })
            }
          >
            <option value="todo">Todo</option>
            <option value="in-progress">In Progress</option>
            <option value="done">Done</option>
          </select>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="submit"
            disabled={saving}
            className="rounded-md bg-slate-900 text-white font-medium py-2 px-4 disabled:opacity-50"
          >
            {saving ? "Saving..." : "Save"}
          </button>
          <Link
            href="/dashboard"
            className="rounded-md border border-slate-300 text-slate-700 font-medium py-2 px-4"
          >
            Cancel
          </Link>
          <button
            type="button"
            onClick={handleDelete}
            className="ml-auto rounded-md border border-red-300 text-red-700 font-medium py-2 px-4"
          >
            Delete
          </button>
        </div>
      </form>
    </section>
  );
}
