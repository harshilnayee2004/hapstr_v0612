import { useAuth } from "@/lib/AuthContext";

/**
 * Returns the current authenticated user from AuthContext.
 * Use this in /app/* pages to scope data queries to the logged-in realtor.
 */
export function useCurrentUser() {
  const { user } = useAuth();
  return user;
}