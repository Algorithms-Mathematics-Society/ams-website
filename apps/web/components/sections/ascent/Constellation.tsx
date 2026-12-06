import Image from "next/image";
import { PLATES } from "@/content/ascentResults";

interface Props {
  team: string;
  className?: string;
  /** Rendered width in CSS pixels, so the browser requests an honest size. */
  displayWidth: number;
}

/** The plate for a team's constellation. Decorative, below the fold, lazy. */
export function Constellation({ team, className, displayWidth }: Props) {
  const plate = PLATES[team];
  if (!plate) return null;

  return (
    <Image
      src={plate.src}
      width={plate.width}
      height={plate.height}
      alt={plate.alt}
      sizes={`${displayWidth}px`}
      className={className}
    />
  );
}
