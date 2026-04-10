import type { Metadata } from "next";
import "./globals.css";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { NavBar } from "@/components/NavBar";
import { getCurrentUser } from "@/lib/auth";

export const metadata: Metadata = {
  title: "TaskFlow",
  description: "A tiny task manager used by BugHive as a test harness.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = getCurrentUser();
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-50">
        <NavBar userName={user?.name} />
        <ErrorBoundary>
          <main className="max-w-5xl mx-auto px-4 py-8">{children}</main>
        </ErrorBoundary>
      </body>
    </html>
  );
}
