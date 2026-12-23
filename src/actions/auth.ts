"use server";

import { cookies, headers } from "next/headers";
import { hasLocale } from "next-intl";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { routing, type AppLocale } from "@/i18n/routing";

export interface LoginActionState {
  ok?: boolean;
  error?: string;
  redirectUrl?: string;
}

export interface LogoutActionState {
  ok?: boolean;
  error?: string;
}

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email()),
  password: z.string().min(1),
  redirectTo: z.string().optional(),
  locale: z.string().optional(),
});

export async function loginAction(
  _prevState: LoginActionState,
  formData: FormData,
): Promise<LoginActionState> {
  const rawLocale = String(formData.get("locale") ?? "ar");
  const locale: AppLocale = hasLocale(routing.locales, rawLocale)
    ? rawLocale
    : "ar";
  const isAr = locale === "ar";

  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
    redirectTo: formData.get("redirectTo") ?? undefined,
    locale,
  });

  if (!parsed.success) {
    return {
      ok: false,
      error: isAr
        ? "يرجى إدخال بريد إلكتروني وكلمة مرور صحيحة"
        : "Please enter a valid email and password",
    };
  }

  const target =
    parsed.data.redirectTo &&
    parsed.data.redirectTo.startsWith("/") &&
    !parsed.data.redirectTo.startsWith("//")
      ? parsed.data.redirectTo
      : "/admin";

  try {
    // Better Auth + nextCookies() attaches the HTTP-only Set-Cookie header to this response
    const res = await auth.api.signInEmail({
      body: {
        email: parsed.data.email,
        password: parsed.data.password,
      },
      headers: await headers(),
    });

    const userRole = (res.user as { role?: string }).role;
    if (target.startsWith("/admin") && userRole !== "admin") {
      await auth.api.signOut({ headers: await headers() }).catch(() => {});
      return {
        ok: false,
        error: isAr
          ? "هذا الحساب لا يملك صلاحية الدخول إلى لوحة الإدارة"
          : "This account does not have admin permissions",
      };
    }
  } catch {
    return {
      ok: false,
      error: isAr
        ? "البريد الإلكتروني أو كلمة المرور غير صحيحة"
        : "Invalid email or password",
    };
  }

  /**
   * IMPORTANT Next.js 16 + Better Auth pattern:
   * Return `{ ok: true, redirectUrl }` instead of calling server `redirect()`
   * right after `cookies().set()`. That lets the browser commit the new HTTP-only
   * session cookie first, then navigate cleanly with the fresh cookie in `headers()`!
   */
  return {
    ok: true,
    redirectUrl: `/${locale}${target}`,
  };
}

export async function logoutAction(): Promise<LogoutActionState> {
  try {
    // 1. Revoke the session row inside Neon PostgreSQL via Better Auth
    await auth.api.signOut({
      headers: await headers(),
    });
  } catch {
    // Even if session was already expired, still clear browser cookies below
  }

  // 2. Explicitly clear both local and secure Better Auth cookie variants
  const cookieStore = await cookies();
  cookieStore.delete("better-auth.session_token");
  cookieStore.delete("__Secure-better-auth.session_token");
  cookieStore.delete("better-auth.session_data");
  cookieStore.delete("__Secure-better-auth.session_data");

  return { ok: true };
}
