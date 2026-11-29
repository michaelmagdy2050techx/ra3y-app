/* Seeds the platform owner and one demo lab with realistic data. Run: npm run db:seed */
import { PrismaClient, type SampleType, type BookingStatus, type PaymentMethod } from "@prisma/client";
import bcrypt from "bcryptjs";
import { randomBytes } from "node:crypto";
import fs from "node:fs";

// tiny .env loader so the seed works without extra packages
if (fs.existsSync(".env")) for (const l of fs.readFileSync(".env", "utf8").split(/\r?\n/)) {
  const m = l.match(/^\s*([A-Z0-9_]+)\s*=\s*"?(.*?)"?\s*$/i);
  if (m && !l.trim().startsWith("#") && process.env[m[1]] === undefined) process.env[m[1]] = m[2];
}

const db = new PrismaClient();
const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
const rnd = (a: number, b: number) => a + Math.random() * (b - a);

const TESTS: [string, string, string, SampleType, number, number, string | null, number | null, number | null, string | null, string | null][] = [
  // code, name, category, sample, price, TAT hrs, unit, low, high, refText, instructions
  ["CBC", "صورة دم كاملة (CBC) — هيموجلوبين", "دم", "EDTA", 150, 4, "g/dL", 12, 16, null, null],
  ["ESR", "سرعة الترسيب", "دم", "CITRATE", 60, 4, "mm/hr", 0, 20, null, null],
  ["FBS", "سكر صائم", "سكر", "FLUORIDE", 50, 2, "mg/dL", 70, 100, null, "صيام 8–12 ساعة"],
  ["PPBS", "سكر فاطر (بعد ساعتين)", "سكر", "FLUORIDE", 50, 2, "mg/dL", 70, 140, null, "بعد الأكل بساعتين"],
  ["HBA1C", "السكر التراكمي HbA1c", "سكر", "EDTA", 220, 24, "%", 4, 5.7, null, null],
  ["ALT", "إنزيم الكبد ALT (SGPT)", "وظائف كبد", "SERUM", 70, 6, "U/L", 0, 41, null, null],
  ["AST", "إنزيم الكبد AST (SGOT)", "وظائف كبد", "SERUM", 70, 6, "U/L", 0, 40, null, null],
  ["CREAT", "كرياتينين", "وظائف كلى", "SERUM", 70, 6, "mg/dL", 0.7, 1.3, null, null],
  ["UREA", "يوريا", "وظائف كلى", "SERUM", 60, 6, "mg/dL", 15, 45, null, null],
  ["UA", "حمض اليوريك", "وظائف كلى", "SERUM", 70, 6, "mg/dL", 3.5, 7.2, null, null],
  ["CHOL", "كوليسترول كلي", "دهون", "SERUM", 80, 6, "mg/dL", null, 200, null, "صيام 12 ساعة"],
  ["TG", "دهون ثلاثية", "دهون", "SERUM", 80, 6, "mg/dL", null, 150, null, "صيام 12 ساعة"],
  ["TSH", "هرمون الغدة الدرقية TSH", "هرمونات", "SERUM", 200, 24, "µIU/mL", 0.4, 4.0, null, null],
  ["VITD", "فيتامين د", "فيتامينات", "SERUM", 450, 48, "ng/mL", 30, 100, null, null],
  ["FERR", "مخزون الحديد (فيريتين)", "دم", "SERUM", 250, 24, "ng/mL", 15, 150, null, null],
  ["CRP", "بروتين سي التفاعلي CRP", "مناعة", "SERUM", 120, 6, "mg/L", null, 6, null, null],
  ["PT", "زمن البروثرومبين PT/INR", "تجلط", "CITRATE", 120, 6, "sec", 11, 13.5, null, null],
  ["URINE", "تحليل بول كامل", "بول وبراز", "URINE", 50, 3, null, null, null, "طبيعي", "أول عينة صباحاً"],
  ["STOOL", "تحليل براز كامل", "بول وبراز", "STOOL", 50, 3, null, null, null, "طبيعي", null],
  ["HCV", "فيروس سي (HCV Ab)", "فيروسات", "SERUM", 180, 24, null, null, null, "سلبي", null],
  ["BHCG", "اختبار حمل في الدم β-hCG", "هرمونات", "SERUM", 150, 6, "mIU/mL", null, null, "< 5 سلبي", null],
];

const NAMES = ["أحمد محمود", "منى عبد الرحمن", "محمد السيد", "سارة إبراهيم", "خالد مصطفى", "نورهان علي", "يوسف حسن", "مريم أشرف",
  "عمر طارق", "هبة سمير", "مصطفى كمال", "دينا فؤاد", "كريم عادل", "رانيا يوسف", "إسلام جمال", "فاطمة الزهراء حسين", "طارق نبيل",
  "آية مجدي", "حسام الدين رأفت", "شيماء عبد الله", "عبد الرحمن وليد", "ندى خالد", "محمود رضا", "ياسمين شريف", "علي حمدي"];

async function main() {
  const hash = await bcrypt.hash(process.env.SUPER_ADMIN_PASSWORD || "admin123", 10);
  const superPhone = process.env.SUPER_ADMIN_PHONE || "01000000000";
  const existing = await db.user.findFirst({ where: { role: "SUPER_ADMIN" } });
  if (!existing) await db.user.create({ data: { role: "SUPER_ADMIN", name: "إدارة راعي", phone: superPhone, passwordHash: hash } });

  if (await db.lab.findUnique({ where: { slug: "elshifa" } })) {
    console.log("Demo lab already exists — skipping. Use `npm run db:reset` to start fresh.");
    return;
  }
  const staffHash = await bcrypt.hash("123456", 10);
  const lab = await db.lab.create({
    data: {
      slug: "elshifa", name: "معمل الشفاء للتحاليل الطبية", phone: "0223456789", whatsapp: "01012345678",
      address: "12 شارع التحرير، الدقي", city: "الجيزة", status: "ACTIVE", plan: "PRO", monthlyFee: 1500,
      subscriptionEnds: new Date(Date.now() + 40 * 864e5), doctorName: "د. هالة منصور — استشاري التحاليل الطبية",
      resultFooter: "هذه النتائج تُفسَّر بمعرفة الطبيب المعالج.",
    },
  });
  await db.subscriptionPayment.create({ data: { labId: lab.id, amount: 1500, months: 1, note: "اشتراك شهري" } });

  const mk = (role: "LAB_ADMIN" | "RECEPTION" | "TECHNICIAN" | "ACCOUNTANT", name: string, phone: string) =>
    db.user.create({ data: { labId: lab.id, role, name, phone, passwordHash: staffHash } });
  const admin = await mk("LAB_ADMIN", "د. هالة منصور", "01111111111");
  const reception = await mk("RECEPTION", "إيمان فتحي", "01222222222");
  const tech1 = await mk("TECHNICIAN", "محمد عبد العزيز", "01033333333");
  const tech2 = await mk("TECHNICIAN", "أسماء حسني", "01044444444");
  await mk("ACCOUNTANT", "وائل شاكر", "01555555555");
  const techs = [tech1, tech2];

  const tests: Awaited<ReturnType<typeof db.test.create>>[] = [];
  for (const [code, name, category, sampleType, price, turnaroundHrs, unit, refLow, refHigh, refText, instructions] of TESTS)
    tests.push(await db.test.create({ data: { labId: lab.id, code, name, category, sampleType, price, turnaroundHrs, unit, refLow, refHigh, refText, instructions } }));

  // a demo patient with a login
  const pUser = await db.user.create({ data: { labId: lab.id, role: "PATIENT", name: "أحمد محمود", phone: "01099999999", passwordHash: staffHash } });
  const patients = [await db.patient.create({ data: { labId: lab.id, userId: pUser.id, name: "أحمد محمود", phone: "01099999999", gender: "M", birthDate: new Date("1988-04-12") } })];
  for (const [i, n] of NAMES.slice(1).entries())
    patients.push(await db.patient.create({ data: {
      labId: lab.id, name: n, phone: `010${String(20000000 + i * 7919).slice(0, 8)}`,
      gender: i % 2 ? "F" : "M", birthDate: new Date(1960 + (i * 3) % 45, i % 12, 1 + i),
    } }));

  // ~60 days of bookings
  let seq = 0;
  const methods: PaymentMethod[] = ["CASH", "CASH", "CASH", "CARD", "WALLET", "INSTAPAY"];
  for (let d = 59; d >= -2; d--) {
    const count = d < 0 ? 3 : Math.round(rnd(3, 11));
    for (let k = 0; k < count; k++) {
      const day = new Date(); day.setUTCDate(day.getUTCDate() - d);
      day.setUTCHours(6 + Math.floor(rnd(0, 12)), Math.random() < .5 ? 0 : 30, 0, 0);
      const chosen = [...new Set(Array.from({ length: Math.ceil(rnd(1, 4)) }, () => pick(tests)))];
      const subtotal = chosen.reduce((s, t) => s + t.price, 0);
      const home = Math.random() < .15;
      const discount = Math.random() < .2 ? Math.round(subtotal * .1) : 0;
      const total = subtotal - discount + (home ? lab.homeVisitFee : 0);
      let status: BookingStatus = "DELIVERED";
      if (d < 0) status = pick(["PENDING", "CONFIRMED"]);
      else if (d === 0) status = pick(["PENDING", "CONFIRMED", "SAMPLE_COLLECTED", "IN_PROGRESS", "READY"]);
      else if (d === 1) status = pick(["READY", "DELIVERED", "IN_PROGRESS"]);
      else if (Math.random() < .04) status = "CANCELLED";
      const done = ["READY", "DELIVERED"].includes(status);
      const inProg = status === "IN_PROGRESS";
      const paid = status === "CANCELLED" || status === "PENDING" ? 0 : done || Math.random() < .7 ? total : Math.round(total / 2);
      seq++;
      const patient = pick(patients);
      const b = await db.booking.create({ data: {
        labId: lab.id, number: seq, patientId: patient.id, scheduledAt: day, status,
        visitType: home ? "HOME_VISIT" : "LAB_VISIT", address: home ? "شارع مصدق، الدقي" : null,
        source: Math.random() < .55 ? "ONLINE" : "WALK_IN", subtotal, discount, homeFee: home ? lab.homeVisitFee : 0, total, paid,
        shareToken: randomBytes(18).toString("base64url"), createdAt: day,
        confirmedAt: status !== "PENDING" ? day : null, collectedAt: done || inProg ? day : null,
        releasedAt: done ? new Date(day.getTime() + 5 * 36e5) : null,
        items: { create: chosen.map((t, idx) => {
          const finished = done || (inProg && idx === 0);
          const val = t.refLow !== null || t.refHigh !== null
            ? +(rnd(t.refLow ?? (t.refHigh! * .4), (t.refHigh ?? t.refLow! * 2) * 1.15)).toFixed(1) : null;
          const flag = val === null ? null : t.refLow !== null && val < t.refLow ? "LOW" : t.refHigh !== null && val > t.refHigh ? "HIGH" : "NORMAL";
          return {
            testId: t.id, price: t.price, status: finished ? "DONE" : inProg ? "IN_PROGRESS" : "PENDING",
            technicianId: finished || inProg || status === "SAMPLE_COLLECTED" ? pick(techs).id : null,
            value: finished ? val : null, valueText: finished && val === null ? t.refText : null,
            flag: finished ? flag : null, completedAt: finished ? day : null,
          } as const;
        }) },
      } });
      if (paid > 0) await db.payment.create({ data: { labId: lab.id, bookingId: b.id, amount: paid, method: pick(methods), receivedById: reception.id, createdAt: day } });
    }
  }
  await db.lab.update({ where: { id: lab.id }, data: { bookingSeq: seq } });

  // expenses
  for (let m = 0; m < 2; m++) {
    const base = new Date(); base.setUTCMonth(base.getUTCMonth() - m, 3);
    const rows: [string, number][] = [["إيجار", 12000], ["رواتب", 38000], ["كهرباء ومياه", 2400], ["كواشف ومستلزمات", 14500], ["صيانة أجهزة", 1800]];
    for (const [category, amount] of rows) await db.expense.create({ data: { labId: lab.id, category, amount, date: base } });
  }

  // inventory
  const inv: [string, string, string, number, number, number, string][] = [
    ["أنابيب EDTA بنفسجي", "أنابيب ومستلزمات سحب", "أنبوبة", 420, 200, 3, "المتحدة للمستلزمات"],
    ["أنابيب جل أصفر (سيرم)", "أنابيب ومستلزمات سحب", "أنبوبة", 140, 200, 4, "المتحدة للمستلزمات"],
    ["أنابيب سترات أزرق", "أنابيب ومستلزمات سحب", "أنبوبة", 90, 60, 4, "المتحدة للمستلزمات"],
    ["سرنجات 5 مل", "أنابيب ومستلزمات سحب", "قطعة", 800, 300, 1, "ميديكال تريد"],
    ["كاشف سكر Glucose", "كواشف", "عبوة", 2, 3, 650, "بيوميريو"],
    ["كاشف ALT", "كواشف", "عبوة", 5, 2, 900, "بيوميريو"],
    ["كاشف كرياتينين", "كواشف", "عبوة", 4, 2, 780, "بيوميريو"],
    ["شرائط تحليل بول", "مستهلكات", "علبة", 0, 2, 350, "سيمنز"],
    ["قفازات طبية M", "مستهلكات", "علبة", 25, 10, 120, "ميديكال تريد"],
    ["كحول 70%", "مطهرات", "لتر", 6, 5, 60, "المصرية للكيماويات"],
  ];
  for (const [name, category, unit, quantity, minQuantity, unitCost, supplier] of inv)
    await db.inventoryItem.create({ data: { labId: lab.id, name, category, unit, quantity, minQuantity, unitCost, supplier,
      expiresAt: category === "كواشف" ? new Date(Date.now() + rnd(20, 200) * 864e5) : null } });

  await db.notification.createMany({ data: [
    { labId: lab.id, userId: admin.id, kind: "stock", title: "نفد من المخزون: شرائط تحليل بول", body: "المتبقي 0 علبة — الحد الأدنى 2", link: "/dashboard/inventory?filter=low" },
    { labId: lab.id, userId: admin.id, kind: "stock", title: "مخزون منخفض: كاشف سكر Glucose", body: "المتبقي 2 عبوة — الحد الأدنى 3", link: "/dashboard/inventory?filter=low" },
  ] });

  console.log(`Seeded demo lab "${lab.name}" (/l/elshifa) with ${seq} bookings.`);
  console.log("Logins (password 123456): admin 01111111111 · reception 01222222222 · technician 01033333333 · accountant 01555555555 · patient 01099999999");
  console.log(`Platform owner: ${superPhone} / ${process.env.SUPER_ADMIN_PASSWORD ? "(from env)" : "admin123"}`);
}

main().finally(() => db.$disconnect());
