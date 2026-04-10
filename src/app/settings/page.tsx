"use client";

import { useEffect, useState, type FormEvent } from "react";

interface Profile {
  name: string;
  email: string;
  theme: "light" | "dark";
}

export default function SettingsPage() {
  // BUG #4: plain React state with no dirty tracking, no `beforeunload`
  // listener, and no unsaved-changes warning. If the user edits a field
  // and then clicks the Dashboard nav link before clicking Save, the
  // edited value is silently lost on navigation.
  const [profile, setProfile] = useState<Profile>({
    name: "",
    email: "",
    theme: "light",
  });
  const [loaded, setLoaded] = useState(false);
  const [savedAt, setSavedAt] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const res = await fetch("/api/user");
      if (cancelled) return;
      if (res.ok) {
        const data = await res.json();
        if (data.user) {
          setProfile({
            name: data.user.name ?? "",
            email: data.user.email ?? "",
            theme: data.user.theme ?? "light",
          });
        }
      }
      setLoaded(true);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const res = await fetch("/api/user", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(profile),
    });
    if (res.ok) {
      setSavedAt(new Date().toLocaleTimeString());
    }
  };

  if (!loaded) return <p className="text-slate-500">Loading...</p>;

  return (
    <section className="max-w-xl">
      <h1 className="text-2xl font-semibold text-slate-900">Settings</h1>

      <form onSubmit={handleSubmit} className="mt-6 space-y-4 bg-white border border-slate-200 rounded-lg p-6">
        <div>
          <label htmlFor="name" className="block text-sm text-slate-700">
            Name
          </label>
          <input
            id="name"
            type="text"
            className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
            value={profile.name}
            onChange={(e) => setProfile({ ...profile, name: e.target.value })}
          />
        </div>
        <div>
          <label htmlFor="email" className="block text-sm text-slate-700">
            Email
          </label>
          <input
            id="email"
            type="text"
            className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
            value={profile.email}
            onChange={(e) => setProfile({ ...profile, email: e.target.value })}
          />
        </div>
        <div>
          <label htmlFor="theme" className="block text-sm text-slate-700">
            Theme
          </label>
          <select
            id="theme"
            className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 bg-white"
            value={profile.theme}
            onChange={(e) =>
              setProfile({
                ...profile,
                theme: e.target.value as Profile["theme"],
              })
            }
          >
            <option value="light">Light</option>
            <option value="dark">Dark</option>
          </select>
        </div>

        <button
          type="submit"
          className="rounded-md bg-slate-900 text-white font-medium py-2 px-4"
        >
          Save
        </button>

        {savedAt && (
          <p className="text-sm text-green-700">Saved at {savedAt}</p>
        )}
      </form>
    </section>
  );
}
