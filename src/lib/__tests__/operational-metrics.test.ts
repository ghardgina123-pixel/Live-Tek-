import {describe,it,expect} from 'vitest';
import {completionRate,metricsFilters} from '../operational-metrics.schemas';
describe('Metrics input integrity',()=>{
 it('rejects reversed dates',()=>{expect(metricsFilters.safeParse({from:'2026-12-07',to:'2026-12-01'}).success).toBe(false);});
 it('rejects invalid geographic identifiers',()=>{expect(metricsFilters.safeParse({country:'Angola'}).success).toBe(false);});
 it('rejects invented calendar dates',()=>{expect(metricsFilters.safeParse({from:'2026-02-30'}).success).toBe(false);});
 it('no deliveries is unknown completion rate, not a fabricated zero-percent success',()=>{expect(completionRate(0,0)).toBeNull();});
 it('completion is completed divided by total',()=>{expect(completionRate(3,4)).toBe(75);});
});
