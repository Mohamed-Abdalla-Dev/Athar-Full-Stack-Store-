"use client";

import { useActionState, useState, useTransition } from "react";
import { useLocale } from "next-intl";
import { Loader2, Plus, Power, Trash2 } from "lucide-react";
import { toast } from "sonner";
import type { AppLocale } from "@/i18n/routing";
import type { Coupon } from "@/db/schema";
import {
  createCouponAction,
  deleteCouponAction,
  toggleCouponAction,
} from "@/actions/admin";
import { formatPrice } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export function CouponsManager({
  initialCoupons,
}: {
  initialCoupons: Coupon[];
}) {
  const locale = useLocale() as AppLocale;
  const isAr = locale === "ar";
  const [isPending, startTransition] = useTransition();

  const [code, setCode] = useState("");
  const [type, setType] = useState<"percentage" | "fixed">("percentage");
  const [value, setValue] = useState("10");
  const [minOrder, setMinOrder] = useState("50");
  const [maxUses, setMaxUses] = useState("100");

  const [, createFormAction, isCreating] = useActionState(async () => {
    const numericValue = Number(value);
    const res = await createCouponAction({
      code,
      type,
      value:
        type === "percentage"
          ? Math.round(numericValue)
          : Math.round(numericValue * 100),
      minOrderCents: Math.round((Number(minOrder) || 0) * 100),
      maxUses: maxUses ? Number(maxUses) : null,
    });

    if (!res.ok) {
      toast.error(res.error ?? "Failed to create coupon");
      return { ok: false };
    }

    toast.success(isAr ? "تم إنشاء كوبون الخصم" : "Coupon created");
    setCode("");
    return { ok: true };
  }, null);

  const handleToggle = (coupon: Coupon) => {
    startTransition(async () => {
      const res = await toggleCouponAction(coupon.id, !coupon.isActive);
      if (!res.ok) {
        toast.error(res.error ?? "Failed to update coupon");
        return;
      }
      toast.success(isAr ? "تم تحديث حالة الكوبون" : "Coupon updated");
    });
  };

  const handleDelete = (coupon: Coupon) => {
    if (
      !window.confirm(
        isAr ? `حذف كوبون ${coupon.code}؟` : `Delete ${coupon.code}?`,
      )
    ) {
      return;
    }

    startTransition(async () => {
      const res = await deleteCouponAction(coupon.id);
      if (!res.ok) {
        toast.error(res.error ?? "Failed to delete coupon");
        return;
      }
      toast.success(isAr ? "تم حذف الكوبون" : "Coupon deleted");
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">
          {isAr ? "كوبونات الخصم" : "Discount Coupons"}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {isAr
            ? "أنشئ أكواد خصم موسمية بنسبة مئوية أو مبلغ ثابت وحدد حد الاستخدام"
            : "Create percentage or fixed discount codes with usage limits"}
        </p>
      </div>

      {/* Create Coupon Card */}
      <Card className="rounded-2xl border-slate-200 bg-white">
        <CardHeader className="pb-3">
          <CardTitle className="text-base">
            {isAr ? "إنشاء كوبون جديد" : "Create New Coupon"}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form
            action={createFormAction}
            className="grid items-end gap-4 sm:grid-cols-2 lg:grid-cols-6"
          >
            <div className="space-y-1.5">
              <Label>{isAr ? "الكود" : "Code"}</Label>
              <Input
                required
                dir="ltr"
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder="EID20"
              />
            </div>

            <div className="space-y-1.5">
              <Label>{isAr ? "النوع" : "Type"}</Label>
              <select
                value={type}
                onChange={(e) =>
                  setType(e.target.value as "percentage" | "fixed")
                }
                className="h-9 w-full rounded-lg border border-input bg-background px-3 text-sm"
              >
                <option value="percentage">
                  {isAr ? "نسبة مئوية (%)" : "Percentage (%)"}
                </option>
                <option value="fixed">
                  {isAr ? "مبلغ ثابت ($)" : "Fixed Amount ($)"}
                </option>
              </select>
            </div>

            <div className="space-y-1.5">
              <Label>
                {type === "percentage"
                  ? isAr
                    ? "النسبة (%)"
                    : "Percent (%)"
                  : isAr
                    ? "المبلغ ($)"
                    : "Amount ($)"}
              </Label>
              <Input
                required
                type="number"
                min="1"
                max={type === "percentage" ? "100" : undefined}
                dir="ltr"
                value={value}
                onChange={(e) => setValue(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label>{isAr ? "الحد الأدنى ($)" : "Min Order ($)"}</Label>
              <Input
                type="number"
                min="0"
                dir="ltr"
                value={minOrder}
                onChange={(e) => setMinOrder(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label>{isAr ? "أقصى استخدام" : "Max Uses"}</Label>
              <Input
                type="number"
                min="1"
                dir="ltr"
                value={maxUses}
                onChange={(e) => setMaxUses(e.target.value)}
              />
            </div>

            <Button
              type="submit"
              disabled={isCreating}
              className="h-9 rounded-xl"
            >
              {isCreating ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Plus className="h-4 w-4" />
              )}
              <span>{isAr ? "إضافة" : "Create"}</span>
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Coupons Table */}
      <Card className="rounded-2xl border-slate-200 bg-white">
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{isAr ? "الكود" : "Code"}</TableHead>
                <TableHead>{isAr ? "الخصم" : "Discount"}</TableHead>
                <TableHead>{isAr ? "الحد الأدنى" : "Min Order"}</TableHead>
                <TableHead>{isAr ? "الاستخدام" : "Usage"}</TableHead>
                <TableHead>{isAr ? "الحالة" : "Status"}</TableHead>
                <TableHead className="text-end">
                  {isAr ? "إجراءات" : "Actions"}
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {initialCoupons.map((c) => (
                <TableRow key={c.id}>
                  <TableCell className="font-mono font-semibold">
                    {c.code}
                  </TableCell>
                  <TableCell>
                    {c.type === "percentage"
                      ? `${c.value}%`
                      : formatPrice(c.value, locale)}
                  </TableCell>
                  <TableCell>{formatPrice(c.minOrderCents, locale)}</TableCell>
                  <TableCell className="font-mono text-xs">
                    {c.usedCount} / {c.maxUses ?? "∞"}
                  </TableCell>
                  <TableCell>
                    <Badge variant={c.isActive ? "default" : "secondary"}>
                      {c.isActive
                        ? isAr
                          ? "مفعّل"
                          : "Active"
                        : isAr
                          ? "موقوف"
                          : "Paused"}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-end">
                    <div className="inline-flex gap-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        disabled={isPending}
                        onClick={() => handleToggle(c)}
                        aria-label="Toggle status"
                      >
                        <Power className="h-4 w-4" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        disabled={isPending}
                        onClick={() => handleDelete(c)}
                        aria-label="Delete coupon"
                      >
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
