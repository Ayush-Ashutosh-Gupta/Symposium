/**
 * The light behind the glass: three still monochrome light pools, a faint
 * pattern and a soft vignette. Purely decorative, so it is hidden from
 * assistive technology.
 *
 * The pools are static radial gradients. They used to drift forever with a
 * large blur filter, which kept the whole viewport repainting on weak
 * phones — the gradients now give the same look at no per-frame cost.
 *
 * The pattern layer is one element whose image comes from globals.css. The
 * data-pattern attribute on the root element picks a grid or a dot field,
 * and both take their colour from the active theme tokens, so a switch is
 * one attribute write and the browser repaints one still layer.
 */
export function AmbientBackground() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
    >
      <div className="absolute inset-0 bg-background" />
      <div className="absolute -top-40 left-1/2 h-[42rem] w-[42rem] -translate-x-1/2 rounded-full bg-[radial-gradient(circle,var(--glass-highlight)_0%,transparent_62%)]" />
      <div className="absolute top-1/3 -left-48 h-[32rem] w-[32rem] rounded-full bg-[radial-gradient(circle,var(--glass-highlight)_0%,transparent_65%)]" />
      <div className="absolute -right-40 bottom-0 h-[36rem] w-[36rem] rounded-full bg-[radial-gradient(circle,var(--glass-highlight)_0%,transparent_65%)]" />
      <div className="ambient-pattern absolute inset-0" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_0%,transparent_35%,var(--glass-shadow)_100%)]" />
    </div>
  );
}
