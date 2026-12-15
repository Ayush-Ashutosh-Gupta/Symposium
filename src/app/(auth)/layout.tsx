import type { ReactNode } from "react";
import Link from "next/link";
import Image from "next/image";
import { studioCredit } from "@/config/site";
import { BrandName } from "@/components/brand/brand-name";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-full flex-1 flex-col">
      <header className="mx-auto w-full max-w-6xl px-6 py-6">
        <Link href="/" className="group inline-flex items-center gap-2.5">
          <Image
            src="/favicon.ico"
            alt=""
            width={20}
            height={20}
            className="size-5 shrink-0 rounded-full"
          />
          <span className="text-xs font-medium tracking-[0.26em] text-foreground uppercase">
            <BrandName />
          </span>
        </Link>
      </header>
      <main className="mx-auto flex w-full max-w-md flex-1 items-center px-4 pb-16">
        {children}
      </main>
      <footer className="mx-auto w-full max-w-6xl px-4 pb-8 sm:px-6">
        <p className="text-center font-mono text-[0.6rem] tracking-[0.2em] text-muted-foreground uppercase">
          {studioCredit}
        </p>
      </footer>
    </div>
  );
}
