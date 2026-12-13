"use client";

import { Loader2 } from "lucide-react";
import dynamic from "next/dynamic";
import type { FlipbookReaderProps } from "./FlipbookReader";

const FlipbookReaderDynamic = dynamic(
  () => import("./FlipbookReader").then((mod) => mod.FlipbookReader),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[100dvh] w-full flex-col items-center justify-center gap-3 bg-[#131926] text-slate-200">
        <Loader2 className="h-8 w-8 animate-spin text-[#4B9DEF]" aria-hidden="true" />
        <p className="font-heading text-sm font-semibold">Memuat Pembaca Buku Interaktif...</p>
      </div>
    ),
  }
);

export function FlipbookReaderClient(props: FlipbookReaderProps) {
  return <FlipbookReaderDynamic {...props} />;
}
