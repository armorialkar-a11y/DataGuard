import {expect,test} from 'vitest'
import {totals,group,quote} from './metrics'
const row={date:'2026-01-01',campaign:'A',channel:'VK',clicks:50,impressions:1000,leads:5,spend:100,revenue:300}
test('ratios use sums',()=>expect(totals([row,{...row,spend:500}])).toMatchObject({roas:1,cpl:60,ctr:5}))
test('zero denominators',()=>expect(totals([])).toMatchObject({roas:null,cpl:null,ctr:null}))
test('same name across channels',()=>expect(group([row,{...row,channel:'TG'}],'campaign')).toHaveLength(2))
test('safe spreadsheet text',()=>expect(quote('=1')).toBe('"\'=1"'))
