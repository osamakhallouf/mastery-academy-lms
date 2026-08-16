import { env } from "@/lib/env";

/**
 * Returns true only when userId matches the server-side teacher ID.
 * Public environment variables are intentionally excluded from authorization.
 */
export function isTeacher(userId?: string | null): boolean {
  const teacherId = env.TEACHER_USER_ID;
  if (!teacherId?.trim()) return false;
  return userId === teacherId;
}
