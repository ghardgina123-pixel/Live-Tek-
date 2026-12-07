import { AppShell } from '@/components/AppShell';
import { createFileRoute } from '@tanstack/react-router';
import { operationalMetricsOptions } from '@/lib/operational-metrics.queries';
import { metricsFilters } from '@/lib/operational-metrics.schemas';
import { OperationalMetrics } from '@/components/OperationalMetrics';
import { PanelErrorBoundary } from '@/components/PanelErrorBoundary';
import { brandMeta } from '@/lib/brand-meta';
export const Route=createFileRoute('/_authenticated/admin/metricas')({
 head:()=>({meta:brandMeta([{title:'Métricas e indicadores — Live Teká'},{name:'description',content:'Métricas operacionais e comerciais verificáveis da Live Teká, com filtros de período e localização.'},{name:'robots',content:'noindex'}])}),
 validateSearch:search=>metricsFilters.parse(search),loaderDeps:({search})=>search,
 loader:({context,deps})=>context.queryClient.ensureQueryData(operationalMetricsOptions(deps)),
 component:()=> <AppShell><OperationalMetrics/></AppShell>,errorComponent:PanelErrorBoundary,notFoundComponent:()=> <p className="p-6">Métricas não encontradas.</p>,
});
