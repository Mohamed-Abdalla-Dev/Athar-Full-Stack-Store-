"use server";

import { headers } from "next/headers";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { redirect } from "@/i18n/navigation";
import { routing, type AppLocale } from "@/i18n/routing";
import { hasLocale } from "next-intl";

export interface LoginActionState {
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
      error: isAr
        ? "يرجى إدخال بريد إلكتروني وكلمة مرور صحيحة"
        : "Please enter a valid email and password",
    };
  }

  const email = parsed.data.email;
  const password = parsed.data.password;

  try {
    // Better Auth + nextCookies() sets the HTTP-only session cookie automatically on the server
    await auth.api.signInEmail({
      body: { email, password },
      headers: await headers(),
    });
  } catch {
    return {
      error: isAr
        ? "البريد الإلكتروني أو كلمة المرور غير صحيحة"
        : "Invalid email or password",
    };
  }

  const target =
    parsed.data.redirectTo && parsed.data.redirectTo.startsWith("/")
      ? parsed.data.redirectTo
      : "/admin";

  redirect({ href: target, locale });
  return {};
}

export async function logoutAction(locale: AppLocale) {
  await auth.api.signOut({
    headers: await headers(),
  });
  redirect({ href: "/login", locale });
}
