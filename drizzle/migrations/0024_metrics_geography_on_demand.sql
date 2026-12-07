CREATE OR REPLACE FUNCTION public.admin_operational_metrics(_filters jsonb DEFAULT '{}'::jsonb)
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
COMMENT ON FUNCTION public.admin_operational_metrics(jsonb) IS 'Read-only real metrics; protected General Manager plus finance.view; geography loaded one selected level at a time; no bank data or write authority';