import {expect,test} from 'vitest'
import {csvRows,fromTable} from './browserImport'
const head='date,channel,campaign,spend,impressions,clicks,leads,revenue'
test('CSV with BOM and quoted commas',()=>expect(csvRows('\uFEFF'+head+'\n2026-12-07,VK,"A,B",100,200,12,1,555')[0].campaign).toBe('A,B'))
test('decimal comma',()=>expect(csvRows(head.replaceAll(',',';')+'\n2026-12-07;VK;A;1,25;20;1;0;0')[0].spend).toBe(1.25))
test('invalid dates',()=>expect(()=>csvRows(head+'\n2026-02-30,VK,A,1,2,3,4,5')).toThrow())
test('empty spend',()=>expect(()=>csvRows(head+'\n2026-02-28,VK,A,,2,3,4,5')).toThrow())
test('Excel date',()=>expect(fromTable([head.split(','),[new Date('2026-12-07'),'VK','A',1,2,3,4,5]])[0].date).toBe('2026-12-07'))
