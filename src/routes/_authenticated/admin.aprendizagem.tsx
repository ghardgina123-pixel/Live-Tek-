import { createFileRoute, redirect } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { ArrowDown, ArrowUp, Eye, EyeOff, Loader2, Pencil, Plus, Trash2, Youtube, Film } from "lucide-react";
import { toast } from "sonner";
import { brandMeta } from "@/lib/brand-meta";
import { PanelErrorBoundary } from "@/components/PanelErrorBoundary";
import { AppShell } from "@/components/AppShell";
import { BackButton } from "@/components/BackButton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { AUDIENCES, audienceLabel, MAX_VIDEO_BYTES, parseYouTubeId, VIDEO_TYPES, type LearningVideo } from "@/lib/learning";
import { VideoPlayer } from "@/components/learning/VideoPlayer";

export const Route = createFileRoute("/_authenticated/admin/aprendizagem")({
  head: () => ({ meta: brandMeta([{ title: "Gestão do Centro de Aprendizagem — Live Teká" }, { name: "robots", content: "noindex" }]) }),
  beforeLoad: async () => {
    const { data: u } = await supabase.auth.getUser();
    if (!u.user) throw redirect({ to: "/login" });
    const { data: roles } = await supabase.from("user_roles").select("role").eq("user_id", u.user.id);
    if (!(roles ?? []).some((r) => r.role === "admin")) throw redirect({ to: "/perfil" });
  },
  component: Page,
  errorComponent: PanelErrorBoundary,
});

const KEY = ["learning-videos", "admin"];

function Page() {
  const qc = useQueryClient();
  const [editing, setEditing] = useState<LearningVideo | "new" | null>(null);
  const [preview, setPreview] = useState<LearningVideo | null>(null);
  const { data, isLoading } = useQuery({
    queryKey: KEY,
    queryFn: async () => {
      const { data, error } = await supabase.from("learning_videos").select("*").order("audience").order("sort_order");
      if (error) throw error;
      return data as LearningVideo[];
    },
  });
  const refresh = () => { qc.invalidateQueries({ queryKey: ["learning-videos"] }); };

  const togglePublish = async (v: LearningVideo) => {
    const { error } = await supabase.from("learning_videos").update({ is_published: !v.is_published }).eq("id", v.id);
    if (error) return toast.error("Não foi possível alterar a publicação.");
    toast.success(v.is_published ? "Vídeo retirado de publicação." : "Vídeo publicado.");
    refresh();
  };
  const remove = async (v: LearningVideo) => {
    if (!confirm(`Eliminar «${v.title}»? Esta ação não pode ser anulada.`)) return;
    const { error } = await supabase.from("learning_videos").delete().eq("id", v.id);
    if (error) return toast.error("Não foi possível eliminar.");
    if (v.storage_path) await supabase.storage.from("learning-videos").remove([v.storage_path]);
    toast.success("Vídeo eliminado.");
    refresh();
  };
  const move = async (v: LearningVideo, dir: -1 | 1) => {
    const group = (data ?? []).filter((x) => x.audience === v.audience);
    const i = group.findIndex((x) => x.id === v.id);
    const other = group[i + dir];
    if (!other) return;
    // Normaliza a ordem do grupo e troca as duas posições.
    const ordered = group.map((x) => x.id);
    [ordered[i], ordered[i + dir]] = [ordered[i + dir]!, ordered[i]!];
    const results = await Promise.all(ordered.map((id, idx) => supabase.from("learning_videos").update({ sort_order: idx }).eq("id", id)));
    if (results.some((r) => r.error)) toast.error("Não foi possível reordenar.");
    refresh();
  };

  return (
    <AppShell>
      <header className="flex items-center gap-3 border-b border-border bg-card px-5 pb-4 pt-6 lg:px-8">
        <BackButton />
        <div className="min-w-0 flex-1"><h1 className="truncate text-lg font-semibold">Vídeos de ajuda</h1><p className="text-xs text-muted-foreground">Gestão do Centro de Aprendizagem</p></div>
        <Button onClick={() => setEditing("new")}><Plus size={16} /> Adicionar</Button>
      </header>
      <div className="grid gap-6 px-5 py-5 lg:grid-cols-[minmax(0,1fr)_420px] lg:px-8">
        <section className="min-w-0 space-y-5">
          {isLoading ? <Loader2 className="mx-auto animate-spin" /> : !data?.length ? (
            <div className="rounded-2xl border border-dashed border-border bg-card p-8 text-center text-sm text-muted-foreground">Ainda não há vídeos. Use «Adicionar» para criar o primeiro.</div>
          ) : AUDIENCES.map((a) => {
            const group = data.filter((v) => v.audience === a.value);
            if (!group.length) return null;
            return (
              <div key={a.value}>
                <h2 className="mb-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">{a.label}</h2>
                <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
                  {group.map((v, i) => (
                    <li key={v.id} className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 p-3 sm:grid-cols-[auto_minmax(0,1fr)_auto]">
                      <button onClick={() => setPreview(v)} className="flex h-10 w-10 items-center justify-center rounded-lg bg-muted text-primary" aria-label="Pré-visualizar">{v.source_type === "youtube" ? <Youtube size={18} /> : <Film size={18} />}</button>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold">{v.title}</p>
                        <p className={`text-xs ${v.is_published ? "text-success" : "text-muted-foreground"}`}>{v.is_published ? "Publicado" : "Rascunho"}</p>
                      </div>
                      <div className="col-span-2 flex flex-wrap gap-1 sm:col-span-1">
                        <Button size="icon" variant="ghost" disabled={i === 0} onClick={() => move(v, -1)} aria-label="Subir"><ArrowUp size={16} /></Button>
                        <Button size="icon" variant="ghost" disabled={i === group.length - 1} onClick={() => move(v, 1)} aria-label="Descer"><ArrowDown size={16} /></Button>
                        <Button size="icon" variant="ghost" onClick={() => togglePublish(v)} aria-label={v.is_published ? "Retirar" : "Publicar"}>{v.is_published ? <EyeOff size={16} /> : <Eye size={16} />}</Button>
                        <Button size="icon" variant="ghost" onClick={() => setEditing(v)} aria-label="Editar"><Pencil size={16} /></Button>
                        <Button size="icon" variant="ghost" onClick={() => remove(v)} aria-label="Eliminar"><Trash2 size={16} className="text-destructive" /></Button>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </section>
        <aside className="space-y-4">
          {editing && <VideoForm key={editing === "new" ? "new" : editing.id} initial={editing === "new" ? null : editing} nextOrder={(data ?? []).length} onDone={() => { setEditing(null); refresh(); }} onCancel={() => setEditing(null)} />}
          {preview && <div className="space-y-2 rounded-2xl border border-border bg-card p-3"><VideoPlayer video={preview} /><p className="text-sm font-semibold">{preview.title}</p><p className="text-xs text-muted-foreground">{audienceLabel(preview.audience)}</p></div>}
        </aside>
      </div>
    </AppShell>
  );
}

function VideoForm({ initial, nextOrder, onDone, onCancel }: { initial: LearningVideo | null; nextOrder: number; onDone: () => void; onCancel: () => void }) {
  const [title, setTitle] = useState(initial?.title ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [audience, setAudience] = useState(initial?.audience ?? "clientes");
  const [source, setSource] = useState<"youtube" | "upload">((initial?.source_type as "youtube" | "upload") ?? "youtube");
  const [link, setLink] = useState(initial?.youtube_id ? `https://youtu.be/${initial.youtube_id}` : "");
  const [file, setFile] = useState<File | null>(null);
  const [publish, setPublish] = useState(initial?.is_published ?? false);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (title.trim().length < 3) return toast.error("O título precisa de pelo menos 3 caracteres.");
    let youtube_id: string | null = null;
    let storage_path: string | null = initial?.source_type === "upload" ? initial.storage_path : null;
    if (source === "youtube") {
      youtube_id = parseYouTubeId(link);
      if (!youtube_id) return toast.error("Link do YouTube inválido.");
      storage_path = null;
    } else if (file) {
      if (!VIDEO_TYPES.includes(file.type)) return toast.error("Formato não suportado. Use MP4, WebM ou MOV.");
      if (file.size > MAX_VIDEO_BYTES) return toast.error("O ficheiro excede 50 MB.");
    } else if (!storage_path) return toast.error("Escolha um ficheiro de vídeo.");

    setBusy(true);
    try {
      if (source === "upload" && file) {
        const ext = file.name.split(".").pop() || "mp4";
        const path = `${crypto.randomUUID()}.${ext}`;
        const { error } = await supabase.storage.from("learning-videos").upload(path, file, { contentType: file.type });
        if (error) throw new Error("Falha no envio do vídeo. Verifique a ligação e tente novamente.");
        storage_path = path;
      }
      const row = { title: title.trim(), description: description.trim() || null, audience, source_type: source, youtube_id, storage_path, is_published: publish };
      const { data: u } = await supabase.auth.getUser();
      const { error } = initial
        ? await supabase.from("learning_videos").update(row).eq("id", initial.id)
        : await supabase.from("learning_videos").insert({ ...row, sort_order: nextOrder, created_by: u.user?.id ?? null });
      if (error) throw new Error("Não foi possível guardar o vídeo.");
      if (initial?.storage_path && initial.storage_path !== storage_path) await supabase.storage.from("learning-videos").remove([initial.storage_path]);
      toast.success("Vídeo guardado.");
      onDone();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro");
    } finally { setBusy(false); }
  };

  return (
    <form onSubmit={submit} className="space-y-3 rounded-2xl border border-border bg-card p-4 shadow-[var(--shadow-soft)]">
      <h2 className="font-semibold">{initial ? "Editar vídeo" : "Novo vídeo"}</h2>
      <div className="space-y-1.5"><Label className="text-xs">Título</Label><Input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={160} /></div>
      <div className="space-y-1.5"><Label className="text-xs">Descrição</Label><Textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} maxLength={2000} /></div>
      <div className="space-y-1.5"><Label className="text-xs">Destinado a</Label>
        <select value={audience} onChange={(e) => setAudience(e.target.value)} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
          {AUDIENCES.map((a) => <option key={a.value} value={a.value}>{a.label}</option>)}
        </select>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {(["youtube", "upload"] as const).map((s) => (
          <button type="button" key={s} onClick={() => setSource(s)} className={`rounded-lg border px-3 py-2 text-sm ${source === s ? "border-primary bg-accent text-accent-foreground" : "border-border"}`}>{s === "youtube" ? "Link do YouTube" : "Enviar ficheiro"}</button>
        ))}
      </div>
      {source === "youtube" ? (
        <div className="space-y-1.5"><Label className="text-xs">Link</Label><Input value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://youtu.be/…" /></div>
      ) : (
        <div className="space-y-1.5"><Label className="text-xs">Ficheiro (MP4, WebM ou MOV, até 50 MB)</Label><Input type="file" accept="video/mp4,video/webm,video/quicktime" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
          {initial?.storage_path && !file && <p className="text-[11px] text-muted-foreground">Mantém o ficheiro atual se não escolher outro.</p>}
        </div>
      )}
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={publish} onChange={(e) => setPublish(e.target.checked)} /> Publicar já</label>
      <div className="flex gap-2"><Button type="button" variant="outline" className="flex-1" onClick={onCancel}>Cancelar</Button><Button type="submit" disabled={busy} className="flex-1">{busy ? <Loader2 className="animate-spin" /> : "Guardar"}</Button></div>
    </form>
  );
}
