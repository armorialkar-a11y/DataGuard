import {browserRows} from './browserImport'
declare const __PAGES__: boolean
import {useState,useEffect,useRef} from 'react'
import {createRoot} from 'react-dom/client'
import {BarChart,Bar,ResponsiveContainer,XAxis,YAxis,Tooltip,CartesianGrid} from 'recharts'
import {ChartNoAxesCombined,Download,Upload,RotateCcw} from 'lucide-react'
import {group,totals,quote,type Row} from './metrics'
import './style.css'

const fmt=(x:number|null,end='')=>x===null?'—':x.toLocaleString('ru-RU',{maximumFractionDigits:2})+end
const rub=(x:number|null)=>fmt(x,' ₽')
function App(){
  const [rows,setRows]=useState<Row[]>([]),[channel,setChannel]=useState(''),[start,setStart]=useState(''),[end,setEnd]=useState('')
  const [file,setFile]=useState('Демо'),[busy,setBusy]=useState(false),[error,setError]=useState('')
  const [mode,setMode]=useState<'campaign'|'channel'>('campaign')
  const input=useRef<HTMLInputElement>(null)
  function reset(){setChannel('');setStart('');setEnd('')}
  async function load(f?:File){
    setBusy(true);setError('')
    try{
      if(f&&f.size>2000000)throw Error('Файл больше 2 МБ')
      const ext=f?.name.split('.').pop()?.toLowerCase()
      if(f&&ext!=='csv'&&ext!=='xlsx')throw Error('Выберите CSV или XLSX')
      if(__PAGES__){
        setRows(await browserRows(f));setFile(f?.name??'Демо');reset();return
      }
      const res=await (f?fetch('/api/import/'+ext,{method:'POST',body:f}):fetch('/api/demo'))
      const data=await res.json()
      if(!res.ok)throw Error(data.detail)
      setRows(data);setFile(f?.name??'Демо');reset()
    }catch(e){setError(e instanceof Error?e.message:'Ошибка загрузки')}
    finally{setBusy(false)}
  }
  useEffect(()=>{void load()},[])
  const active=rows.filter(r=>(!channel||r.channel===channel)&&(!start||r.date>=start)&&(!end||r.date<=end))
  const t=totals(active), list=group(active,mode), bars=group(active,'channel').sort((a,b)=>b.spend-a.spend).slice(0,8)
  function download(){
    const csv=[['Площадка','Кампания','Расходы, ₽','Выручка, ₽','Показы','Клики','Заявки','CTR, %','CPL, ₽','ROAS, ×'],
      ...list.map(r=>[r.channel,mode==='channel'?'':r.name,r.spend,r.revenue,r.impressions,r.clicks,r.leads,r.ctr,r.cpl,r.roas])]
      .map(line=>line.map(v=>quote(typeof v==='number'?String(+v.toFixed(4)).replace('.',','):v??'')).join(';')).join('\r\n')
    const a=document.createElement('a')
    a.href=URL.createObjectURL(new Blob(['\uFEFF',csv],{type:'text/csv;charset=utf-8'}))
    a.download='DataGuard-report.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
  }
  return <><header><nav className="flex items-center gap-3 flex-wrap"><b className="flex gap-2 items-center mr-auto"><ChartNoAxesCombined/>DataGuard</b>
    <a download="demo.csv" href={__PAGES__?"./demo.csv":"/api/template"}>Шаблон CSV</a><button disabled={busy} onClick={()=>load()}>Демо</button>
    <button disabled={busy} className="primary" onClick={()=>input.current?.click()}><Upload size={16}/>Загрузить файл</button>
    <input ref={input} type="file" hidden accept=".csv,.xlsx" onChange={e=>{const f=e.target.files?.[0];if(f)void load(f);e.target.value=''}}/></nav></header>
    <main><div className="flex items-center gap-3 flex-wrap"><h1>Эффективность рекламы</h1><span className="tag">{busy?'Загрузка…':file}</span></div>
    <p>CSV или XLSX до 2 МБ · Расходы и выручка в рублях{__PAGES__&&" · Файлы обрабатываются в браузере и не отправляются на сервер"}</p>
    {error&&<p role="alert">{error}. Данные на экране не изменились.</p>}
    <section className="flex flex-wrap gap-3 items-end">
    <label>Площадка<select value={channel} onChange={e=>setChannel(e.target.value)}><option value="">Все площадки</option>{Array.from(new Set(rows.map(r=>r.channel))).map(c=><option key={c}>{c}</option>)}</select></label>
    <label>С<input type="date" value={start} onChange={e=>setStart(e.target.value)}/></label>
    <label>По<input type="date" value={end} onChange={e=>setEnd(e.target.value)}/></label>
    <button onClick={reset}><RotateCcw size={15}/>Сбросить</button>
    <button className="md:ml-auto" disabled={!active.length} onClick={download}><Download size={16}/>Отчёт CSV</button></section>
    {!active.length?<section>{busy?'Загрузка…':start&&end&&start>end?'Дата начала позже даты окончания':'За выбранный период нет данных'}</section>:<>
    <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 my-5">{[['Расходы',rub(t.spend)],['Выручка',rub(t.revenue)],['ROAS',fmt(t.roas,'×')],['Заявки',fmt(t.leads)],['Цена заявки',rub(t.cpl)]].map(([label,value])=><article key={label}>{label}<strong>{value}</strong></article>)}</div>
    <section><div className="flex flex-wrap gap-4 items-center mb-4"><h2 className="mr-auto">Сравнение площадок</h2><span>🟣 Расходы</span><span>🟢 Выручка</span></div>
    {group(active,'channel').length>8&&<p>Показаны 8 крупнейших площадок по расходам</p>}
    <ResponsiveContainer width="100%" height={Math.max(155,bars.length*68)}>
    <BarChart data={bars} layout="vertical" margin={{right:20}}><CartesianGrid horizontal={false} stroke="#e9edf2"/><XAxis type="number" tickFormatter={v=>Intl.NumberFormat('ru',{notation:'compact'}).format(v)} axisLine={false} tickLine={false}/><YAxis type="category" width={93} dataKey="name" tickFormatter={v=>v.length>13?v.slice(0,12)+'…':v} axisLine={false} tickLine={false}/><Tooltip formatter={v=>rub(Number(v))}/><Bar name="Расходы" dataKey="spend" fill="#8351cf" barSize={13} radius={[0,5,5,0]}/><Bar name="Выручка" dataKey="revenue" fill="#179970" barSize={13} radius={[0,5,5,0]}/></BarChart></ResponsiveContainer></section>
    <section><div className="flex items-center gap-2 flex-wrap mb-4"><h2 className="mr-auto">Результаты по ROAS</h2>
    <button aria-pressed={mode==='campaign'} onClick={()=>setMode('campaign')}>Кампании</button><button aria-pressed={mode==='channel'} onClick={()=>setMode('channel')}>Площадки</button></div>
    <div className="overflow-x-auto"><table><thead><tr>{['Площадка',...(mode==='campaign'?['Кампания']:[]),'Расходы','Выручка','CTR','Заявки','CPL','ROAS'].map(h=><th key={h}>{h}</th>)}</tr></thead>
    <tbody>{list.map(r=><tr key={r.id}><td>{r.channel}</td>{mode==='campaign'&&<td>{r.name}</td>}<td>{rub(r.spend)}</td><td>{rub(r.revenue)}</td><td>{fmt(r.ctr,'%')}</td><td>{fmt(r.leads)}</td><td>{rub(r.cpl)}</td><td><b>{fmt(r.roas,'×')}</b></td></tr>)}</tbody></table></div>
    <p className="mt-4">ROAS — выручка на рубль рекламы, без учёта себестоимости. CPL — расходы на заявку. CTR — доля кликов от показов. Прочерк означает, что делитель равен нулю.</p></section></>}</main></>
}
createRoot(document.getElementById('root')!).render(<App/>)
