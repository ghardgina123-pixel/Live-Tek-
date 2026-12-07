import {describe,it,expect} from 'vitest';
import {revealRequest,consultationFilters} from '../financial-consultation.schemas';
const reference={id:'00000000-0000-4000-8000-000000000201',kind:'store'};
describe('Regras da consulta financeira',()=>{
 it('rejeita revelação sem justificação',()=>{expect(revealRequest.safeParse({...reference,reason:''}).success).toBe(false);});
 it('aceita justificação explícita e beneficiário válido',()=>{expect(revealRequest.safeParse({...reference,reason:'Conferência autorizada do titular'}).success).toBe(true);});
 it('não aceita tipos de beneficiário alheios ao Conjunto 3',()=>{expect(consultationFilters.safeParse({kind:'company'}).success).toBe(false);});
});
