"use client";

import { useEffect } from "react";
import { track } from "@/lib/analytics/track";
import { reportMilestone } from "@/lib/analytics/report-milestone";

const FIRST_LOGIN_CHECKED = "zt-first-login-checked";

/**
 * - El callback de auth agrega `?signup=email|google` solo la primera vez que un usuario
 *   nuevo completa el registro: aquí se envía `sign_up` (y `email_confirmed` si fue por email).
 * - `first_login`: se pregunta al servidor una vez por sesión del navegador; el servidor solo
 *   dice que sí la primera vez en la vida del usuario (T2.6).
 */
export default function SignupTracker() {
  useEffect(() => {
    const url = new URL(window.location.href);
    const method = url.searchParams.get("signup");
    if (method === "email" || method === "google") {
      track("sign_up", { method });
      if (method === "email") track("email_confirmed");
      url.searchParams.delete("signup");
      window.history.replaceState({}, "", url.toString());
    }

    try {
      if (sessionStorage.getItem(FIRST_LOGIN_CHECKED)) return;
      sessionStorage.setItem(FIRST_LOGIN_CHECKED, "1");
    } catch {
      // sessionStorage bloqueado: igual se pregunta; el servidor evita duplicados
    }
    void reportMilestone("first_login");
  }, []);
  return null;
}
