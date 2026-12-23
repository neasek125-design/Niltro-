import { create } from "zustand";
import { persist } from "zustand/middleware";

export interface Line { key: string; slug: string; size: number; qty: number; build?: string; thumb?: string }
interface Shop {
  bag: Line[]; saved: string[]; record: number;
  add: (l: Omit<Line, "key" | "qty">) => void;
  qty: (key: string, d: number) => void;
  remove: (key: string) => void;
  clear: () => void;
  toggle: (slug: string) => void;
  setRecord: (n: number) => void;
}
export const useShop = create<Shop>()(
  persist(
    (set) => ({
      bag: [], saved: [], record: 0,
      add: (l) => set((s) => {
        const key = `${l.slug}/${l.size}/${l.build ?? ""}`;
        return s.bag.some((x) => x.key === key)
          ? { bag: s.bag.map((x) => (x.key === key ? { ...x, qty: Math.min(9, x.qty + 1) } : x)) }
          : { bag: [...s.bag, { ...l, key, qty: 1 }] };
      }),
      qty: (key, d) => set((s) => ({ bag: s.bag.map((x) => (x.key === key ? { ...x, qty: Math.max(1, Math.min(9, x.qty + d)) } : x)) })),
      remove: (key) => set((s) => ({ bag: s.bag.filter((x) => x.key !== key) })),
      clear: () => set({ bag: [] }),
      toggle: (slug) => set((s) => ({ saved: s.saved.includes(slug) ? s.saved.filter((x) => x !== slug) : [...s.saved, slug] })),
      setRecord: (record) => set({ record }),
    }),
    { name: "neither", version: 1, skipHydration: true }, // rehydrated in Shell, so server and client markup match
  ),
);

type Panel = null | "bag" | "search" | "menu";
interface UI { panel: Panel; quick: string | null; sound: boolean; bump: number; open: (p: Panel) => void; look: (s: string | null) => void; setSound: (b: boolean) => void; hit: () => void }
export const useUI = create<UI>((set) => ({
  panel: null, quick: null, sound: false, bump: 0,
  open: (panel) => set({ panel, quick: null }),
  look: (quick) => set({ quick }),
  setSound: (sound) => set({ sound }),
  hit: () => set((s) => ({ bump: s.bump + 1 })),
}));
