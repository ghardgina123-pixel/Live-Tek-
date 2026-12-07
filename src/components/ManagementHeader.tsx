import { Link } from "@tanstack/react-router";
import { ArrowLeft, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { NotificationBell } from "@/components/NotificationBell";

export function ManagementHeader({ title, refresh, refreshing, backTo = "/admin-dashboard", notifications = false }: { title: string; refresh: () => void; refreshing: boolean; backTo?: "/admin-dashboard" | "/perfil"; notifications?: boolean }) {
  return <header className="flex items-center gap-3 border-b border-border bg-card px-5 pb-4 pt-6 text-foreground">
    <Button variant="ghost" size="icon" asChild><Link to={backTo} aria-label="Voltar ao painel"><ArrowLeft size={18} /></Link></Button>
    <h1 className="min-w-0 flex-1 text-lg font-semibold">{title}</h1>
    {notifications && <NotificationBell />}
    <Button variant="ghost" size="icon" title="Atualizar" aria-label="Atualizar" disabled={refreshing} onClick={refresh}><RefreshCw size={18} className={refreshing ? "animate-spin" : ""} /></Button>
  </header>;
}