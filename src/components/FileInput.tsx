"use client";
import { useState } from "react";
import { Paperclip } from "lucide-react";

/** File picker with Arabic labels and the chosen file's name. */
export function FileInput({ name, accept, required }: { name: string; accept: string; required?: boolean }) {
  const [file, setFile] = useState("");
  return (
    <label className="inline-flex items-center gap-2 cursor-pointer">
      <input type="file" name={name} accept={accept} required={required} className="sr-only peer" onChange={(e) => setFile(e.target.files?.[0]?.name || "")} />
      <span className="btn-outline peer-focus-visible:ring-2 peer-focus-visible:ring-brand"><Paperclip size={15} /> اختر ملف</span>
      <span className="text-sm text-muted truncate max-w-[200px]">{file || "لم يتم اختيار ملف"}</span>
    </label>
  );
}
