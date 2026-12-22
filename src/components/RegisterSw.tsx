"use client";
import { useEffect } from "react";

// Service workers only run on https or localhost; elsewhere (http://<shop PC ip>) this does nothing
export default function RegisterSw() {
  useEffect(() => { if ("serviceWorker" in navigator && window.isSecureContext) navigator.serviceWorker.register("/sw.js").catch(() => {}); }, []);
  return null;
}
