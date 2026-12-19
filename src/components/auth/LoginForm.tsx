"use client";

import { useState, type FormEvent } from "react";
import { useLocale } from "next-intl";
import { Loader2, Lock, Mail } from "lucide-react";
import { toast } from "sonner";
import { signIn } from "@/lib/auth-client";
import { Link, useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { AppLocale } from "@/i18n/routing";

interface LoginFormProps {
  redirectTo?: string;
}

export function LoginForm({ redirectTo = "/admin" }: LoginFormProps) {
  const locale = useLocale() as AppLocale;
  const router = useRouter();
  const isAr = locale === "ar";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      const { error } = await signIn.email({
        email: email.trim().toLowerCase(),
        password,
      });

      if (error) {
        toast.error(
          isAr
            ? "البريد الإلكتروني أو كلمة المرور غير صحيحة"
            : error.message || "Invalid email or password",
        );
        setIsLoading(false);
        return;
      }

      toast.success(isAr ? "تم تسجيل الدخول بنجاح" : "Signed in successfully");
      router.push(redirectTo);
      router.refresh();
    } catch {
      toast.error(
        isAr ? "حدث خطأ أثناء تسجيل الدخول" : "Something went wrong",
      );
      setIsLoading(false);
    }
  };

  return (
    <div className="w-full max-w-md rounded-2xl border border-border bg-card p-8 shadow-sm">
      <div className="mb-8 text-center">
        <Link
          href="/"
          className="inline-block font-serif text-3xl font-semibold tracking-wider text-foreground"
        >
          ATHAR <span className="text-gold">|</span> أثر
        </Link>
        <h1 className="mt-4 text-xl font-semibold text-foreground">
          {isAr ? "تسجيل الدخول إلى لوحة الإدارة" : "Sign in to ATHAR Admin"}
        </h1>
        <p className="mt-1.5 text-sm text-muted-foreground">
          {isAr
            ? "أدخل بيانات حساب التاجر لإدارة المنتجات والطلبات"
            : "Enter your merchant credentials to manage store operations"}
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="login-email">
            {isAr ? "البريد الإلكتروني" : "Email Address"}
          </Label>
          <div className="relative">
            <Mail className="pointer-events-none absolute top-1/2 start-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="login-email"
              type="email"
              dir="ltr"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@athar.store"
              className="ps-9"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="login-password">
            {isAr ? "كلمة المرور" : "Password"}
          </Label>
          <div className="relative">
            <Lock className="pointer-events-none absolute top-1/2 start-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="login-password"
              type="password"
              dir="ltr"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="ps-9"
            />
          </div>
        </div>

        <Button
          type="submit"
          disabled={isLoading}
          className="mt-2 h-11 w-full rounded-xl"
        >
          {isLoading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>{isAr ? "جاري الدخول..." : "Signing in..."}</span>
            </>
          ) : (
            <span>{isAr ? "تسجيل الدخول" : "Sign In"}</span>
          )}
        </Button>
      </form>

      <div className="mt-6 text-center">
        <Link
          href="/"
          className="text-xs font-medium text-muted-foreground transition hover:text-foreground"
        >
          {isAr ? "← العودة إلى واجهة المتجر" : "← Back to Storefront"}
        </Link>
      </div>
    </div>
  );
}
