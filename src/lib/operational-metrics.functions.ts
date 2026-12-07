import { createServerFn } from '@tanstack/react-start';
import { setResponseHeader } from '@tanstack/react-start/server';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { metricsFilters,metricsResult } from './operational-metrics.schemas';
export const getOperationalMetrics=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(metricsFilters).handler(async({data,context})=>{
 setResponseHeader('Cache-Control','private, no-store');
 const response=await context.supabase.rpc('admin_operational_metrics',{_filters:data});
 if(response.error){console.error('[metrics] rpc failure',response.error.code,response.error.message);if(response.error.message.includes('not_authorized')) return {allowed:false as const}; throw new Error(response.error.message.includes('invalid_period')?'Escolha um período até 20 anos; para evolução diária, até 730 dias.':response.error.message.includes('invalid_geography')?'A localização selecionada não corresponde à região.':'Não foi possível consultar as métricas. Tente novamente.');}
 return metricsResult.parse(response.data);
});
