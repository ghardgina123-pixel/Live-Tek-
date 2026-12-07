import { AppShell } from '@/components/AppShell';
import { createFileRoute } from '@tanstack/react-router';
import { BeneficiaryConsultation } from '@/components/FinancialConsultation';
import { PanelErrorBoundary } from '@/components/PanelErrorBoundary';
import { beneficiariesOptions } from '@/lib/financial-consultation.queries';
import { brandMeta } from '@/lib/brand-meta';
export const Route=createFileRoute('/_authenticated/admin/beneficiarios')({head:()=>({meta:brandMeta([{title:'Beneficiários e dados bancários — Live Teká'},{name:'description',content:'Consulta autorizada de beneficiários, destinos bancários mascarados e histórico financeiro da Live Teká.'},{name:'robots',content:'noindex'}])}),loader:({context})=>context.queryClient.ensureQueryData(beneficiariesOptions()),component:()=> <AppShell><BeneficiaryConsultation/></AppShell>,errorComponent:PanelErrorBoundary});
