"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

type TaskStatus = "todo" | "in-progress" | "done";

export default function NewTaskPage() {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState<TaskStatus>("todo");
  const [error, setError] = useState<string | null>(null);

  // BUG #6: no loading state, no disable-on-submit, no dedupe.
  // A rapid double-click fires two POST /api/tasks before the router
  // navigates away, so two identical tasks land in the store.
  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    try {
      await fetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, description, status }),
      });
      router.push("/dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create task");
    }
  };

  return (
    <section className="max-w-xl">
      <h1 className="text-2xl font-semibold text-slate-900">New Task</h1>

      <form onSubmit={handleSubmit} className="mt-6 space-y-4 bg-white border border-slate-200 rounded-lg p-6">
        <div>
          <label htmlFor="title" className="block text-sm text-slate-700">
            Title
          </label>
          <input
            id="title"
            type="text"
            className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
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
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>
        <div>
          <label htmlFor="status" className="block text-sm text-slate-700">
            Status
          </label>
          <select
            id="status"
            className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 bg-white"
            value={status}
            onChange={(e) => setStatus(e.target.value as TaskStatus)}
          >
            <option value="todo">Todo</option>
            <option value="in-progress">In Progress</option>
            <option value="done">Done</option>
          </select>
        </div>

        {error && <p className="text-sm text-red-600">{error}</p>}

        <div className="flex items-center gap-3">
          <button
            type="submit"
            className="rounded-md bg-slate-900 text-white font-medium py-2 px-4"
          >
            Save
          </button>
          <Link
            href="/dashboard"
            className="rounded-md border border-slate-300 text-slate-700 font-medium py-2 px-4"
          >
            Cancel
          </Link>
        </div>
      </form>
    </section>
  );
}
