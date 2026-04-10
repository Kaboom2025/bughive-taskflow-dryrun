"use client";

import Link from "next/link";
import { useState } from "react";

interface NavBarProps {
  userName?: string;
}

export function NavBar({ userName }: NavBarProps) {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header className="relative bg-white border-b border-slate-200">
      <div className="max-w-5xl mx-auto px-4 h-16 flex items-center justify-between">
        <Link href="/" className="font-semibold text-lg text-slate-900">
          TaskFlow
        </Link>

        <nav className="hidden md:flex items-center gap-6 text-sm text-slate-700">
          <Link href="/dashboard" className="hover:text-slate-900">
            Dashboard
          </Link>
          <Link href="/settings" className="hover:text-slate-900">
            Settings
          </Link>
          {userName ? (
            <span className="text-slate-500">Hi, {userName}</span>
          ) : (
            <Link href="/login" className="hover:text-slate-900">
              Log In
            </Link>
          )}
        </nav>

        <button
          type="button"
          aria-label="Toggle navigation"
          className="md:hidden inline-flex items-center justify-center w-10 h-10 text-slate-700"
          onClick={() => setMenuOpen((v) => !v)}
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="22"
            height="22"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <line x1="3" y1="6" x2="19" y2="6" />
            <line x1="3" y1="12" x2="19" y2="12" />
            <line x1="3" y1="18" x2="19" y2="18" />
          </svg>
        </button>
      </div>

      {menuOpen && (
        // BUG #5: mobile menu uses `absolute` positioning with no backdrop and no
        // content offset, so it overlaps the page content at 375px while the
        // underlying content remains visible and clickable. Should be a proper
        // overlay (fixed + backdrop) or should push content down.
        <nav className="md:hidden absolute top-16 left-0 w-full bg-white text-sm text-slate-700">
          <ul className="flex flex-col">
            <li>
              <Link
                href="/dashboard"
                className="block px-6 py-4 border-b border-slate-100"
                onClick={() => setMenuOpen(false)}
              >
                Dashboard
              </Link>
            </li>
            <li>
              <Link
                href="/settings"
                className="block px-6 py-4 border-b border-slate-100"
                onClick={() => setMenuOpen(false)}
              >
                Settings
              </Link>
            </li>
            {userName ? (
              <li className="px-6 py-4 text-slate-500">Hi, {userName}</li>
            ) : (
              <li>
                <Link
                  href="/login"
                  className="block px-6 py-4"
                  onClick={() => setMenuOpen(false)}
                >
                  Log In
                </Link>
              </li>
            )}
          </ul>
        </nav>
      )}
    </header>
  );
}
