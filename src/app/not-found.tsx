import Link from "next/link";
import { AppShell } from "@/components/layout/app-shell";
import { buttonVariants } from "@/components/ui/button";

export default function NotFound() {
  return (
    <AppShell>
      <div className="flex flex-col gap-4">
        <h1 className="font-heading text-2xl font-semibold">Page not found</h1>
        <p className="text-muted-foreground">
          This page does not exist, or you do not have access to it.
        </p>
        <div>
          <Link href="/" className={buttonVariants({ variant: "outline" })}>
            Back to start
          </Link>
        </div>
      </div>
    </AppShell>
  );
}
