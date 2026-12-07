import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { setResponseHeader } from '@tanstack/react-start/server';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { consultationFilters, auditFilters, beneficiaryReference, revealRequest, beneficiaryPage, historyPage, auditPage } from './financial-consultation.schemas';
function failure(message:string){return new Error(message.includes('justification_required')?'Indique uma justificativa entre 10 e 500 caracteres.':message.includes('not_authorized')?'Acesso reservado.':'Não foi possível consultar os registos. Tente novamente.');}
export const getFinancialBeneficiaries=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(consultationFilters).handler(async({data,context})=>{
 setResponseHeader('Cache-Control','private, no-store');
 const res=await context.supabase.rpc('finance_beneficiaries',{_filters:data});
 if(res.error){if(res.error.message.includes('not_authorized'))return {allowed:false,canReveal:false,total:0,rows:[]};throw failure(res.error.message);}
 return {allowed:true,...beneficiaryPage.parse(res.data)};
});
export const getFinancialAudit=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(auditFilters).handler(async({data,context})=>{
 setResponseHeader('Cache-Control','private, no-store');
 const res=await context.supabase.rpc('finance_audit_search',{_filters:data});
 if(res.error){if(res.error.message.includes('not_authorized'))return {allowed:false,total:0,rows:[]};throw failure(res.error.message);}
 return {allowed:true,...auditPage.parse(res.data)};
});
export const getBeneficiaryHistory=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(beneficiaryReference).handler(async({data,context})=>{
 setResponseHeader('Cache-Control','private, no-store');
 const res=await context.supabase.rpc('finance_beneficiary_history',{_id:data.id,_kind:data.kind,_offset:data.offset});
 if(res.error)throw failure(res.error.message);return historyPage.parse(res.data);
});
export const revealBeneficiaryBank=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(revealRequest).handler(async({data,context})=>{
 setResponseHeader('Cache-Control','private, no-store');
 const res=await context.supabase.rpc('finance_reveal_bank',{_id:data.id,_kind:data.kind,_reason:data.reason});
 if(res.error)throw failure(res.error.message);
 return z.object({bank:z.string().nullable(),holder:z.string().nullable(),account:z.string().nullable(),bi:z.string().nullable()}).parse(res.data);
});
