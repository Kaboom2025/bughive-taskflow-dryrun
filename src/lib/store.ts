// In-memory store for TaskFlow test harness.
// Resets whenever the dev server restarts. No database, no persistence.

export interface User {
  id: string;
  name: string;
  email: string;
  password: string; // plaintext is fine — this is a test app
}

export type TaskStatus = "todo" | "in-progress" | "done";

export interface Task {
  id: string;
  userId: string;
  title: string;
  description: string;
  status: TaskStatus;
  createdAt: string;
}

const globalStore = globalThis as unknown as {
  __taskflow_users?: User[];
  __taskflow_tasks?: Task[];
  __taskflow_seeded?: boolean;
};

function seed(): void {
  if (globalStore.__taskflow_seeded) return;
  globalStore.__taskflow_users = [
    {
      id: "1",
      name: "Demo User",
      email: "demo@example.com",
      password: "password123",
    },
  ];
  globalStore.__taskflow_tasks = [
    {
      id: "t1",
      userId: "1",
      title: "Write project brief",
      description: "Summarize goals for the Q3 launch.",
      status: "todo",
      createdAt: new Date("2026-04-01T09:00:00Z").toISOString(),
    },
    {
      id: "t2",
      userId: "1",
      title: "Review pull requests",
      description: "Clear the review backlog for the API rewrite.",
      status: "in-progress",
      createdAt: new Date("2026-04-02T10:30:00Z").toISOString(),
    },
    {
      id: "t3",
      userId: "1",
      title: "Draft onboarding email",
      description: "New hire starts Monday.",
      status: "todo",
      createdAt: new Date("2026-04-03T14:15:00Z").toISOString(),
    },
    {
      id: "t4",
      userId: "1",
      title: "Update dependency versions",
      description: "Bump Next and React, check for breakages.",
      status: "done",
      createdAt: new Date("2026-04-04T16:45:00Z").toISOString(),
    },
    {
      id: "t5",
      userId: "1",
      title: "Record release notes",
      description: "Highlight the three largest features.",
      status: "todo",
      createdAt: new Date("2026-04-05T08:00:00Z").toISOString(),
    },
  ];
  globalStore.__taskflow_seeded = true;
}

seed();

export function getUsers(): User[] {
  return globalStore.__taskflow_users ?? [];
}

export function getTasks(): Task[] {
  return globalStore.__taskflow_tasks ?? [];
}

export function getUserByEmail(email: string): User | undefined {
  return getUsers().find((u) => u.email === email);
}

export function getUserById(id: string): User | undefined {
  return getUsers().find((u) => u.id === id);
}

export function createUser(input: Omit<User, "id">): User {
  const user: User = { id: String(getUsers().length + 1), ...input };
  getUsers().push(user);
  return user;
}

export function updateUser(id: string, patch: Partial<Omit<User, "id">>): User | undefined {
  const user = getUserById(id);
  if (!user) return undefined;
  Object.assign(user, patch);
  return user;
}

export function getTasksForUser(userId: string): Task[] {
  return getTasks().filter((t) => t.userId === userId);
}

export function getTaskById(id: string): Task | undefined {
  return getTasks().find((t) => t.id === id);
}

export function createTask(input: Omit<Task, "id" | "createdAt">): Task {
  const task: Task = {
    id: `t${Date.now()}`,
    createdAt: new Date().toISOString(),
    ...input,
  };
  getTasks().push(task);
  return task;
}

export function updateTask(id: string, patch: Partial<Omit<Task, "id" | "userId" | "createdAt">>): Task | undefined {
  const task = getTaskById(id);
  if (!task) return undefined;
  Object.assign(task, patch);
  return task;
}

export function deleteTask(id: string): boolean {
  const tasks = getTasks();
  const index = tasks.findIndex((t) => t.id === id);
  if (index === -1) return false;
  tasks.splice(index, 1);
  return true;
}
