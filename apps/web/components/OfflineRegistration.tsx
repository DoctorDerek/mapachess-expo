"use client"

import { useEffect } from "react"
import { isInstalledWindow } from "@/lib/offline/installedGame"

export default function OfflineRegistration() {
  useEffect(() => {
    if (
      process.env.NODE_ENV !== "production" ||
      !("serviceWorker" in navigator)
    )
      return
    const register = () => {
      if (navigator.serviceWorker.controller && isInstalledWindow()) return
      void navigator.serviceWorker
        .register("/sw.js", { scope: "/", updateViaCache: "none" })
        .catch(() => undefined)
    }
    if (document.readyState === "complete") register()
    else window.addEventListener("load", register, { once: true })
    return () => window.removeEventListener("load", register)
  }, [])
  return null
}
