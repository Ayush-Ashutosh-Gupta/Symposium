import type { Metadata } from "next";
import type { ReactNode } from "react";
import { FocusHourglass } from "@/components/liquid-glass/focus-hourglass";
import { LiquidTabs } from "@/components/liquid-glass/liquid-tabs";
import { LiveDownload } from "@/components/liquid-glass/live-download";
import { MagneticSave } from "@/components/liquid-glass/magnetic-save";
import { NotificationStack } from "@/components/liquid-glass/notification-stack";
import { SplitConfirm } from "@/components/liquid-glass/split-confirm";
import { IntroReplay } from "@/components/experience/intro-replay";

export const metadata: Metadata = {
  title: "Interface lab",
  description:
    "The liquid-glass primitives of Symposium: notification stack, focus hourglass, liquid tabs, split confirm, live download and magnetic save.",
};

type ShowcaseProps = {
  id: string;
  index: string;
  title: string;
  description: string;
  children: ReactNode;
  className?: string;
};

function Showcase({
  id,
  index,
  title,
  description,
  children,
  className,
}: ShowcaseProps) {
  return (
    <section
      id={id}
      className={`glass glass-edge-line relative flex scroll-mt-28 flex-col gap-6 overflow-hidden rounded-[2rem] p-6 sm:p-8 ${className ?? ""}`}
    >
      <header className="flex flex-col gap-1.5">
        <span className="font-mono text-[0.6rem] tracking-[0.28em] text-muted-foreground uppercase">
          {index}
        </span>
        <h2 className="text-base font-medium tracking-tight">{title}</h2>
        <p className="max-w-sm text-xs leading-relaxed text-muted-foreground">
          {description}
        </p>
      </header>
      <div className="grid flex-1 place-items-center py-2">{children}</div>
    </section>
  );
}

export default function InterfaceLabPage() {
  return (
    <div className="flex flex-col gap-10">
      <header className="flex flex-col gap-4">
        <span className="glass inline-flex w-fit items-center gap-2 rounded-full px-3.5 py-1.5 text-[0.62rem] tracking-[0.26em] text-muted-foreground uppercase">
          Interface lab
        </span>
        <h1 className="max-w-2xl text-3xl leading-tight font-semibold tracking-[-0.03em] text-balance sm:text-4xl">
          Six glass primitives, one monochrome language.
        </h1>
        <p className="max-w-xl text-sm leading-relaxed text-muted-foreground">
          Every surface is a lit edge over blurred light. Motion comes from
          springs and pointer physics, not from decoration. Try each one: hover,
          press, drag the pointer across.
        </p>
        <IntroReplay />
      </header>

      <div className="grid gap-5 lg:grid-cols-2">
        <Showcase
          id="notifications"
          index="01 — Notification Stack"
          title="Notifications"
          description="Cards sit in a pile. Hover lifts one, dismiss collapses it, a new item drops in from the top."
        >
          <NotificationStack />
        </Showcase>

        <Showcase
          id="hourglass"
          index="02 — Focus Hourglass"
          title="Focus session"
          description="The sand is the progress bar. Start the timer and watch the upper chamber drain into the lower one."
        >
          <FocusHourglass />
        </Showcase>

        <Showcase
          id="tabs"
          index="03 — Liquid Tabs"
          title="Sections"
          description="The indicator is a spring. Its velocity stretches the drop while it travels."
        >
          <LiquidTabs />
        </Showcase>

        <Showcase
          id="split-confirm"
          index="04 — Split Confirm"
          title="Destructive actions"
          description="A single capsule breaks into Cancel and Confirm, then seals the result."
        >
          <SplitConfirm />
        </Showcase>

        <Showcase
          id="download"
          index="05 — Live Download"
          title="Transfer"
          description="A condensation ring, a travelling droplet and a live percentage."
        >
          <LiveDownload />
        </Showcase>

        <Showcase
          id="magnetic-save"
          index="06 — Magnetic Save"
          title="Save state"
          description="The capsule leans toward the pointer and locks into the saved state."
        >
          <MagneticSave />
        </Showcase>
      </div>

      <section className="glass-quiet flex flex-col gap-2 rounded-2xl px-5 py-4 text-xs leading-relaxed text-muted-foreground">
        <p>
          These primitives are presentation only. They hold no product data and
          no placeholder records. Later milestones connect them to real
          entities, timers and transfers.
        </p>
        <p>
          Reduced motion is respected: springs settle instantly and the intro
          sequence is skipped.
        </p>
      </section>
    </div>
  );
}
