import { useSyncExternalStore } from "react";
import { supabase } from "@/integrations/supabase/client";

export type ThemePref = "light" | "dark" | "system";
const KEY = "lt-theme";
const listeners = new Set<() => void>();
let current: ThemePref = "system";

export function isThemePref(v: unknown): v is ThemePref {
  return v === "light" || v === "dark" || v === "system";
}

/** Resolve a preferência para o tema efetivo. */
export function resolveTheme(pref: ThemePref, systemDark: boolean): "light" | "dark" {
  return pref === "system" ? (systemDark ? "dark" : "light") : pref;
}

function apply() {
  if (typeof document === "undefined") return;
  const dark = resolveTheme(current, window.matchMedia("(prefers-color-scheme: dark)").matches) === "dark";
  document.documentElement.classList.toggle("dark", dark);
  document.documentElement.style.colorScheme = dark ? "dark" : "light";
}

export function initTheme() {
  if (typeof window === "undefined") return;
  const saved = localStorage.getItem(KEY);
  current = isThemePref(saved) ? saved : "system";
  apply();
  window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", apply);
}

function setLocal(pref: ThemePref) {
  current = pref;
  localStorage.setItem(KEY, pref);
  apply();
  listeners.forEach((l) => l());
}

/** Altera imediatamente e guarda na conta do utilizador, se existir sessão. */
export async function setTheme(pref: ThemePref) {
  setLocal(pref);
  const { data } = await supabase.auth.getUser();
  if (data.user) await supabase.from("profiles").update({ theme_preference: pref }).eq("id", data.user.id);
}

/** Após iniciar sessão, a preferência da conta prevalece. */
export async function syncThemeFromAccount(userId: string) {
  const { data } = await supabase.from("profiles").select("theme_preference").eq("id", userId).maybeSingle();
  if (data && isThemePref(data.theme_preference) && data.theme_preference !== current) setLocal(data.theme_preference);
}

export function useThemePref(): ThemePref {
  return useSyncExternalStore(
    (l) => { listeners.add(l); return () => listeners.delete(l); },
    () => current,
    () => "system",
  );
}

/** Script inline para evitar o flash do tema errado antes da hidratação. */
export const THEME_BOOT_SCRIPT = `(function(){try{var p=localStorage.getItem('${KEY}');var d=p==='dark'||((p!=='light')&&matchMedia('(prefers-color-scheme: dark)').matches);if(d)document.documentElement.classList.add('dark');document.documentElement.style.colorScheme=d?'dark':'light';}catch(e){}})();`;
