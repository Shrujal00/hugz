import type { AnchorHTMLAttributes } from "react";
import type { Route } from "@/lib/platform";
import { navigate } from "../router";

export default function Link({ href, onClick, ...rest }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) {
  const inApp = href === "/app" || href === "/login" || href === "/signup";
  return (
    <a
      {...rest}
      href={inApp ? href : `${window.__HUGZ_API__}${href}`}
      target={inApp ? undefined : "_blank"}
      rel={inApp ? undefined : "noreferrer"}
      onClick={(e) => {
        onClick?.(e);
        if (inApp && !e.defaultPrevented) {
          e.preventDefault();
          navigate(href as Route);
        }
      }}
    />
  );
}
