import Image from "next/image";
import Link from "next/link";
import type { Locale } from "@/lib/i18n";

export function Logo({
  lang,
  size = 40,
  showWordmark = true,
}: {
  lang: Locale;
  size?: number;
  showWordmark?: boolean;
}) {
  return (
    <Link
      href={`/${lang}`}
      className="ltr inline-flex items-center gap-3"
      aria-label="packetandpixel"
    >
      <Image
        src="/brand/logo.webp"
        alt=""
        width={size}
        height={size}
        className="rounded-full"
        priority
      />
      {showWordmark && (
        <span className="text-lg font-semibold tracking-tight text-text">
          Packet<span className="text-brand">And</span>Pixel
        </span>
      )}
    </Link>
  );
}
