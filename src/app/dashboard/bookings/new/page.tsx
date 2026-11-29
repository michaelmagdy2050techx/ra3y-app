import { requireStaff, can } from "@/lib/auth";
import { db } from "@/lib/db";
import { pickerTests } from "@/lib/tests";
import { PageHeader } from "@/components/ui";
import { WalkInForm } from "./form";

export const metadata = { title: "حجز جديد" };

export default async function NewBooking({ searchParams }: { searchParams: Promise<{ patient?: string }> }) {
  const { labId, lab } = await requireStaff(can.bookings);
  const sp = await searchParams;
  const [tests, patient] = await Promise.all([
    pickerTests(labId),
    sp.patient ? db.patient.findFirst({ where: { id: sp.patient, labId } }) : null,
  ]);
  return (
    <>
      <PageHeader title="حجز جديد بالمعمل" sub="لمريض موجود بالمعمل الآن أو حجز بالتليفون. الحجز يتأكد تلقائياً." />
      <WalkInForm tests={tests} homeFee={lab.homeVisitFee} homeVisits={lab.homeVisits}
        patient={patient ? { name: patient.name, phone: patient.phone, gender: patient.gender, birthDate: patient.birthDate?.toISOString().slice(0, 10) ?? "" } : null} />
    </>
  );
}
