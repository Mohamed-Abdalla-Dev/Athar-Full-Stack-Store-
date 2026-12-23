import type { AppLocale } from "@/i18n/routing";
import type { Order } from "@/db/schema";
import { formatPrice } from "@/lib/format";
import { getCityLabel } from "@/lib/pricing";

type OrderStatus = Order["status"];
type PaymentMethod = Order["paymentMethod"];

export interface WhatsAppOrderPayload {
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  shippingCity: string;
  status: OrderStatus;
  paymentMethod: PaymentMethod;
  totalCents: number;
}

/**
 * Normalizes phone numbers into international digits for `https://wa.me/<digits>`.
 * Handles common local MENA/Libya formats cleanly:
 * - "0930226395"        -> "218930226395"
 * - "+218 0968185545"   -> "218968185545" (strips accidental trunk 0 after 218!)
 * - "+218 93-0226395"   -> "218930226395"
 * - "00218930226395"    -> "218930226395"
 */
export function normalizeWhatsAppPhone(
  rawPhone: string,
  defaultCountryCode: string = "218",
): string {
  let digits = rawPhone.replace(/\D/g, "");

  if (digits.startsWith("00")) {
    digits = digits.slice(2);
  }

  // Local Libyan number starting with 09...
  if (digits.startsWith("0") && digits.length <= 10) {
    digits = `${defaultCountryCode}${digits.slice(1)}`;
  }

  // Strip accidental trunk zero right after country code (e.g. 21809... -> 2189...)
  if (digits.startsWith(`${defaultCountryCode}0`)) {
    digits = `${defaultCountryCode}${digits.slice(defaultCountryCode.length + 1)}`;
  }

  return digits;
}

function getBaseSiteUrl(): string {
  if (typeof window !== "undefined" && window.location.origin) {
    return window.location.origin;
  }
  return (
    process.env.NEXT_PUBLIC_SITE_URL ||
    "https://athar-full-stack-store.vercel.app"
  ).replace(/\/+$/, "");
}

/**
 * Builds a tailored, polished Arabic or English WhatsApp message for every order stage.
 * Decoupled from UI so it can easily be reused by Meta WhatsApp Cloud API in the future.
 */
export function buildOrderStatusWhatsAppMessage(
  order: WhatsAppOrderPayload,
  locale: AppLocale,
): string {
  const isAr = locale === "ar";
  const cityLabel = getCityLabel(order.shippingCity, locale);
  const formattedTotal = formatPrice(order.totalCents, locale);
  const trackUrl = `${getBaseSiteUrl()}/${locale}/track-order?order=${encodeURIComponent(order.orderNumber)}`;

  if (isAr) {
    const statusBody: Record<OrderStatus, string> = {
      pending: `تم استلام طلبك رقم *${order.orderNumber}* من دار *أثر* بنجاح (الإجمالي: ${formattedTotal}). سنتواصل معك قريباً لتأكيد التوصيل إلى ${cityLabel}.`,
      confirmed:
        order.paymentMethod === "bank_transfer"
          ? `تم تأكيد استلام التحويل البنكي واعتماد طلبك رقم *${order.orderNumber}* من دار *أثر* بنجاح! جارٍ الآن تجهيز عطرك بعناية.`
          : `تم تأكيد طلبك رقم *${order.orderNumber}* من دار *أثر* (الإجمالي عند الاستلام: ${formattedTotal})، وجارٍ تجهيزه للشحن إلى ${cityLabel}.`,
      processing: `طلبك رقم *${order.orderNumber}* من دار *أثر* قيد التجهيز والتغليف الفاخر الآن، وسنبلغك فور تسليمه للمندوب.`,
      shipped: `بشرى سارة! خرج طلبك رقم *${order.orderNumber}* من دار *أثر* مع مندوب التوصيل إلى *${cityLabel}*${order.paymentMethod === "cod" ? ` (المبلغ عند الاستلام: ${formattedTotal})` : ""}.`,
      delivered: `تم تسليم طلبك رقم *${order.orderNumber}* من دار *أثر* بنجاح! نتمنى لك تجربة عطرية راقية تترك أثراً لا يُنسى، ويسعدنا سماع رأيك دائماً.`,
      cancelled: `نود إبلاغك بأنه تم إلغاء طلبك رقم *${order.orderNumber}* من دار *أثر*. إذا كان لديك أي استفسار يسعدنا خدمتك في أي وقت.`,
      refunded: `تم استرداد مبلغ طلبك رقم *${order.orderNumber}* (${formattedTotal}) من دار *أثر* بنجاح. شكراً لتفهمك وتواصلك معنا.`,
    };

    return [
      `مرحباً ${order.customerName} 🌿`,
      "",
      statusBody[order.status],
      "",
      `رابط تتبع طلبك: ${trackUrl}`,
      "— دار أثر للعطور الفاخرة (ATHAR)",
    ].join("\n");
  }

  const statusBodyEn: Record<OrderStatus, string> = {
    pending: `We have received your Maison ATHAR order *${order.orderNumber}* (Total: ${formattedTotal}). We will confirm delivery to ${cityLabel} shortly.`,
    confirmed:
      order.paymentMethod === "bank_transfer"
        ? `Your bank transfer for order *${order.orderNumber}* has been verified and confirmed! We are now preparing your fragrance.`
        : `Your Maison ATHAR order *${order.orderNumber}* is confirmed (Cash on Delivery: ${formattedTotal}) and being prepared for ${cityLabel}.`,
    processing: `Your Maison ATHAR order *${order.orderNumber}* is now being carefully packed and prepared for dispatch.`,
    shipped: `Great news! Your Maison ATHAR order *${order.orderNumber}* is out for delivery to *${cityLabel}*${order.paymentMethod === "cod" ? ` (Amount due on delivery: ${formattedTotal})` : ""}.`,
    delivered: `Your Maison ATHAR order *${order.orderNumber}* has been delivered! We hope you enjoy your fragrance and would love your feedback.`,
    cancelled: `Your Maison ATHAR order *${order.orderNumber}* has been cancelled. Please reply if you need any assistance.`,
    refunded: `Your refund for Maison ATHAR order *${order.orderNumber}* (${formattedTotal}) has been processed.`,
  };

  return [
    `Hello ${order.customerName},`,
    "",
    statusBodyEn[order.status],
    "",
    `Track your order: ${trackUrl}`,
    "— Maison ATHAR",
  ].join("\n");
}

/**
 * Generates a ready-to-open `https://wa.me/...` link for the merchant to notify a customer.
 */
export function buildAdminNotifyWhatsAppUrl(
  order: WhatsAppOrderPayload,
  locale: AppLocale,
): string {
  const phone = normalizeWhatsAppPhone(order.customerPhone);
  const message = buildOrderStatusWhatsAppMessage(order, locale);
  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
}

/**
 * Generates a ready-to-open `https://wa.me/...` link for a customer to confirm
 * their new order directly with the store's WhatsApp after checkout.
 */
export function buildCustomerConfirmWhatsAppUrl(params: {
  orderNumber: string;
  totalCents: number;
  paymentMethod: PaymentMethod;
  locale: AppLocale;
}): string {
  const storePhone = normalizeWhatsAppPhone(
    process.env.NEXT_PUBLIC_STORE_WHATSAPP || "218930226395",
  );
  const formattedTotal = formatPrice(params.totalCents, params.locale);
  const isAr = params.locale === "ar";

  const message = isAr
    ? `مرحباً دار أثر 🌿، قمت بتأكيد طلب جديد برقم *${params.orderNumber}* (الإجمالي: ${formattedTotal} — ${params.paymentMethod === "cod" ? "دفع عند الاستلام" : "تحويل بنكي مرفق بالإيصال"}).`
    : `Hello Maison ATHAR, I just placed order *${params.orderNumber}* (Total: ${formattedTotal} — ${params.paymentMethod === "cod" ? "Cash on Delivery" : "Bank Transfer with receipt"}).`;

  return `https://wa.me/${storePhone}?text=${encodeURIComponent(message)}`;
}
