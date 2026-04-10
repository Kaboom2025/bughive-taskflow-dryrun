"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

interface TaskSummary {
  id: string;
  title: string;
  description: string;
  status: "todo" | "in-progress" | "done";
  createdAt: string;
}

interface UserSummary {
  id: string;
  name: string;
  email: string;
}

export default function DashboardPage() {
  const [user, setUser] = useState<UserSummary | null>(null);
  const [taskList, setTaskList] = useState<TaskSummary[]>([]);
  const [statusFilter, setStatusFilter] = useState<"all" | TaskSummary["status"]>(
    "all",
  );
  const [loaded, setLoaded] = useState(false);

  // BUG #10: empty dependency array. On first render `user` is null,
  // so `user.name` reads as `undefined` and the browser tab title becomes
  // "undefined's Dashboard - TaskFlow". The effect never re-runs when
  // the user loads, so the title is never corrected.
  useEffect(() => {
    document.title = `${user?.name}'s Dashboard - TaskFlow`;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [userRes, tasksRes] = await Promise.all([
          fetch("/api/user"),
          fetch("/api/tasks"),
        ]);
        if (cancelled) return;
        if (userRes.ok) {
          const u = await userRes.json();
          setUser(u.user ?? null);
        }
        if (tasksRes.ok) {
          const data = await tasksRes.json();
          // BUG #3: Assumes the API always returns { tasks: [...] }.
          // When the user has zero tasks, the API returns a bare array []
          // (see api/tasks/route.ts), so `data.tasks` is undefined and
          // `.map` throws:
          //   TypeError: Cannot read properties of undefined (reading 'map')
          const mapped = data.tasks.map((t: TaskSummary) => t);
          setTaskList(mapped);
        }
      } finally {
        if (!cancelled) setLoaded(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const visible =
    statusFilter === "all"
      ? taskList
      : taskList.filter((t) => t.status === statusFilter);

  return (
    <section>
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-semibold text-slate-900">
          {/* BUG #9: rendering user name via dangerouslySetInnerHTML.
              If the user sets their name to
                <img src=x onerror="alert('xss')">
              or a <script> tag, it executes. */}
          Welcome,{" "}
          <span
            dangerouslySetInnerHTML={{ __html: user?.name ?? "friend" }}
          />
        </h1>
        <Link
          href="/dashboard/new"
          className="inline-flex items-center justify-center px-4 py-2 rounded-md bg-slate-900 text-white text-sm font-medium hover:bg-slate-800"
        >
          New Task
        </Link>
      </div>

      <div className="mt-6 flex items-center gap-3 text-sm text-slate-600">
        <label htmlFor="statusFilter">Filter:</label>
        <select
          id="statusFilter"
          value={statusFilter}
          onChange={(e) =>
            setStatusFilter(e.target.value as typeof statusFilter)
          }
          className="rounded-md border border-slate-300 px-2 py-1 bg-white"
        >
          <option value="all">All</option>
          <option value="todo">Todo</option>
          <option value="in-progress">In Progress</option>
          <option value="done">Done</option>
        </select>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        {loaded && visible.length === 0 && (
          <p className="text-slate-500">No tasks to show.</p>
        )}
        {/* BUG #7: no `key` prop on the mapped element. React emits:
              "Warning: Each child in a list should have a unique "key" prop."
        */}
        {visible.map((task) => (
          <Link href={`/dashboard/${task.id}`}>
            <div className="task-card bg-white border border-slate-200 rounded-lg p-4 hover:border-slate-400">
              <div className="flex items-start justify-between gap-2">
                <h3 className="font-medium text-slate-900">{task.title}</h3>
                <span className="text-xs uppercase tracking-wide text-slate-500">
                  {task.status}
                </span>
              </div>
              <p className="mt-1 text-sm text-slate-600 line-clamp-2">
                {task.description}
              </p>
              <p className="mt-2 text-xs text-slate-400">
                {new Date(task.createdAt).toLocaleDateString()}
              </p>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
