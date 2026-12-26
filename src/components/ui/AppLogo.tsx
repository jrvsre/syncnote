import { cn } from "@/lib/cn";

interface AppLogoProps {
  className?: string;
}

/**
 * Brand mark used in the shell, loading state, and empty editor.
 * Decorative: nearby text already names the product.
 * The source SVG includes a white margin, so the image is scaled to fill
 * the rounded square.
 */
export function AppLogo({ className }: AppLogoProps) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-flex shrink-0 overflow-hidden rounded-[22%]",
        className,
      )}
    >
      {/* Favicon SVG; next/image does not optimize SVG. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/icon.svg"
        alt=""
        className="size-full scale-[1.34] object-cover"
      />
    </span>
  );
}
