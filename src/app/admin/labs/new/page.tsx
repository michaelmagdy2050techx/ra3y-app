import { requireSuperAdmin } from "@/lib/auth";
import { PageHeader } from "@/components/ui";
import { NewLabForm } from "./form";

export const metadata = { title: "إضافة معمل" };

export default async function NewLab() {
  await requireSuperAdmin();
  return (
    <>
      <PageHeader title="إضافة معمل جديد" sub="المعمل بيبدأ بفترة تجريبية، ومعاه حساب المدير وقائمة تحاليل مبدئية يقدر يعدّلها." />
      <NewLabForm />
    </>
  );
}
