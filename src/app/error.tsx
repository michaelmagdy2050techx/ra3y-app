"use client";
export default function Error({ error, reset }: { error: Error; reset: () => void }) {
  return (
    <main className="min-h-[60vh] grid place-items-center px-4 text-center">
      <div>
        <h1 className="text-xl font-bold">حصلت مشكلة</h1>
        <p className="text-muted mt-2 max-w-md">{error.message && !error.message.includes("digest") ? error.message : "حاول مرة تانية، ولو المشكلة استمرت كلّم الدعم."}</p>
        <button onClick={reset} className="btn-primary mt-6">حاول تاني</button>
      </div>
    </main>
  );
}
