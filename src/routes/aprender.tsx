import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { GraduationCap, PlayCircle, Search, Youtube, Film, Loader2 } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { brandMeta } from "@/lib/brand-meta";
import { AUDIENCES, audienceLabel, savedPosition, type LearningVideo } from "@/lib/learning";
import { VideoPlayer } from "@/components/learning/VideoPlayer";

export const Route = createFileRoute("/aprender")({
  head: () => ({ meta: brandMeta([
    { title: "Centro de Aprendizagem — Live Teká" },
    { name: "description", content: "Vídeos de orientação para clientes, lojistas, entregadores, afiliados e serviços utilizarem o Live Teká." },
    { property: "og:title", content: "Centro de Aprendizagem — Live Teká" },
    { property: "og:description", content: "Aprenda a usar o Live Teká com vídeos de orientação." },
  ]) }),
  component: Page,
});

function Page() {
  const [q, setQ] = useState("");
  const [aud, setAud] = useState<string>("");
  const [current, setCurrent] = useState<LearningVideo | null>(null);
  const { data, isLoading, error } = useQuery({
    queryKey: ["learning-videos", "published"],
    queryFn: async () => {
      const { data, error } = await supabase.from("learning_videos").select("*").eq("is_published", true).order("audience").order("sort_order");
      if (error) throw error;
      return data as LearningVideo[];
    },
  });
  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return (data ?? []).filter((v) => (!aud || v.audience === aud) && (!s || `${v.title} ${v.description ?? ""}`.toLowerCase().includes(s)));
  }, [data, q, aud]);
  const selected = current && list.some((v) => v.id === current.id) ? current : list[0] ?? null;

  return (
    <AppShell>
      <header className="px-5 pt-6 pb-5 text-white lg:px-8" style={{ background: "var(--gradient-brand)" }}>
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15"><GraduationCap size={20} /></span>
          <div className="min-w-0"><h1 className="text-xl font-bold">Centro de Aprendizagem</h1><p className="text-xs text-white/80">Como utilizar o Live Teká, passo a passo.</p></div>
        </div>
        <div className="relative mt-4 max-w-xl">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Pesquisar por assunto" className="h-11 bg-card pl-9 text-foreground" aria-label="Pesquisar vídeos" />
        </div>
      </header>
      <div className="flex gap-2 overflow-x-auto px-5 py-3 lg:px-8" role="tablist" aria-label="Tipo de utilizador">
        {[{ value: "", label: "Todos" }, ...AUDIENCES].map((a) => (
          <button key={a.value} role="tab" aria-selected={aud === a.value} onClick={() => setAud(a.value)}
            className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-medium ${aud === a.value ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-muted-foreground"}`}>
            {a.label}
          </button>
        ))}
      </div>

      <div className="px-5 pb-8 lg:px-8">
        {isLoading ? (
          <div className="flex justify-center py-16"><Loader2 className="animate-spin text-muted-foreground" /></div>
        ) : error ? (
          <p className="py-10 text-center text-sm text-destructive">Não foi possível carregar os vídeos. Tente novamente.</p>
        ) : !data?.length ? (
          <div className="mx-auto max-w-md rounded-2xl border border-dashed border-border bg-card p-8 text-center">
            <PlayCircle className="mx-auto mb-3 text-violet" size={36} />
            <h2 className="font-semibold">Os vídeos de orientação estão a ser preparados</h2>
            <p className="mt-1 text-sm text-muted-foreground">Em breve encontrará aqui guias para clientes, lojistas, entregadores, afiliados e serviços. Precisa de ajuda agora?</p>
            <Link to="/ajuda" className="mt-4 inline-flex h-10 items-center rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground">Contactar o suporte</Link>
          </div>
        ) : !list.length ? (
          <p className="py-10 text-center text-sm text-muted-foreground">Nenhum vídeo corresponde à pesquisa.</p>
        ) : (
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
            {selected && (
              <section className="min-w-0 space-y-3">
                <VideoPlayer video={selected} />
                <div className="rounded-2xl border border-border bg-card p-4">
                  <span className="rounded-full bg-accent px-2 py-0.5 text-[11px] font-semibold text-accent-foreground">{audienceLabel(selected.audience)}</span>
                  <h2 className="mt-2 text-lg font-bold">{selected.title}</h2>
                  {selected.description && <p className="mt-1 whitespace-pre-line text-sm text-muted-foreground">{selected.description}</p>}
                </div>
              </section>
            )}
            <ul className="space-y-2">
              {list.map((v) => {
                const resume = v.source_type === "upload" && savedPosition(v.id) > 0;
                return (
                  <li key={v.id}>
                    <button onClick={() => { setCurrent(v); window.scrollTo({ top: 0, behavior: "smooth" }); }}
                      className={`grid w-full grid-cols-[auto_minmax(0,1fr)] items-start gap-3 rounded-xl border p-3 text-left ${selected?.id === v.id ? "border-primary bg-accent/50" : "border-border bg-card"}`}>
                      <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-muted text-primary">{v.source_type === "youtube" ? <Youtube size={18} /> : <Film size={18} />}</span>
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-semibold">{v.title}</span>
                        <span className="text-xs text-muted-foreground">{audienceLabel(v.audience)}{resume ? " · Continuar a ver" : ""}</span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </div>
    </AppShell>
  );
}
