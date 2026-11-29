import Link from "next/link";
import { CalendarCheck, FlaskConical, Smartphone, Wallet, Boxes, BellRing, UserCog, MessageCircle } from "lucide-react";
import { Logo } from "@/components/Logo";
import { ThemeToggle } from "@/components/ThemeToggle";
import { waLink } from "@/lib/format";

const SALES = process.env.SALES_WHATSAPP || "01000000000";

const JOURNEY: [string, string, string][] = [
  ["gold", "حجز أونلاين", "أحمد محمود · ٩:٣٠ ص"],
  ["blue", "تأكيد الاستقبال", "إشعار للمريض"],
  ["lavender", "سحب العينة", "EDTA · سيرم"],
  ["lavender", "الفني يسجّل النتيجة", "HbA1c ٦٫٢٪ — مرتفع"],
  ["green", "المدير يعتمد", "إشعار + واتساب"],
];

const FEATURES = [
  { icon: CalendarCheck, t: "حجز أونلاين بمواعيد", d: "صفحة خاصة لكل معمل فيها التحاليل والأسعار، والمريض يختار ميعاد متاح أو سحب من البيت." },
  { icon: Smartphone, t: "بروفايل لكل مريض", d: "المريض يتابع حجزه خطوة بخطوة، ويستلم نتيجته على موبايله ويبعتها لدكتوره واتساب." },
  { icon: FlaskConical, t: "شغل الفنيين", d: "كل فني يشوف العينات المسندة له، ويسجل النتايج، والقيم العالية والواطية بتتعلّم لوحدها." },
  { icon: Wallet, t: "حسابات يومية وشهرية", d: "الخزنة بطرق الدفع، والمصروفات، وصافي الربح، وكشف حساب لكل مريض ومستحقاته." },
  { icon: Boxes, t: "المخزون والنواقص", d: "الكواشف والأنابيب بحد أدنى وتاريخ صلاحية، وتنبيه أول ما أي صنف يقرب يخلص." },
  { icon: BellRing, t: "إشعارات لكل خطوة", d: "حجز جديد، تأكيد، عينة جاهزة، نتيجة معتمدة، صنف ناقص — على الموبايل والكمبيوتر." },
  { icon: UserCog, t: "صلاحيات لكل دور", d: "مدير، استقبال، فني، محاسب — كل واحد بيشوف شغله بس." },
  { icon: MessageCircle, t: "واتساب بضغطة", d: "تأكيد الحجز ورابط النتيجة بيتبعتوا للمريض من شاشة الحجز مباشرة." },
];

const PLANS = [
  { n: "أساسي", p: "٨٠٠", u: "حتى ٥ مستخدمين", f: ["حجز أونلاين وصفحة المعمل", "نتائج المرضى وواتساب", "الحسابات والمخزون"] },
  { n: "احترافي", p: "١٥٠٠", u: "حتى ١٥ مستخدم", f: ["كل مزايا الأساسي", "تقارير شهرية تفصيلية", "لوجو ولون المعمل في التقارير"], best: true },
  { n: "مؤسسات", p: "تواصل معنا", u: "مستخدمين بلا حد", f: ["كل مزايا الاحترافي", "أكثر من فرع", "دعم أولوية"] },
];

export default function Landing() {
  return (
    <div className="min-h-screen">
      <header className="max-w-6xl mx-auto px-4 h-16 flex items-center gap-3">
        <Logo />
        <div className="flex-1" />
        <ThemeToggle />
        <Link href="/login" className="btn-ghost">دخول المعامل</Link>
        <a href={waLink(SALES, "عايز أعرف أكتر عن نظام راعي لمعامل التحاليل")} target="_blank" rel="noopener" className="btn-primary hidden sm:inline-flex">اطلب تجربة</a>
      </header>

      <section className="max-w-6xl mx-auto px-4 pt-10 pb-20 grid lg:grid-cols-[1.1fr_1fr] gap-12 items-center">
        <div>
          <h1 className="text-4xl sm:text-5xl font-bold leading-[1.25] tracking-tight">
            معملك كله،<br />من الحجز للنتيجة،<br />في مكان واحد.
          </h1>
          <p className="text-lg text-muted mt-5 max-w-xl">
            راعي نظام لمعامل التحاليل: المريض يحجز أونلاين ويستلم نتيجته على موبايله، والفريق يشتغل من لوحة تحكم واحدة فيها الحجوزات والنتايج والحسابات والمخزون.
          </p>
          <div className="flex flex-wrap gap-3 mt-8">
            <a href={waLink(SALES, "عايز تجربة مجانية لنظام راعي")} target="_blank" rel="noopener" className="btn-primary h-12 px-6 text-base">جرّب ١٤ يوم مجاناً</a>
            <Link href="/l/elshifa" className="btn-outline h-12 px-6 text-base">شوف صفحة معمل تجريبي</Link>
          </div>
        </div>

        <figure className="panel p-5 sm:p-6" aria-label="رحلة عينة داخل النظام">
          <figcaption className="text-sm text-muted mb-4">رحلة حجز رقم ٢٤٨</figcaption>
          <ol className="relative">
            <span className="absolute top-2 bottom-2 start-[11px] w-px bg-line" aria-hidden />
            {JOURNEY.map(([cap, t, d], i) => (
              <li key={t} className="relative flex items-start gap-4 pb-5 last:pb-0">
                <span className="relative z-10 mt-0.5 h-6 w-6 rounded-md border-2 bg-surface grid place-items-center" style={{ borderColor: `rgb(var(--cap-${cap}))` }}>
                  <span className="h-2.5 w-2.5 rounded-sm" style={{ background: `rgb(var(--cap-${cap}))`, opacity: i === JOURNEY.length - 1 ? 1 : 0.85 }} />
                </span>
                <div>
                  <div className="font-semibold text-[15px]">{t}</div>
                  <div className="text-sm text-muted">{d}</div>
                </div>
              </li>
            ))}
          </ol>
        </figure>
      </section>

      <section className="border-y border-line bg-surface">
        <div className="max-w-6xl mx-auto px-4 py-16">
          <h2 className="text-2xl font-bold max-w-xl">كل اللي المعمل محتاجه، من غير ورق ولا إكسيل</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-x-8 gap-y-10 mt-10">
            {FEATURES.map((f) => (
              <div key={f.t}>
                <f.icon size={22} className="text-brand" strokeWidth={1.8} />
                <h3 className="font-semibold mt-3">{f.t}</h3>
                <p className="text-sm text-muted mt-1.5">{f.d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="max-w-6xl mx-auto px-4 py-16">
        <h2 className="text-2xl font-bold">الأسعار</h2>
        <p className="text-muted mt-1">اشتراك شهري لكل معمل. أول ١٤ يوم مجاناً.</p>
        <div className="grid md:grid-cols-3 gap-5 mt-8">
          {PLANS.map((p) => (
            <div key={p.n} className={`panel p-6 flex flex-col ${p.best ? "border-brand ring-1 ring-brand" : ""}`}>
              <div className="flex items-center justify-between"><h3 className="font-semibold text-lg">{p.n}</h3>{p.best && <span className="chip bg-brand-soft text-brand">الأكثر طلباً</span>}</div>
              <div className="mt-4"><span className="text-3xl font-bold">{p.p}</span>{/\d/.test(p.p) && <span className="text-muted text-sm"> ج.م / شهر</span>}</div>
              <div className="text-sm text-muted mt-1">{p.u}</div>
              <ul className="mt-5 space-y-2 text-sm flex-1">{p.f.map((x) => <li key={x} className="flex gap-2"><span className="text-brand">✓</span>{x}</li>)}</ul>
              <a href={waLink(SALES, `عايز أشترك في باقة ${p.n} لنظام راعي`)} target="_blank" rel="noopener" className={`${p.best ? "btn-primary" : "btn-outline"} mt-6`}>اشترك</a>
            </div>
          ))}
        </div>
      </section>

      <footer className="border-t border-line">
        <div className="max-w-6xl mx-auto px-4 py-8 flex flex-wrap items-center justify-between gap-4 text-sm text-muted">
          <Logo size={24} />
          <span>نظام إدارة معامل التحاليل الطبية</span>
          <Link href="/login" className="hover:text-ink">دخول فريق المعمل</Link>
        </div>
      </footer>
    </div>
  );
}
