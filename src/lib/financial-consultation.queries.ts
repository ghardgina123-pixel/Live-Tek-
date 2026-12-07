import { queryOptions } from '@tanstack/react-query';
import { getFinancialBeneficiaries, getFinancialAudit } from './financial-consultation.functions';
import { consultationFilters, auditFilters, type ConsultationFilters, type AuditFilters } from './financial-consultation.schemas';
export const beneficiariesOptions=(filters:ConsultationFilters=consultationFilters.parse({}))=>queryOptions({queryKey:['finance-consultation','beneficiaries',filters],queryFn:()=>getFinancialBeneficiaries({data:filters}),staleTime:0,gcTime:0});
export const financialAuditOptions=(filters:AuditFilters=auditFilters.parse({}))=>queryOptions({queryKey:['finance-consultation','audit',filters],queryFn:()=>getFinancialAudit({data:filters}),staleTime:0,gcTime:0});
