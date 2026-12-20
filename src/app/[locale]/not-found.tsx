import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";

export default function NotFoundPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-background px-6 text-center">
      <p className="font-mono text-xs font-semibold tracking-[0.3em] text-gold">
        404
      </p>
      <h1 className="mt-3 font-serif text-4xl font-medium text-foreground">
        ATHAR | أثر
      </h1>
      <p className="mt-3 max-w-md text-sm text-muted-foreground">
        الصفحة التي تبحث عنها غير موجودة / The page you are looking for could
        not be found.
      </p>
      <div className="mt-7 flex gap-3">
        <Link href="/">
          <Button className="rounded-full px-7">الرئيسية / Home</Button>
        </Link>
        <Link href="/shop">
          <Button variant="outline" className="rounded-full px-7">
            المتجر / Shop
          </Button>
        </Link>
      </div>
    </main>
  );
}
