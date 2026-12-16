export type Row = {date:string; channel:string; campaign:string; spend:number; impressions:number; clicks:number; leads:number; revenue:number}
export function totals(rows:Row[]) {
  const sum=(k:'spend'|'impressions'|'clicks'|'leads'|'revenue')=>rows.reduce((s,r)=>s+r[k],0)
  const spend=sum('spend'), revenue=sum('revenue'), leads=sum('leads'), clicks=sum('clicks'), impressions=sum('impressions')
  return {spend,revenue,leads,clicks,impressions,ctr:impressions?100*clicks/impressions:null,
    cpl:leads?spend/leads:null,roas:spend?revenue/spend:null}
}
export function group(rows:Row[],key:'channel'|'campaign'){
  const buckets=new Map<string,Row[]>()
  for(const r of rows){
    const id=key==='channel'?r.channel:JSON.stringify([r.channel,r.campaign])
    if(!buckets.has(id)) buckets.set(id,[])
    buckets.get(id)!.push(r)
  }
  return Array.from(buckets,([id,items])=>({id,name:items[0][key],channel:items[0].channel,...totals(items)}))
    .sort((a,b)=>(b.roas??-1)-(a.roas??-1))
}
export function quote(s:string){
  const value=/^[\s\u0000-\u001f]*[=+@-]/.test(s)?"'"+s:s
  return '"'+value.replaceAll('"','""')+'"'
}
