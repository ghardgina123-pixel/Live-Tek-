import { AppShell } from '@/components/AppShell';
import { createFileRoute } from '@tanstack/react-router';
import { z } from 'zod';
import { FinancialAuditConsultation } from '@/components/FinancialConsultation';
import { PanelErrorBoundary } from '@/components/PanelErrorBoundary';
import { financialAuditOptions } from '@/lib/financial-consultation.queries';
import { auditFilters,beneficiaryKind } from '@/lib/financial-consultation.schemas';
import { brandMeta } from '@/lib/brand-meta';
export const Route=createFileRoute('/_authenticated/admin/auditoria')({head:()=>({meta:brandMeta([{title:'Auditoria financeira — Live Teká'},{name:'description',content:'Consulta dos registos financeiros e acessos a dados bancários, com pesquisa por responsável, beneficiário, operação e datas.'},{name:'robots',content:'noindex'}])}),validateSearch:z.object({beneficiary:z.union([z.uuid(),z.literal('')]).default(''),kind:z.union([beneficiaryKind,z.literal('')]).default('')}),loaderDeps:({search})=>search,loader:({context,deps})=>context.queryClient.ensureQueryData(financialAuditOptions(auditFilters.parse(deps))),component:Page,errorComponent:PanelErrorBoundary});
function Page(){const search=Route.useSearch();return <AppShell><FinancialAuditConsultation key={`${search.beneficiary}-${search.kind}`} {...search}/></AppShell>;}
