import type { ReactNode } from "react";
import { DiscordIcon } from "./Icons";

/** Discord-branded call to action. `href` is a normal link (OAuth start or the invite). */
export function DiscordButton({ href, children, className = "", external = false }: { href: string; children: ReactNode; className?: string; external?: boolean }) {
  return (
    <a
      href={href}
      {...(external ? { target: "_blank", rel: "noreferrer" } : {})}
      className={`btn btn-primary px-6 py-3.5 text-[0.72rem] ${className}`}
    >
      <DiscordIcon className="h-5 w-5" /> {children}
    </a>
  );
}
