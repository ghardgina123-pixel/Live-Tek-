export const AUDIENCES = [
  { value: "clientes", label: "Clientes" },
  { value: "lojistas", label: "Lojistas" },
  { value: "entregadores", label: "Entregadores" },
  { value: "afiliados", label: "Afiliados" },
  { value: "servicos", label: "Serviços e imobiliárias" },
] as const;
export type Audience = (typeof AUDIENCES)[number]["value"];
export const audienceLabel = (v: string) => AUDIENCES.find((a) => a.value === v)?.label ?? v;

/** Extrai o ID de 11 caracteres de um link do YouTube; devolve null se não for válido. */
export function parseYouTubeId(input: string): string | null {
  const v = input.trim();
  if (/^[A-Za-z0-9_-]{11}$/.test(v)) return v;
  try {
    const u = new URL(v);
    const host = u.hostname.replace(/^www\.|^m\./, "");
    let id: string | null = null;
    if (host === "youtu.be") id = u.pathname.slice(1).split("/")[0] ?? null;
    else if (host === "youtube.com" || host === "youtube-nocookie.com") {
      id = u.searchParams.get("v");
      const m = u.pathname.match(/^\/(embed|shorts|live)\/([^/?]+)/);
      if (!id && m) id = m[2] ?? null;
    }
    return id && /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
  } catch {
    return null;
  }
}

export const MAX_VIDEO_BYTES = 50 * 1024 * 1024;
export const VIDEO_TYPES = ["video/mp4", "video/webm", "video/quicktime"];

export type LearningVideo = {
  id: string; title: string; description: string | null; audience: string;
  source_type: "youtube" | "upload" | string; youtube_id: string | null; storage_path: string | null;
  sort_order: number; is_published: boolean; created_at: string;
};

const POS_KEY = "lt-learning-pos";
export function savedPosition(id: string): number {
  try { return Number(JSON.parse(localStorage.getItem(POS_KEY) || "{}")[id]) || 0; } catch { return 0; }
}
export function savePosition(id: string, seconds: number) {
  try {
    const all = JSON.parse(localStorage.getItem(POS_KEY) || "{}");
    all[id] = Math.floor(seconds);
    localStorage.setItem(POS_KEY, JSON.stringify(all));
  } catch { /* armazenamento indisponível */ }
}
