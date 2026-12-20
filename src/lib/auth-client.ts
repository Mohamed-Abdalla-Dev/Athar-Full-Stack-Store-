import { createAuthClient } from "better-auth/react";

// Omit baseURL so Better Auth automatically uses the current origin (/api/auth)
export const authClient = createAuthClient();

export const { signIn, signUp, signOut, useSession } = authClient;
