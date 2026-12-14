/**
 * The light behind the glass: three still monochrome light pools, a faint
 * grid and a soft vignette. Purely decorative, so it is hidden from assistive
 * technology.
 *
 * The pools are static radial gradients. They used to drift forever with a
 * large blur filter, which kept the whole viewport repainting on weak
 * phones — the gradients now give the same look at no per-frame cost.
 */
export function AmbientBackground() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
    >
      <div className="absolute inset-0 bg-background" />
      <div className="absolute -top-40 left-1/2 h-[42rem] w-[42rem] -translate-x-1/2 rounded-full bg-[radial-gradient(circle,oklch(1_0_0_/_9%)_0%,transparent_62%)]" />
      <div className="absolute top-1/3 -left-48 h-[32rem] w-[32rem] rounded-full bg-[radial-gradient(circle,oklch(1_0_0_/_5%)_0%,transparent_65%)]" />
      <div className="absolute -right-40 bottom-0 h-[36rem] w-[36rem] rounded-full bg-[radial-gradient(circle,oklch(1_0_0_/_4%)_0%,transparent_65%)]" />
      <div className="absolute inset-0 bg-[linear-gradient(to_right,oklch(1_0_0_/_3%)_1px,transparent_1px),linear-gradient(to_bottom,oklch(1_0_0_/_3%)_1px,transparent_1px)] [mask-image:radial-gradient(ellipse_at_50%_20%,black,transparent_75%)] bg-[size:88px_88px]" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_0%,transparent_35%,oklch(0_0_0_/_55%)_100%)]" />
    </div>
  );
}
