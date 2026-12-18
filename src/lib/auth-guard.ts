import { headers } from "next/headers";
import { auth, type AuthSession } from "@/lib/auth";

export class AuthError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

/**
 * Reads the current authenticated session from request cookies/headers.
 * Remember: in Next.js 16 with cacheComponents, call this only inside
 * Route Handlers, Server Actions, or dynamic Server Components wrapped in <Suspense>.
 */
export async function getServerSession(): Promise<AuthSession | null> {
  return auth.api.getSession({
    headers: await headers(),
  });
}

/**
 * Ensures the caller is logged in AND has role === "admin".
 * Throws AuthError (401 or 403) otherwise.
 */
export async function requireAdmin(): Promise<AuthSession> {
  const session = await getServerSession();

  if (!session) {
    throw new AuthError("Authentication required", 401);
  }

  if (session.user.role !== "admin") {
    throw new AuthError("Admin access required", 403);
  }

  return session;
}
