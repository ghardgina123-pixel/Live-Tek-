-- Read-only operational projections. No financial writers, policies, data or payment guards are replaced.
CREATE FUNCTION public.metrics_source_rows()
RETURNS TABLE(metric text, source text, id uuid, label text, occurred_at timestamptz, state text, amount numeric,
 country_id uuid, province_id uuid, municipality_id uuid, district_id uuid, category text, user_types text[], store_id uuid)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
WITH user_geo AS (
 SELECT au.id,p.display_name,au.created_at,p.last_seen_at,coalesce(p.country_id,a.country_id,c.id) country_id,a.province_id,a.municipality_id,a.district_id,
 ARRAY['customer']::text[] || CASE WHEN EXISTS(SELECT 1 FROM public.stores s WHERE s.owner_id=au.id AND s.partner_type='retail') THEN ARRAY['seller'] ELSE ARRAY[]::text[] END
 || CASE WHEN EXISTS(SELECT 1 FROM public.stores s WHERE s.owner_id=au.id AND s.partner_type='service') THEN ARRAY['service'] ELSE ARRAY[]::text[] END
 || CASE WHEN EXISTS(SELECT 1 FROM public.couriers q WHERE q.user_id=au.id) THEN ARRAY['courier'] ELSE ARRAY[]::text[] END
 || CASE WHEN EXISTS(SELECT 1 FROM public.affiliate_accounts q WHERE q.user_id=au.id) THEN ARRAY['affiliate'] ELSE ARRAY[]::text[] END types
 FROM auth.users au LEFT JOIN public.profiles p ON p.id=au.id LEFT JOIN LATERAL(SELECT * FROM public.addresses a WHERE a.user_id=au.id ORDER BY a.is_default DESC,a.updated_at DESC,a.id LIMIT 1)a ON true
 LEFT JOIN public.countries c ON c.code=p.country_code
), verified_orders AS (
 SELECT o.* FROM public.orders o WHERE o.paid_at IS NOT NULL AND o.status IN ('paid','preparing','shipped','delivered')
 AND EXISTS(SELECT 1 FROM public.payment_intents pi WHERE pi.order_id=o.id AND pi.status='paid' AND pi.verified_at IS NOT NULL
 AND public.is_trusted_payment_source(pi.verified_source) AND pi.amount_aoa=o.total_aoa)
), entities AS (
 SELECT ARRAY['users_registered'] || CASE WHEN u.last_seen_at>=current_timestamp-interval '30 days' THEN ARRAY['users_active'] ELSE ARRAY[]::text[] END tags,
 'profiles'::text source,u.id,coalesce(u.display_name,'Utilizador') label,u.created_at occurred_at,
 CASE WHEN u.last_seen_at>=current_timestamp-interval '30 days' THEN 'active' ELSE 'inactive' END state,0::numeric amount,
 u.country_id,u.province_id,u.municipality_id,u.district_id,NULL::text category,u.types user_types,NULL::uuid store_id FROM user_geo u
 UNION ALL
 SELECT ARRAY['stores_registered'] || CASE WHEN s.status='active' AND NOT s.is_suspended THEN ARRAY['stores_active'] ELSE ARRAY[]::text[] END
 || CASE WHEN EXISTS(SELECT 1 FROM public.lives l WHERE l.store_id=s.id) THEN ARRAY['stores_with_lives'] ELSE ARRAY[]::text[] END
 || CASE WHEN EXISTS(SELECT 1 FROM verified_orders o WHERE o.store_id=s.id) THEN ARRAY['stores_with_sales'] ELSE ARRAY[]::text[] END
 || CASE WHEN s.partner_type='service' THEN
 CASE WHEN EXISTS(SELECT 1 FROM public.service_submissions x WHERE x.store_id=s.id) THEN ARRAY['services_submitted'] ELSE ARRAY[]::text[] END
 || CASE WHEN s.status='active' AND NOT s.is_suspended THEN ARRAY['services_approved'] WHEN s.status='rejected' THEN ARRAY['services_rejected'] ELSE ARRAY[]::text[] END
 ELSE ARRAY[]::text[] END,
 'stores',s.id,s.name,s.created_at,s.status::text,0,s.country_id,s.province_id,s.municipality_id,s.district_id,coalesce(s.service_category,s.category),
 ARRAY[CASE WHEN s.partner_type='service' THEN 'service' ELSE 'seller' END],s.id FROM public.stores s
 UNION ALL
 SELECT CASE WHEN s.partner_type='service' THEN ARRAY['providers_registered'] ELSE ARRAY['sellers_registered'] ||
 CASE WHEN EXISTS(SELECT 1 FROM public.stores x WHERE x.owner_id=s.owner_id AND x.partner_type='retail' AND x.status='active' AND NOT x.is_suspended)
 THEN ARRAY['sellers_active'] ELSE ARRAY['sellers_inactive'] END END,
 'profiles',s.owner_id,coalesce(p.display_name,s.name),p.created_at,s.status::text,0,s.country_id,s.province_id,s.municipality_id,s.district_id,coalesce(s.service_category,s.category),
 ARRAY[CASE WHEN s.partner_type='service' THEN 'service' ELSE 'seller' END],s.id FROM public.stores s JOIN public.profiles p ON p.id=s.owner_id
 UNION ALL
 SELECT ARRAY['couriers_registered'] || CASE WHEN q.status='active' THEN ARRAY['couriers_active'] ELSE ARRAY[]::text[] END,
 'couriers',q.id,q.full_name,q.created_at,q.status::text,0,q.country_id,q.province_id,q.municipality_id,q.district_id,NULL,ARRAY['courier'],NULL FROM public.couriers q
 UNION ALL
 SELECT ARRAY['affiliates_registered'] || CASE WHEN q.is_active THEN ARRAY['affiliates_active'] ELSE ARRAY[]::text[] END,
 'affiliate_accounts',q.id,coalesce(u.display_name,'Afiliado'),q.created_at,CASE WHEN q.is_active THEN 'active' ELSE 'inactive' END,0,
 u.country_id,u.province_id,u.municipality_id,u.district_id,NULL,ARRAY['affiliate'],NULL FROM public.affiliate_accounts q JOIN user_geo u ON u.id=q.user_id
 UNION ALL
 SELECT ARRAY['services_published'],'products',p.id,p.name,p.created_at,p.status::text,0,s.country_id,s.province_id,s.municipality_id,s.district_id,
 s.service_category,ARRAY['service'],s.id FROM public.products p JOIN public.stores s ON s.id=p.store_id
 WHERE s.partner_type='service' AND p.status='approved' AND s.status='active' AND NOT s.is_suspended
 UNION ALL
 SELECT ARRAY['orders_total'] || CASE WHEN o.status='pending' THEN ARRAY['orders_pending'] WHEN o.status='cancelled' THEN ARRAY['orders_cancelled'] ELSE ARRAY[]::text[] END,
 'orders',o.id,s.name,o.created_at,o.status::text,o.total_aoa,
 CASE WHEN a.id IS NULL THEN s.country_id ELSE a.country_id END,CASE WHEN a.id IS NULL THEN s.province_id ELSE a.province_id END,
 CASE WHEN a.id IS NULL THEN s.municipality_id ELSE a.municipality_id END,CASE WHEN a.id IS NULL THEN s.district_id ELSE a.district_id END,
 coalesce(s.service_category,s.category),ARRAY[CASE WHEN s.partner_type='service' THEN 'service' ELSE 'seller' END,'customer'],s.id
 FROM public.orders o JOIN public.stores s ON s.id=o.store_id LEFT JOIN public.addresses a ON a.id=o.address_id
 UNION ALL
 SELECT ARRAY['sales_confirmed'] || CASE WHEN o.status='delivered' THEN ARRAY['sales_completed'] ELSE ARRAY[]::text[] END,
 'orders',o.id,s.name,o.paid_at,o.status::text,o.total_aoa,
 CASE WHEN a.id IS NULL THEN s.country_id ELSE a.country_id END,CASE WHEN a.id IS NULL THEN s.province_id ELSE a.province_id END,
 CASE WHEN a.id IS NULL THEN s.municipality_id ELSE a.municipality_id END,CASE WHEN a.id IS NULL THEN s.district_id ELSE a.district_id END,
 coalesce(s.service_category,s.category),ARRAY[CASE WHEN s.partner_type='service' THEN 'service' ELSE 'seller' END,'customer'],s.id
 FROM verified_orders o JOIN public.stores s ON s.id=o.store_id LEFT JOIN public.addresses a ON a.id=o.address_id
 UNION ALL
 SELECT ARRAY['platform_commissions'],'ledger_entries',l.id,s.name,l.created_at,l.status,l.commission_aoa,s.country_id,s.province_id,s.municipality_id,s.district_id,
 coalesce(s.service_category,s.category),ARRAY[CASE WHEN s.partner_type='service' THEN 'service' ELSE 'seller' END],s.id
 FROM public.ledger_entries l JOIN verified_orders o ON o.id=l.order_id JOIN public.stores s ON s.id=l.store_id WHERE l.kind='sale_credit' AND l.currency='AOA'
 UNION ALL
 SELECT ARRAY['deliveries_total'] || CASE WHEN d.courier_id IS NOT NULL THEN ARRAY['deliveries_assigned'] ELSE ARRAY[]::text[] END
 || CASE WHEN d.status IN ('packaging','in_transit') THEN ARRAY['deliveries_in_progress'] WHEN d.status='delivered' THEN ARRAY['deliveries_completed'] WHEN d.status='cancelled' THEN ARRAY['deliveries_cancelled'] ELSE ARRAY[]::text[] END,
 'deliveries',d.id,s.name,CASE WHEN d.status='delivered' THEN coalesce(d.delivered_at,d.created_at) ELSE d.created_at END,d.status,0,
 a.country_id,a.province_id,a.municipality_id,a.district_id,coalesce(s.service_category,s.category),ARRAY['courier','customer'],s.id
 FROM public.deliveries d JOIN public.orders o ON o.id=d.order_id JOIN public.stores s ON s.id=o.store_id LEFT JOIN public.addresses a ON a.id=o.address_id
 UNION ALL
 SELECT ARRAY['lives_total'],'lives',l.id,l.title,l.created_at,l.status::text,0,s.country_id,s.province_id,s.municipality_id,s.district_id,
 coalesce(s.service_category,s.category),ARRAY[CASE WHEN s.partner_type='service' THEN 'service' ELSE 'seller' END],s.id FROM public.lives l JOIN public.stores s ON s.id=l.store_id
 UNION ALL
 SELECT ARRAY['subscriptions_total'] || CASE WHEN x.status='active' AND x.expires_at>current_timestamp THEN ARRAY['subscriptions_active']
 WHEN x.status='expired' OR (x.status='active' AND x.expires_at<=current_timestamp) THEN ARRAY['subscriptions_expired'] WHEN x.status='pending' THEN ARRAY['subscriptions_pending'] ELSE ARRAY[]::text[] END,
 'store_subscriptions',x.id,x.plan,x.created_at,x.status,0,s.country_id,s.province_id,s.municipality_id,s.district_id,
 coalesce(s.service_category,s.category),ARRAY[CASE WHEN s.partner_type='service' THEN 'service' ELSE 'seller' END],s.id FROM public.store_subscriptions x JOIN public.stores s ON s.id=x.store_id
 UNION ALL
 SELECT ARRAY['affiliate_commissions'],'affiliate_commissions',x.id,coalesce(u.display_name,'Afiliado'),x.created_at,x.status::text,x.amount_aoa,
 u.country_id,u.province_id,u.municipality_id,u.district_id,NULL,ARRAY['affiliate'],NULL
 FROM public.affiliate_commissions x JOIN public.affiliate_accounts q ON q.id=x.affiliate_id JOIN user_geo u ON u.id=q.user_id WHERE x.status IN ('pending','released','paid')
 UNION ALL
 SELECT ARRAY['affiliate_sales'],'orders',o.id,coalesce(u.display_name,'Afiliado'),o.paid_at,o.status::text,o.total_aoa,
 u.country_id,u.province_id,u.municipality_id,u.district_id,NULL,ARRAY['affiliate'],o.store_id
 FROM verified_orders o JOIN public.affiliate_commissions x ON x.order_id=o.id AND x.status<>'cancelled'
 JOIN public.affiliate_accounts q ON q.id=x.affiliate_id JOIN user_geo u ON u.id=q.user_id
 UNION ALL
 SELECT ARRAY['withdrawals_total'] || CASE WHEN upper(w.status)='PENDING' THEN ARRAY['withdrawals_pending'] WHEN upper(w.status)='APPROVED' THEN ARRAY['withdrawals_approved']
 WHEN upper(w.status)='REJECTED' THEN ARRAY['withdrawals_rejected'] WHEN upper(w.status) IN ('PROCESSING','PAID') THEN ARRAY['withdrawals_processed'] ELSE ARRAY[]::text[] END,
 'store_withdrawals',w.id,s.name,w.created_at,lower(w.status),w.amount_aoa,s.country_id,s.province_id,s.municipality_id,s.district_id,
 coalesce(s.service_category,s.category),ARRAY[CASE WHEN s.partner_type='service' THEN 'service' ELSE 'seller' END],s.id
 FROM public.store_withdrawals w JOIN public.stores s ON s.id=w.store_id
 UNION ALL
 SELECT ARRAY['withdrawals_total'] || CASE WHEN w.status='pending' THEN ARRAY['withdrawals_pending'] WHEN w.status='approved' THEN ARRAY['withdrawals_approved']
 WHEN w.status='rejected' THEN ARRAY['withdrawals_rejected'] WHEN w.status IN ('processing','paid') THEN ARRAY['withdrawals_processed'] ELSE ARRAY[]::text[] END,
 'payout_requests',w.id,coalesce(u.display_name,'Beneficiário'),w.created_at,w.status,w.amount_aoa,u.country_id,u.province_id,u.municipality_id,u.district_id,
 NULL,ARRAY[CASE WHEN w.kind='affiliate' THEN 'affiliate' ELSE 'courier' END],NULL FROM public.payout_requests w JOIN user_geo u ON u.id=w.user_id
)
SELECT tag.metric,e.source,e.id,e.label,e.occurred_at,e.state,e.amount,e.country_id,e.province_id,e.municipality_id,e.district_id,e.category,e.user_types,e.store_id
FROM entities e CROSS JOIN LATERAL unnest(e.tags) tag(metric);
$$;
REVOKE ALL ON FUNCTION public.metrics_source_rows() FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION public.admin_operational_metrics(_filters jsonb DEFAULT '{}'::jsonb)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE f date:=coalesce(nullif(_filters->>'from','')::date,(current_timestamp AT TIME ZONE 'Africa/Luanda')::date-29);
 t date:=coalesce(nullif(_filters->>'to','')::date,(current_timestamp AT TIME ZONE 'Africa/Luanda')::date);
 grain text:=coalesce(_filters->>'granularity','day'); answer jsonb;
BEGIN
 IF NOT public.staff_inviter_valid(auth.uid()) OR NOT public.staff_can('finance.view') THEN RAISE EXCEPTION 'not_authorized'; END IF;
 IF grain NOT IN ('day','week','month','year') OR t<f OR t-f>7300 OR (grain='day' AND t-f>730) THEN RAISE EXCEPTION 'invalid_period'; END IF;
 IF nullif(_filters->>'municipality','') IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.municipalities m WHERE m.id=(_filters->>'municipality')::uuid AND (nullif(_filters->>'province','') IS NULL OR m.province_id=(_filters->>'province')::uuid)) THEN RAISE EXCEPTION 'invalid_geography'; END IF;
 IF nullif(_filters->>'province','') IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.provinces p WHERE p.id=(_filters->>'province')::uuid AND (nullif(_filters->>'country','') IS NULL OR p.country_id=(_filters->>'country')::uuid)) THEN RAISE EXCEPTION 'invalid_geography'; END IF;
 IF nullif(_filters->>'district','') IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.districts d WHERE d.id=(_filters->>'district')::uuid AND (nullif(_filters->>'municipality','') IS NULL OR d.municipality_id=(_filters->>'municipality')::uuid)) THEN RAISE EXCEPTION 'invalid_geography'; END IF;
 WITH scoped AS MATERIALIZED (
 SELECT DISTINCT ON(r.metric,r.source,r.id) r.* FROM public.metrics_source_rows() r
 WHERE (nullif(_filters->>'country','') IS NULL OR r.country_id=(_filters->>'country')::uuid)
 AND (nullif(_filters->>'province','') IS NULL OR r.province_id=(_filters->>'province')::uuid)
 AND (nullif(_filters->>'municipality','') IS NULL OR r.municipality_id=(_filters->>'municipality')::uuid)
 AND (nullif(_filters->>'district','') IS NULL OR r.district_id=(_filters->>'district')::uuid)
 AND (nullif(_filters->>'category','') IS NULL OR r.category=_filters->>'category')
 AND (nullif(_filters->>'state','') IS NULL OR r.state=_filters->>'state')
 AND (nullif(_filters->>'userType','') IS NULL OR (_filters->>'userType')=ANY(r.user_types))
 ORDER BY r.metric,r.source,r.id,r.store_id
 ), period AS MATERIALIZED (
 SELECT * FROM scoped WHERE occurred_at >= (f::timestamp AT TIME ZONE 'Africa/Luanda') AND occurred_at < ((t+1)::timestamp AT TIME ZONE 'Africa/Luanda')
 ), totals AS (SELECT metric,count(*) count,coalesce(sum(amount),0) amount FROM period GROUP BY metric),
 overall AS (SELECT metric,count(*) count,coalesce(sum(amount),0) amount FROM scoped GROUP BY metric),
 series AS (SELECT date_trunc(grain,occurred_at AT TIME ZONE 'Africa/Luanda')::date bucket,
 count(*) FILTER(WHERE metric='users_registered') registrations,count(*) FILTER(WHERE metric='orders_total') orders,
 count(*) FILTER(WHERE metric='lives_total') lives,coalesce(sum(amount) FILTER(WHERE metric='sales_confirmed'),0) sales
 FROM period GROUP BY 1), buckets AS (SELECT generate_series(date_trunc(grain,f::timestamp),t::timestamp,('1 '||grain)::interval)::date bucket),
 details AS (SELECT * FROM period WHERE metric=coalesce(_filters->>'metric','users_registered') ORDER BY occurred_at DESC,id LIMIT 25 OFFSET least(greatest(coalesce((_filters->>'offset')::int,0),0),100000)),
 shops AS (SELECT store_id,max(label) name,count(*) sales,sum(amount) volume FROM period WHERE metric='sales_confirmed' GROUP BY store_id),
 plans AS (SELECT label plan,count(*) total,count(*) FILTER(WHERE state='pending') pending,count(*) FILTER(WHERE state='active' AND EXISTS(SELECT 1 FROM public.store_subscriptions x WHERE x.id=period.id AND x.expires_at>current_timestamp)) active, count(*) FILTER(WHERE state='expired' OR (state='active' AND EXISTS(SELECT 1 FROM public.store_subscriptions x WHERE x.id=period.id AND x.expires_at<=current_timestamp))) expired FROM period WHERE metric='subscriptions_total' GROUP BY label)
 SELECT jsonb_build_object('allowed',true,'asOf',current_timestamp,'currency','AOA','timezone','Africa/Luanda',
 'totals',coalesce((SELECT jsonb_object_agg(metric,jsonb_build_object('count',count,'amount',amount)) FROM totals),'{}'),
 'overall',coalesce((SELECT jsonb_object_agg(metric,jsonb_build_object('count',count,'amount',amount)) FROM overall),'{}'),
 'series',coalesce((SELECT jsonb_agg(jsonb_build_object('bucket',b.bucket,'registrations',coalesce(s.registrations,0),'orders',coalesce(s.orders,0),'lives',coalesce(s.lives,0),'sales',coalesce(s.sales,0)) ORDER BY b.bucket) FROM buckets b LEFT JOIN series s USING(bucket)),'[]'),
 'details',coalesce((SELECT jsonb_agg(jsonb_build_object('id',id,'source',source,'label',label,'date',occurred_at,'state',state,'amount',amount,'storeId',store_id)) FROM details),'[]'),
 'detailTotal',coalesce((SELECT count FROM totals WHERE metric=coalesce(_filters->>'metric','users_registered')),0),
 'shops',coalesce((SELECT jsonb_agg(x) FROM (SELECT * FROM shops ORDER BY volume DESC LIMIT 100)x),'[]'),
 'plans',coalesce((SELECT jsonb_agg(x) FROM plans x),'[]'),
 'geography',jsonb_build_object('countries',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',id,'name',name,'parent',NULL) ORDER BY name),'[]') FROM public.countries),
 'provinces',CASE WHEN nullif(_filters->>'country','') IS NULL THEN '[]'::jsonb ELSE (SELECT coalesce(jsonb_agg(jsonb_build_object('id',id,'name',name,'parent',country_id) ORDER BY name),'[]') FROM public.provinces WHERE country_id=(_filters->>'country')::uuid) END,
 'municipalities',CASE WHEN nullif(_filters->>'province','') IS NULL THEN '[]'::jsonb ELSE (SELECT coalesce(jsonb_agg(jsonb_build_object('id',id,'name',name,'parent',province_id) ORDER BY name),'[]') FROM public.municipalities WHERE province_id=(_filters->>'province')::uuid) END,
 'districts',CASE WHEN nullif(_filters->>'municipality','') IS NULL THEN '[]'::jsonb ELSE (SELECT coalesce(jsonb_agg(jsonb_build_object('id',id,'name',name,'parent',municipality_id) ORDER BY name),'[]') FROM public.districts WHERE municipality_id=(_filters->>'municipality')::uuid) END),
 'categories',coalesce((SELECT jsonb_agg(DISTINCT coalesce(service_category,category)) FILTER(WHERE coalesce(service_category,category) IS NOT NULL) FROM public.stores),'[]'),
 'states',coalesce((SELECT jsonb_agg(DISTINCT state) FROM scoped),'[]'),
 'bankPaidAmount',NULL,'bankPaidReason','Sem fonte de confirmação bancária autenticada instalada') INTO answer;
 RETURN answer;
END $$;
REVOKE ALL ON FUNCTION public.admin_operational_metrics(jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.admin_operational_metrics(jsonb) TO authenticated;
COMMENT ON FUNCTION public.admin_operational_metrics(jsonb) IS 'Read-only real metrics; protected General Manager plus finance.view; no bank data or write authority';
