// In-page stand-in for the router and `location`, for hosts that serve one page only (see build.mjs).
import { useSyncExternalStore } from "react";
const subs = new Set();
const here = { path: "/he/", search: "" };
const tell = () => subs.forEach((f) => f());
const apply = (u) => { const x = new URL(u, "https://x"); here.path = x.pathname; here.search = x.search; const l = here.path.split("/")[1]; document.documentElement.lang = l; document.documentElement.dir = l === "he" ? "rtl" : "ltr"; };
export const __nav = {
  get pathname() { return here.path; }, get search() { return here.search; }, get href() { return "https://x" + here.path + here.search; }, get origin() { return "https://x"; },
  replace(u) { const x = new URL(String(u), "https://x"); here.path = x.pathname; here.search = x.search; try { history.replaceState({ to: here.path + here.search }, ""); } catch { /* sandboxed */ } },
};
const push = (u) => { try { history.pushState({ to: u }, ""); } catch { /* sandboxed */ } apply(u); tell(); };
export function start() {
  let l = null; try { l = localStorage.getItem("neither-lang"); } catch { /* private mode */ }
  apply(`/${l === "en" ? "en" : "he"}/`); try { history.replaceState({ to: here.path }, ""); } catch { /* sandboxed */ }
  addEventListener("popstate", (e) => { if (e.state?.to) { apply(e.state.to); tell(); } });
}
const router = { push, replace: (u) => { apply(u); tell(); }, prefetch() {}, back: () => history.back() };
export const useRouter = () => router;
export const usePathname = () => useSyncExternalStore((f) => (subs.add(f), () => subs.delete(f)), () => here.path);
export const useSearchParams = () => new URLSearchParams(here.search);
export default function Link({ href, prefetch, scroll, replace, ...p }) { return <a href={href} {...p} />; }
