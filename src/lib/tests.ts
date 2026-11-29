import "server-only";
import { db } from "./db";
import { SAMPLE } from "./labels";

export async function pickerTests(labId: string) {
  const tests = await db.test.findMany({ where: { labId, active: true }, orderBy: [{ category: "asc" }, { name: "asc" }] });
  return tests.map((t) => ({ id: t.id, code: t.code, name: t.name, category: t.category, price: t.price, instructions: t.instructions, cap: SAMPLE[t.sampleType].cap }));
}
