import Link from "next/link";

export default function LandingPage() {
  return (
    <section className="text-center py-16">
      <h1 className="text-5xl font-bold text-slate-900">TaskFlow</h1>
      <p className="mt-4 text-lg text-slate-600">
        A tiny, delightful task manager for people who get things done.
      </p>
      <div className="mt-8 flex items-center justify-center gap-4">
        <Link
          href="/signup"
          className="inline-flex items-center justify-center px-6 py-3 rounded-md bg-slate-900 text-white font-medium hover:bg-slate-800"
        >
          Sign Up
        </Link>
        <Link
          href="/login"
          className="inline-flex items-center justify-center px-6 py-3 rounded-md border border-slate-300 text-slate-900 font-medium hover:bg-slate-100"
        >
          Log In
        </Link>
      </div>
    </section>
  );
}
