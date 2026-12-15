import { siteConfig } from "@/config/site";

export function BrandName({ className }: { className?: string }) {
  const name = siteConfig.name;
  const index = name.toLowerCase().indexOf("i");
  if (index < 0) {
    return <span className={className}>{name}</span>;
  }
  const before = name.slice(0, index);
  const letter = name.slice(index, index + 1);
  const after = name.slice(index + 1);

  return (
    <span className={className}>
      {before}
      <span className="font-medium text-cyan-600 dark:text-cyan-300">
        {letter}
      </span>
      {after}
    </span>
  );
}
