import { queryOptions } from '@tanstack/react-query';
import { getOperationalMetrics } from './operational-metrics.functions';
import { type MetricsFilters } from './operational-metrics.schemas';
export const operationalMetricsOptions=(filters:MetricsFilters)=>queryOptions({queryKey:['operational-metrics',filters],queryFn:()=>getOperationalMetrics({data:filters}),staleTime:0,gcTime:0,refetchInterval:30_000,refetchIntervalInBackground:false});
