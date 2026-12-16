import Papa from 'papaparse'
import {readSheet} from 'read-excel-file/universal-single-thread'
import type {Row} from './metrics'

const fields=['date','channel','campaign','spend','impressions','clicks','leads','revenue']
export function fromTable(table:unknown[][]): Row[]{
  const [head,...rows]=table
  const names=head?.map(v=>String(v??'').trim())??[]
  const bad=fields.filter(k=>names.filter(h=>h===k).length!==1)
  if(bad.length)throw Error('Проверьте заголовки: '+bad.join(', '))
  const idx=fields.map(k=>names.indexOf(k))
  const data=rows.filter(r=>r.some(x=>String(x??'').trim()))
  if(!data.length||data.length>10000)throw Error('Нужно от 1 до 10 000 строк данных')
  return data.map((r,i)=>{
    const [date,channel,campaign,...rest]=idx.map(j=>{
      const v=r[j]
      return v instanceof Date?v.toISOString().slice(0,10):String(v??'').trim()
    })
    if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||isNaN(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date)
      throw Error('Проверьте дату в записи '+(i+1))
    if(!channel||!campaign||Math.max(channel.length,campaign.length)>100)
      throw Error('Проверьте площадку и кампанию в записи '+(i+1))
    const [spend,impressions,clicks,leads,revenue]=rest.map((s,k)=>{
      const x=Number(s.replace(',','.'))
      if(!/^\d+([.,]\d{1,2})?$/.test(s)||x>1e10||(k>0&&k<4&&!Number.isInteger(x)))
        throw Error('Проверьте '+fields[k+3]+', запись '+(i+1))
      return x
    })
    return {date,channel,campaign,spend,impressions,clicks,leads,revenue}
  })
}

export function csvRows(text:string){
  const parsed=Papa.parse<string[]>(text,{skipEmptyLines:'greedy',delimitersToGuess:[',',';'],preview:10002})
  if(parsed.errors.length)throw Error('Проверьте разделитель и кавычки CSV')
  return fromTable(parsed.data)
}

export async function browserRows(file?:File){
  if(!file){
    const response=await fetch('./demo.csv')
    if(!response.ok)throw Error('Демо недоступно. Обновите страницу')
    return csvRows(await response.text())
  }
  if(/\.xlsx$/i.test(file.name)){
    const table=await readSheet(await file.arrayBuffer(),1).catch(()=>{throw Error('Не удалось открыть Excel. Проверьте формат XLSX')})
    return fromTable(table)
  }
  return csvRows(new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer()))
}
