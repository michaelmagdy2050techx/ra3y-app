"use client";
import { useEffect, useState } from "react";
import { BellRing } from "lucide-react";

const KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;

function b64ToUint8(b64: string) {
  const pad = "=".repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

/** Offers to enable push notifications on this device (shown only if not yet enabled). */
export function PushToggle() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    if (!KEY || !("serviceWorker" in navigator) || !("PushManager" in window)) return;
    if (Notification.permission === "denied") return;
    navigator.serviceWorker.ready.then((r) => r.pushManager.getSubscription()).then((s) => setShow(!s));
  }, []);
  if (!show) return null;
  async function enable() {
    const perm = await Notification.requestPermission();
    if (perm !== "granted") return setShow(false);
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToUint8(KEY!) });
    await fetch("/api/push", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(sub) });
    setShow(false);
  }
  return (
    <button onClick={enable} className="btn-outline btn-sm">
      <BellRing size={15} /> فعّل الإشعارات على الجهاز
    </button>
  );
}
