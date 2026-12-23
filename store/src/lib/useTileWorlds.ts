"use client";
import { useEffect, type RefObject } from "react";
import { HOUSE, setWorld } from "./world";

/** The page takes the colour of whichever shoe is crossing the middle of the screen. `key` re-arms it when the list changes. */
export function useTileWorlds(ref: RefObject<HTMLElement | null>, key: string) {
  useEffect(() => {
    const tiles = Array.from(ref.current?.querySelectorAll<HTMLElement>("[data-world]") ?? []);
    if (!tiles.length) { setWorld(HOUSE); return; }
    if (scrollY < innerHeight * 0.4) setWorld(tiles[0].dataset.world!);
    const seen = new Set<Element>();
    const io = new IntersectionObserver((es) => {
      es.forEach((e) => (e.isIntersecting ? seen.add(e.target) : seen.delete(e.target)));
      if (scrollY < innerHeight * 0.2) return;
      const first = tiles.find((x) => seen.has(x));
      if (first) setWorld(first.dataset.world!);
    }, { rootMargin: "-46% 0px -46% 0px" });
    tiles.forEach((x) => io.observe(x));
    return () => io.disconnect();
  }, [ref, key]);
}
