"use client";

import dynamic from "next/dynamic";
import type { LeafletMapProps } from "./LeafletMap";

const LeafletMapClient = dynamic(() => import("./LeafletMap"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full min-h-[300px] w-full items-center justify-center rounded-b-2xl bg-slate-100 text-xs font-medium text-slate-500 dark:bg-slate-800 dark:text-slate-300">
      Loading OpenStreetMap for Nagarbhavi...
    </div>
  ),
});

export function DynamicMap(props: LeafletMapProps) {
  return (
    <div className={props.heightClass ?? "h-[460px]"}>
      <LeafletMapClient {...props} heightClass="h-full" />
    </div>
  );
}
