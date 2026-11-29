import type { ReactNode } from "react";
import type { Lab } from "@prisma/client";
import { PrintButton } from "./PrintButton";
import { labInitial } from "@/lib/format";

/** A4 letterhead used for results and invoices. */
export function PrintSheet({ lab, title, children, actions }: { lab: Lab; title: string; children: ReactNode; actions?: ReactNode }) {
  return (
    <div className="min-h-screen bg-sunken print:bg-white py-6 print:py-0 px-4 print:px-0">
      <div className="max-w-[800px] mx-auto flex flex-wrap justify-end gap-2 mb-4 no-print">
        {actions}
        <PrintButton />
      </div>
      <article className="max-w-[800px] mx-auto bg-white text-[#13282A] shadow-sm print:shadow-none rounded-lg print:rounded-none p-8 sm:p-10">
        <header className="flex items-start justify-between gap-6 pb-5 border-b-2" style={{ borderColor: lab.accentColor }}>
          <div>
            <h1 className="text-xl font-bold" style={{ color: lab.accentColor }}>{lab.name}</h1>
            <p className="text-xs text-[#5B6F70] mt-1">{[lab.address, lab.city].filter(Boolean).join("، ")}</p>
            <p className="text-xs text-[#5B6F70]" dir="ltr" style={{ textAlign: "right" }}>{[lab.phone, lab.whatsapp].filter(Boolean).join(" · ")}</p>
          </div>
          {lab.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={lab.logoUrl} alt="" className="h-16 w-auto object-contain" />
          ) : (
            <div className="h-14 w-14 rounded-xl grid place-items-center text-white text-2xl font-bold" style={{ background: lab.accentColor }}>{labInitial(lab.name)}</div>
          )}
        </header>
        <h2 className="text-center font-bold text-lg my-5">{title}</h2>
        {children}
      </article>
    </div>
  );
}
