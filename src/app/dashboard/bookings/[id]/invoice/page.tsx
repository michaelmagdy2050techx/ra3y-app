import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { InvoiceSheet } from "@/components/InvoiceSheet";

export const metadata = { title: "فاتورة" };

export default async function Invoice({ params }: { params: Promise<{ id: string }> }) {
  const { labId } = await requireStaff();
  const { id } = await params;
  const b = await db.booking.findFirst({ where: { id, labId }, include: { lab: true, patient: true, items: { include: { test: true } }, payments: true } });
  if (!b) notFound();
  return <InvoiceSheet b={b} />;
}

