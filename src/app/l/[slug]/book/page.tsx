import { db } from "@/lib/db";
import { getUser } from "@/lib/auth";
import { pickerTests } from "@/lib/tests";
import { cairoYmd } from "@/lib/format";
import { BookForm } from "./form";

export const metadata = { title: "احجز تحليل" };

export default async function Book({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const lab = await db.lab.findUniqueOrThrow({ where: { slug } });
  const user = await getUser();
  const signedIn = user?.role === "PATIENT" && user.labId === lab.id;
  const tests = await pickerTests(lab.id);
  const days = Array.from({ length: 14 }, (_, i) => cairoYmd(new Date(Date.now() + i * 864e5)));
  return (
    <main className="max-w-5xl mx-auto px-4 py-8">
      <h1 className="text-2xl font-bold mb-1">احجز تحليل</h1>
      <p className="text-muted mb-6">{lab.name}</p>
      <BookForm slug={slug} tests={tests} days={days} homeFee={lab.homeVisitFee} homeVisits={lab.homeVisits} signedIn={signedIn} userName={signedIn ? user!.name : undefined} />
    </main>
  );
}
