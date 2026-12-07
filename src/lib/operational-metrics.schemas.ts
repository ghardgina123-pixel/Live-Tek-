import { z } from 'zod';
const optionalId = z.union([z.literal(''), z.uuid()]).default('');
const date = z.iso.date().refine(value => {
 const parsed = new Date(`${value}T00:00:00Z`);
 return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0,10) === value;
}, 'Indique uma data existente no calendário.');
export function metricsToday() { return new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Luanda', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()); }
export const metricsFilters = z.object({
 from: date.default(() => `${metricsToday().slice(0,7)}-01`), to: date.default(metricsToday), granularity: z.enum(['day','week','month','year']).default('month'),
 country: optionalId, province: optionalId, municipality: optionalId, district: optionalId,
 userType: z.enum(['','customer','seller','service','courier','affiliate']).default(''), category: z.string().max(100).default(''), state: z.string().max(40).default(''),
 metric: z.string().max(60).default('users_registered'), offset: z.coerce.number().int().min(0).max(100000).default(0),
}).refine(v => v.from <= v.to, { message: 'O fim do período deve ser posterior ao início.' });
export type MetricsFilters = z.infer<typeof metricsFilters>;
const summary = z.record(z.string(), z.object({count: z.number(), amount: z.number()}));
const location = z.object({id:z.string(),name:z.string(),parent:z.string().nullable()});
export const metricsResult = z.object({allowed:z.literal(true),asOf:z.string(),currency:z.literal('AOA'),timezone:z.literal('Africa/Luanda'),totals:summary,overall:summary,
 series:z.array(z.object({bucket:z.string(),registrations:z.number(),orders:z.number(),lives:z.number(),sales:z.number()})),
 details:z.array(z.object({id:z.string(),source:z.string(),label:z.string(),date:z.string(),state:z.string().nullable(),amount:z.number().nullable(),storeId:z.string().nullable()})),
 detailTotal:z.number(),shops:z.array(z.object({store_id:z.string(),name:z.string(),sales:z.number(),volume:z.number()})),
 plans:z.array(z.object({plan:z.string().nullable(),total:z.number(),pending:z.number(),active:z.number(),expired:z.number()})),
 geography:z.object({countries:z.array(location),provinces:z.array(location),municipalities:z.array(location),districts:z.array(location)}),categories:z.array(z.string()),states:z.array(z.string().nullable()),
 bankPaidAmount:z.null(),bankPaidReason:z.string(),
});
export type MetricsResult = z.infer<typeof metricsResult>;
export const metricGroups = [
 {id:'general',label:'Geral',metrics:[['users_registered','Utilizadores registados'],['users_active','Utilizadores ativos · 30 dias'],['sellers_registered','Lojistas registados'],['stores_registered','Lojas registadas'],['stores_active','Lojas ativas'],['providers_registered','Prestadores de serviços'],['services_published','Ofertas de serviços publicadas'],['couriers_registered','Entregadores registados'],['affiliates_registered','Afiliados registados'],['orders_total','Encomendas'],['deliveries_completed','Entregas concluídas'],['lives_total','Transmissões Live']]},
 {id:'commerce',label:'Comercial',metrics:[['sales_confirmed','Vendas confirmadas'],['sales_completed','Vendas concluídas'],['platform_commissions','Comissões da plataforma'],['orders_pending','Encomendas pendentes'],['orders_cancelled','Encomendas canceladas'],['withdrawals_pending','Levantamentos pendentes'],['withdrawals_approved','Levantamentos aprovados'],['withdrawals_rejected','Levantamentos rejeitados'],['withdrawals_processed','Levantamentos em processamento / processados']]},
 {id:'stores',label:'Lojas e serviços',metrics:[['sellers_registered','Lojistas registados'],['sellers_active','Lojistas ativos'],['sellers_inactive','Lojistas inativos'],['stores_with_lives','Lojas com Lives'],['stores_with_sales','Lojas com vendas'],['services_submitted','Candidaturas a serviços submetidas'],['services_approved','Estabelecimentos de serviços aprovados'],['services_rejected','Estabelecimentos de serviços rejeitados'],['services_published','Ofertas de serviços publicadas'],['subscriptions_total','Adesões a planos'],['subscriptions_active','Subscrições ativas'],['subscriptions_expired','Subscrições expiradas'],['subscriptions_pending','Subscrições pendentes']]},
 {id:'logistics',label:'Logística e afiliados',metrics:[['couriers_registered','Entregadores registados'],['couriers_active','Entregadores ativos'],['deliveries_total','Entregas'],['deliveries_assigned','Entregas atribuídas'],['deliveries_in_progress','Entregas em curso'],['deliveries_completed','Entregas concluídas'],['deliveries_cancelled','Entregas canceladas'],['affiliates_registered','Afiliados registados'],['affiliates_active','Afiliados ativos'],['affiliate_sales','Vendas atribuídas a afiliados'],['affiliate_commissions','Comissões registadas de afiliados']]},
] as const;
export const moneyMetrics = new Set(['sales_confirmed','sales_completed','platform_commissions','orders_pending','orders_cancelled','withdrawals_pending','withdrawals_approved','withdrawals_rejected','withdrawals_processed','affiliate_sales','affiliate_commissions']);
export function completionRate(completed:number,total:number) {return total>0 ? completed/total*100 : null;}
