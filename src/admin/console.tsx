'use client'
import {useState,useEffect,useRef} from 'react'
import {LockKeyhole,ShieldCheck,ArrowRight,ArrowUpRight,Search,RefreshCw,ClipboardList,FilePenLine,Wallet,PackageCheck,CheckCheck,Inbox,X,Store,LogOut,ChevronRight} from 'lucide-react'
import {type Order,statuses,price} from '../catalog'
import Detail from './detail'
type State={token:string,duration:number}
export type RequestFn=(path:string,body?:object)=>Promise<any>
const steps=[['quote','待报价',FilePenLine],['check','待核款',Wallet],['paid','待交付',PackageCheck],['done','已交付',CheckCheck]] as const
const labels:Record<string,string>={...statuses,'':'全部订单',paid:'待交付'}
const stamp=(t:number)=>new Date(t).toLocaleString('zh-CN',{hour12:false,timeZone:'Asia/Shanghai',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'})
const Brand=()=> <div className="deskbrand"><img src="/favicon.svg" alt=""/>巧智利 IP</div>
export default function Console(){
 const [session,start]=useState<State|null>(null),[msg,alert]=useState(''),[busy,wait]=useState(false)
 function lock(message='已锁定后台'){
   start(null);alert(message)
   if(session)void fetch('/api/merchant',{method:'POST',headers:{'Content-Type':'application/json','x-merchant-session':session.token},body:JSON.stringify({action:'lock'}),keepalive:true}).catch(()=>{})
 }
 useEffect(()=>{
   if(!session)return
   const timer=setTimeout(()=>lock('本次登录已到期，请重新验证。'),session.duration)
   const onLeave=()=>lock()
   window.addEventListener('pagehide',onLeave)
   return ()=>{clearTimeout(timer);window.removeEventListener('pagehide',onLeave)}
 },[session])
 async function unlock(form:HTMLFormElement){
   if(busy)return
   const password=new FormData(form).get('password'),otp=new FormData(form).get('otp')
   form.reset();wait(true);alert('')
   try{
     const res=await fetch('/api/merchant',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({password,otp})})
     const data=await res.json() as State & {error?:string}
     if(res.ok&&data.token)start(data)
     else alert(data.error||'验证失败，请重试。')
   }catch{alert('连接失败，请稍后重试。')}finally{wait(false)}
 }
 return <main className="desk">{session?<Board token={session.token} lock={lock}/>:<section className="entrance">
 <div className="unlock"><Brand/><div className="keyseal"><LockKeyhole/></div>
 <h1>商家管理后台</h1>
 <form method="post" action="/api/merchant" onSubmit={e=>{e.preventDefault();void unlock(e.currentTarget)}}>
 <p><ShieldCheck/>密码与动态口令验证</p>
 <label>后台密码<input required type="password" name="password" maxLength={128} placeholder="请输入后台密码" autoComplete="current-password"/></label>
 <label>动态口令<input type="text" required name="otp" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} autoComplete="one-time-code" placeholder="身份验证器中的 6 位数字"/></label>
 {msg&&<div className="deskmsg" role="alert">{msg}</div>}
 <button className="accent" disabled={busy}>{busy?'正在验证…':'进入后台'} <ArrowRight/></button></form>
 <a className="backstore" href="/"><Store/> 返回店铺</a>
 </div></section>}</main>
}
function Board({token,lock}:{token:string,lock:(s?:string)=>void}){
 const [stage,filter]=useState(''),[query,search]=useState(''),[draft,type]=useState(''),[page,turn]=useState(0),[tick,refresh]=useState(0)
 const [rows,load]=useState<Order[]>([]),[counts,tally]=useState<Record<string,number>>({}),[more,next]=useState(false)
 const [busy,wait]=useState(true),[error,err]=useState(''),[selected,open]=useState<Order|null>(null)
 const panel=useRef<HTMLDialogElement>(null)
 const call:RequestFn=async(path,body)=>{
   const response=await fetch('/api/orders'+path,{cache:'no-store',headers:{'Content-Type':'application/json','x-merchant-session':token},...(body?{method:'POST',body:JSON.stringify(body)}:{})})
   if([401,403].includes(response.status)){lock('请重新验证账号和密码。');throw Error('请重新验证')}
   const data=await response.json() as {error?:string}
   if(!response.ok)throw Error(data.error||'加载失败')
   return data
 }
 useEffect(()=>{
   let active=true;wait(true);err('');load([]);next(false)
   call('?all&'+new URLSearchParams({q:query,stage,page:String(page)})).then(d=>{
     if(active){load(d.rows);next(d.more);tally(d.counts);if(!d.rows.length&&page>0)turn(n=>n-1)}
   }).catch(e=>{if(active)err(e.message)}).finally(()=>{if(active)wait(false)})
   return ()=>{active=false}
 },[stage,query,page,tick])
 useEffect(()=>{if(selected)panel.current?.showModal();else panel.current?.close()},[selected])
 const reload=()=>refresh(n=>n+1)
 function choose(k:string){filter(k);turn(0);search('');type('');reload()}
 const total=Object.values(counts).reduce((n,v)=>n+v,0)
 return <div className="console">
 <aside><Brand/><span>商家工作台</span>
 <div className="queues">{['','quote','ready','check','paid','done','closed',...(counts.new?['new']:[])].map(k=><button key={k} onClick={()=>choose(k)} aria-pressed={stage===k}>{labels[k]}<small>{k?counts[k]||0:total}</small></button>)}</div>
 <a href="/" target="_blank" rel="noreferrer"><Store/>查看店铺<ArrowUpRight/></a></aside>
 <section className="workspace"><div className="deskhead"><h1><ClipboardList/>订单管理</h1><button onClick={()=>lock()}><LogOut/>锁定后台</button></div>
 <div className="metrics">{steps.map(([k,v,Icon])=><button key={k} data-key={k} aria-pressed={stage===k} onClick={()=>choose(k)}><Icon/><span>{v}</span><strong>{counts[k]||0}</strong></button>)}</div>
 <div className="ledger"><div className="toolbar"><h2>{labels[stage]}</h2>
 <form onSubmit={e=>{e.preventDefault();turn(0);search(draft.trim());reload()}}><input aria-label="搜索订单" placeholder="订单号、联系方式、地区或尾号" value={draft} maxLength={90} onChange={e=>type(e.target.value)}/><button title="搜索"><Search/></button></form>
 <button onClick={reload} disabled={busy} title="刷新订单"><RefreshCw/>刷新</button></div>
 {error?<div className="deskmsg" role="alert">{error}</div>:!rows.length?<div className="blank"><Inbox/>{busy?'正在加载订单…':query?'没有匹配的订单':'暂无订单'}</div>:
 <div className="gridbox"><table><thead><tr>{['订单号 / 时间','节点 / 运营商','联系方式','数量与租期','总价','状态','操作'].map(x=><th key={x}>{x}</th>)}</tr></thead>
 <tbody>{rows.map(o=><tr key={o.id} onClick={()=>open(o)}><td><b>{o.id}</b><small>{stamp(o.created)}</small></td><td>{o.location}<small>{o.carrier||'不限运营商'}</small></td><td>{o.contact}</td><td>{o.count} 个 × {o.months} 月</td><td>{price(o.total)}</td><td><span className="badge" data-key={o.status}>{labels[o.status]}</span></td><td><button>详情<ChevronRight/></button></td></tr>)}</tbody></table></div>}
 <div className="pager"><button disabled={!page||busy} onClick={()=>turn(page-1)}>上一页</button>第 {page+1} 页<button disabled={!more||busy} onClick={()=>turn(page+1)}>下一页</button></div></div>
 <a className="phone-store" href="/" target="_blank" rel="noreferrer">查看店铺<ArrowUpRight/></a>
 </section>
 <dialog ref={panel} aria-label="处理订单" onCancel={()=>open(null)}>{selected&&<Detail key={selected.id} order={selected} call={call} reload={reload} close={()=>open(null)}/>}</dialog>
 </div>
}


