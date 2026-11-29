import Link from "next/link";
import type { Metadata } from "next";
import { Clock, Home, MapPin, MessageCircle } from "lucide-react";
import { db } from "@/lib/db";
import { egp, waLink } from "@/lib/format";
import { SAMPLE } from "@/lib/labels";
import { CapDot } from "@/components/ui";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const lab = await db.lab.findUnique({ where: { slug: (await params).slug } });
  return { title: lab ? `${lab.name} — احجز تحليلك أونلاين` : "معمل" };
}

const hour = (h: number) => `${((h + 11) % 12) + 1} ${h < 12 || h === 24 ? "ص" : "م"}`;

export default async function LabHome({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const lab = await db.lab.findUniqueOrThrow({ where: { slug } });
  const tests = await db.test.findMany({ where: { labId: lab.id, active: true }, orderBy: [{ category: "asc" }, { name: "asc" }] });
  const cats = [...new Set(tests.map((t) => t.category))];
  const steps = [
    ["اختار التحاليل والميعاد", "من موبايلك في دقيقة، في المعمل أو سحب من البيت."],
    ["المعمل يأكد الحجز", "يوصلك إشعار بالتأكيد وتعليمات التحليل لو فيه صيام."],
    ["سحب العينة", "في ميعادك من غير انتظار."],
    ["النتيجة على موبايلك", "أول ما تتعتمد، تشوفها وتنزلها أو تبعتها لدكتورك واتساب."],
  ];
  return (
    <main>
      <section className="border-b border-line bg-surface">
        <div className="max-w-5xl mx-auto px-4 py-12 sm:py-16 grid md:grid-cols-[1.3fr_1fr] gap-10 items-center">
          <div>
            <h1 className="text-3xl sm:text-4xl font-bold leading-tight">{lab.name}</h1>
            <p className="text-lg text-muted mt-3 max-w-lg">احجز تحليلك أونلاين، واستلم النتيجة على موبايلك أول ما تجهز.</p>
            <div className="flex flex-wrap gap-2 mt-6">
              <Link href={`/l/${slug}/book`} className="btn-primary h-12 px-6 text-base" style={{ background: lab.accentColor }}>احجز الآن</Link>
              {lab.whatsapp && <a href={waLink(lab.whatsapp, `استفسار من صفحة ${lab.name}`)} target="_blank" rel="noopener" className="btn-outline h-12 px-5"><MessageCircle size={18} /> واتساب</a>}
            </div>
          </div>
          <ul className="space-y-3 text-sm">
            <li className="flex gap-3"><Clock size={18} className="text-muted shrink-0 mt-0.5" /><span>يومياً من {hour(lab.workStart)} إلى {hour(lab.workEnd)}</span></li>
            {lab.address && <li className="flex gap-3"><MapPin size={18} className="text-muted shrink-0 mt-0.5" /><span>{lab.address}{lab.city && `، ${lab.city}`}</span></li>}
            {lab.homeVisits && <li className="flex gap-3"><Home size={18} className="text-muted shrink-0 mt-0.5" /><span>سحب عينات من المنزل — {egp(lab.homeVisitFee)}</span></li>}
          </ul>
        </div>
      </section>

      <section className="max-w-5xl mx-auto px-4 py-12">
        <h2 className="text-xl font-bold mb-6">إزاي الحجز بيتم</h2>
        <ol className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {steps.map(([t, d], i) => (
            <li key={t} className="relative ps-10">
              <span className="absolute start-0 top-0 h-7 w-7 rounded-full border-2 grid place-items-center text-sm font-bold" style={{ borderColor: lab.accentColor, color: lab.accentColor }}>{i + 1}</span>
              <div className="font-semibold">{t}</div>
              <p className="text-sm text-muted mt-1">{d}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="max-w-5xl mx-auto px-4">
        <div className="flex items-end justify-between mb-4"><h2 className="text-xl font-bold">التحاليل والأسعار</h2><Link href={`/l/${slug}/book`} className="text-sm text-brand">احجز</Link></div>
        <div className="grid md:grid-cols-2 gap-4">
          {cats.map((c) => (
            <div key={c} className="panel">
              <h3 className="px-4 py-2.5 border-b border-line text-sm font-semibold">{c}</h3>
              <ul className="divide-y divide-line/60">
                {tests.filter((t) => t.category === c).map((t) => (
                  <li key={t.id} className="flex items-center gap-3 px-4 py-2.5 text-sm">
                    <CapDot cap={SAMPLE[t.sampleType].cap} title={SAMPLE[t.sampleType].label} />
                    <span className="flex-1">{t.name}{t.instructions && <span className="block text-xs text-muted">{t.instructions}</span>}</span>
                    <span className="tabular-nums font-medium">{egp(t.price)}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
