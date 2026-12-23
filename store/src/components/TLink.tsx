"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ComponentProps, MouseEvent } from "react";
import { cover } from "@/lib/wipe";
import { world } from "@/lib/world";
import { useUI } from "@/lib/store";
import { mix } from "@/lib/world";

/** Link that leaves through the tread print. `to` is the colour of the world on the other side. */
export function useGo() {
  const router = useRouter();
  return async (href: string, x: number, y: number, to?: string) => {
    if (href.split("?")[0] === location.pathname) { useUI.getState().open(null); router.push(href); return; }
    router.prefetch(href);
    await cover(x, y, to ?? mix(world.hex, world.ink, 0.12));
    useUI.getState().open(null);
    router.push(href);
  };
}
export function TLink({ to, onClick, href, ...p }: Omit<ComponentProps<typeof Link>, "href"> & { to?: string; href: string }) {
  const go = useGo();
  return (
    <Link href={href} {...p} onClick={(e: MouseEvent<HTMLAnchorElement>) => {
      onClick?.(e);
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
      e.preventDefault();
      const b = e.currentTarget.getBoundingClientRect();
      void go(href, e.clientX || b.x + b.width / 2, e.clientY || b.y + b.height / 2, to);
    }} />
  );
}
