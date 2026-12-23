import { lazy, Suspense } from "react";
export default (load) => { const C = lazy(load); return (p) => <Suspense fallback={null}><C {...p} /></Suspense>; };
