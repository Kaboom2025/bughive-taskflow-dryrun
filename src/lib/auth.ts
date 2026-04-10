import { cookies } from "next/headers";
import { getUserById, type User } from "./store";

const COOKIE_NAME = "taskflow_user";

export function setUserCookie(userId: string): void {
  cookies().set(COOKIE_NAME, userId, {
    httpOnly: false,
    sameSite: "lax",
    path: "/",
  });
}

export function clearUserCookie(): void {
  cookies().delete(COOKIE_NAME);
}

export function getCurrentUserId(): string | undefined {
  return cookies().get(COOKIE_NAME)?.value;
}

export function getCurrentUser(): User | undefined {
  const id = getCurrentUserId();
  if (!id) return undefined;
  return getUserById(id);
}
