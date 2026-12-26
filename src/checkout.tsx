'use client'
import {useEffect,useRef,useState} from 'react'
import {ChevronDown,ClipboardCheck,Copy,Minus,Plus,RefreshCw,X,MessagesSquare,Download,CheckCircle2} from 'lucide-react'
import {countries,zones,zoneFor,monthly,terms,statuses,price,type Order} from './catalog'

function Code({type}:{type:string}){
 const name=type==='wechat'?'微信好友':type==='wxpay'?'微信收款':'支付宝收款'
 return <div className="code">
 <div className={'crop '+type}><img alt={name+'二维码'} src={'/'+type+'.jpg'}/></div>
 <a download={name+'码.jpg'} href={'/'+type+'.jpg'} className="link"><Download/>保存{name}码</a>
 </div>
}
const prompts:Record<string,string>={
 new:'订单等待确认。',
 quote:'客服确认可用资源后会在此报价。可复制订单号，通过微信跟进。',
 ready:'如已付款请勿重复支付。请核对金额和收款人，付款时备注订单号。若无法备注，请把订单号和付款凭证发给微信客服。',
 check:'已提交付款通知，请勿重复支付。客服将人工核对到账情况。',
 paid:'已确认到账。交付后，请在本订单内查看接入信息。',
 done:'点击下方按钮领取 IP 和接入信息。请妥善保管，请勿转发。',
 closed:'本单已关闭，请勿付款。如已支付，请联系微信客服核查。'
}
const other='其他地区'
const labels:Record<string,string>={buy:'选购静态独立 IP',quote:'指定运营商询价',list:'我的订单',detail:'订单详情',contact:'微信咨询'}
const empty={region:'美国',custom:'',carrier:'',contact:'',count:1,months:1,customISP:false}
export default function Checkout({initial,location,close}:{initial:string,location:string,close:()=>void}){
 const [page,to]=useState(initial),[form,set]=useState({...empty,region:location,customISP:initial==='quote'})
 const [from,back]=useState(''),[rows,load]=useState<Order[]>([]),[order,pick]=useState<Order|null>(null)
 const [busy,wait]=useState(false),[error,err]=useState(''),[copied,copy]=useState(false),[success,ok]=useState(false)
 const [pay,method]=useState('wxpay'),[confirm,ask]=useState(''),[index,num]=useState(0),[more,hasMore]=useState(false)
 const [tail,suffix]=useState(''),[delivery,reveal]=useState(''),[query,find]=useState('')
 const top=useRef<HTMLDivElement>(null)
 const patch=(v:Partial<typeof empty>)=>set(f=>({...f,...v}))
 const edit=page==='buy'||page==='quote'
 const quote=form.customISP||form.region===other
 function change(p:string){err('');copy(false);ask('');to(p);top.current?.scrollTo(0,0)}
 function contact(){back(page);change('contact')}
 async function api<T=Order>(path:string,data?:object){
   wait(true);err('')
   try{
     const r=await fetch('/api/orders'+path,data?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}:{cache:'no-store'})
     const json=await r.json() as T & {error?:string}
     if(!r.ok)throw new Error(json.error)
     return json
   }catch(e){err(e instanceof Error&&e.message.match(/[\u4e00-\u9fff]/)?e.message:'网络异常，请稍后刷新订单确认状态。');return null}
   finally{wait(false)}
 }
 function detail(r:Order,created=false){
   suffix('');reveal('');pick(r);ok(created);change('detail')
 }
 async function list(n=0){
   change('list');num(n);load([])

   const data=await api<{rows:Order[],more:boolean}>('?q='+encodeURIComponent(query)+'&page='+n)
   if(data){load(data.rows);hasMore(data.more)}
 }
 useEffect(()=>{
   if(initial==='list')void list()
 },[])
 async function submit(){
   if(form.region===other&&!form.custom.trim())return err('请填写国家或地区')
   if(form.customISP&&!form.carrier.trim())return err('请填写指定运营商')
   const r=await api('',{action:'create',customRegion:form.region===other,location:form.region===other?form.custom:form.region,carrier:form.customISP?form.carrier:'',count:form.count,months:form.months,contact:form.contact})
   if(r){detail(r,true)}
 }
 async function update(action:string){
   if(!order)return
   let r
   if(action==='refresh'){
     const res=await api<{rows:Order[]}>('?id='+order.id)
     r=res?.rows[0]
   }else{
     if(action==='read'){
       const res=await api<{delivery:string}>('',{id:order.id,action})
       if(res)reveal(res.delivery)
       return
     }
     r=await api('',{id:order.id,action,...(action==='check'?{tail,channel:pay}:{})})
   }
   if(r)detail(r)
 }
 async function recover(e:React.FormEvent<HTMLFormElement>){
   e.preventDefault()
   const key=String(new FormData(e.currentTarget).get('key')||'').trim()
   const row=await api('',{action:'recover',key})
   if(row)detail(row)
 }
 const s=order?.status||''
 return <div className="modal" ref={top}>
 <div className="modHead"><h2>{labels[page]}</h2><button onClick={close} aria-label="关闭"><X/></button></div>
 {page==='contact'?<div className="center">
 <h3>A-静态独享IP供应商</h3><p>微信扫一扫添加好友，咨询地区、报价或开通进度。</p>
 <Code type="wechat"/><p>手机可保存图片，在微信扫一扫中从相册选择。</p>
 {from&&<button className="outline full" onClick={()=>change(from)}>返回{labels[from]}</button>}
 </div>:edit?
 <form onSubmit={e=>{e.preventDefault();if(!busy)void submit()}}>
 <div className="plan">静态独享 · 100 Mbps · 150 GB / 月 · 直连</div>
 <div className="region-pair">
 <label>所在洲<div className="select"><select value={zoneFor(form.region)} onChange={e=>patch({region:countries.find(c=>c[2]===e.target.value)?.[0]||other})}>{[...zones,other].map(z=><option key={z}>{z}</option>)}</select><ChevronDown/></div></label>
 <label>国家 / 地区<div className="select"><select value={form.region} onChange={e=>patch({region:e.target.value})}>{countries.filter(c=>c[2]===zoneFor(form.region)).map(c=><option key={c[3]} value={c[0]}>{c[0]} · {c[3].toUpperCase()}</option>)}<option>{other}</option></select><ChevronDown/></div></label></div>
 {form.region===other&&<input required aria-label="其他国家或地区" maxLength={48} placeholder="请输入国家或地区" value={form.custom} onChange={e=>patch({custom:e.target.value})}/>}
 <label>运营商</label>
 <div className="options">{['不限运营商','指定运营商 · 单独询价'].map((v,i)=><button key={v} type="button" aria-pressed={form.customISP===!!i} onClick={()=>{patch({customISP:!!i});to(i?'quote':'buy')}}>{v}</button>)}</div>
 {form.customISP&&<input required aria-label="运营商名称" placeholder="请输入指定的运营商名称" maxLength={60} value={form.carrier} onChange={e=>patch({carrier:e.target.value})}/>}
 <label>租用时长</label><div className="options">{terms.map(t=><button type="button" key={t} aria-pressed={form.months===t} onClick={()=>patch({months:t})}>{t} 个月</button>)}</div>
 <div className="between quantity"><b>IP 数量</b><div className="counter"><button type="button" aria-label="减少" disabled={form.count<=1} onClick={()=>patch({count:form.count-1})}><Minus/></button>
 <input type="number" min="1" max="100" required aria-label="IP 数量" value={form.count||''} onChange={e=>patch({count:Number(e.target.value)})}/>
 <button type="button" aria-label="增加" disabled={form.count>=100} onClick={()=>patch({count:form.count+1})}><Plus/></button></div></div>
 <label>联系方式<input placeholder="微信号或邮箱，用于核单和开通" autoComplete="off" value={form.contact} minLength={3} maxLength={90} required onChange={e=>patch({contact:e.target.value})}/></label>
 <div className="between cost"><span>{quote?'订单金额':'合计'}</span><strong>{quote?'单独询价':price(form.count*form.months*monthly*100)}</strong></div>
 <p>{quote?'客服报价后再付款。':'提交订单后可扫码付款，核款后按单生成 IP。'}无需注册，下单后请保存专属取单码。联系方式仅用于核单和交付。</p>
 <button className="primary full" disabled={busy||form.count<1}>{busy?'提交中…':quote?'提交询价':'提交订单并付款'}</button>
 <button type="button" className="link full" onClick={contact}><MessagesSquare/>微信直接咨询</button>
 </form>:page==='list'?<>
 <details className="retrieve" open={!rows.length&&!busy}><summary>换设备？使用取单码找回订单</summary>
 <form onSubmit={recover}><input name="key" aria-label="取单码" placeholder="粘贴下单时保存的完整取单码" maxLength={100} required autoComplete="off"/><button className="primary full" disabled={busy}>找回订单</button></form></details>
 <div className="between"><span>选购与询价记录</span><button disabled={busy} className="link" onClick={()=>list(index)}><RefreshCw/>刷新</button></div>
 <form className="between lookup" onSubmit={e=>{e.preventDefault();void list()}}><input placeholder="输入订单号搜索" aria-label="订单号" value={query} onChange={e=>find(e.target.value)}/><button className="link">搜索</button></form>
 {!rows.length&&!error&&<div className="empty">{busy?'加载中…':'暂无订单'}</div>}
 {rows.map(o=><button className="record" key={o.id} onClick={()=>detail(o)}><span className="between"><b>{o.location} · {o.count} 个 IP × {o.months} 个月</b><em>{statuses[o.status]}</em></span><span className="between"><small>{o.id}</small><strong>{price(o.total)}</strong></span></button>)}
 <div className="between">{index>0&&<button className="link" disabled={busy} onClick={()=>list(index-1)}>上一页</button>}{more&&<button className="link" disabled={busy} onClick={()=>list(index+1)}>下一页</button>}</div>
 <button className="link full" onClick={async()=>{if(window.confirm('请先保存取单码。清除后，此设备需凭取单码重新领取。')&&await api('',{action:'forget'}))void list(0)}}>清除此设备的订单访问权限</button>
 {page==='list'&&<a href="#shop" className="outline full" onClick={close}>继续选购</a>}
 </>:order&&<>
 <div className="between status"><strong>{success?<><CheckCircle2/>提交成功</>:order.location+' · 静态独立 IP'}</strong><em>{statuses[s]}</em></div>
 {order.key&&<details className="retrieve" open={success}><summary>专属取单码 · 请妥善保存</summary><p>换设备时可凭此码找回本单及接入信息。请勿公开或发给客服。</p><code>{order.key}</code><button className="link" onClick={async e=>{const el=e.currentTarget;try{await navigator.clipboard.writeText(order.key!);el.textContent='已复制取单码'}catch{err('请长按取单码手动复制')}}}><Copy/>复制取单码</button></details>}
 <div className="summary">
 <div className="between">订单号 <button className="link" onClick={async()=>{try{await navigator.clipboard.writeText(order.id);copy(true)}catch{err('请手动复制订单号')}}}>{order.id}{copied?<ClipboardCheck/>:<Copy/>}{copied&&'已复制'}</button></div>
 <div className="between">节点<b>{order.location} · {order.carrier||'不限运营商'}</b></div>
 <div className="between">数量与时长<b>{order.count} 个 IP × {order.months} 个月</b></div>
 <div className="between">联系方式<b>{order.contact}</b></div>
 {order.tail&&<div className="between">支付凭据<b>{order.channel==='wxpay'?'微信':'支付宝'} · 尾号 {order.tail}</b></div>}
 {order.expires&&<div className="between">到期时间<b>{new Date(order.expires).toLocaleString('zh-CN',{hour12:false})}</b></div>}
 <div className="between">提交时间<b>{new Date(order.created).toLocaleString('zh-CN',{hour12:false})}</b></div>
 <div className="between">{s==='new'?'预估总价':'订单总价'}<strong>{price(order.total)}</strong></div>
 </div>
 
 {s==='done'&&<>{delivery?<div className="private"><pre>{delivery}</pre><button className="link" onClick={()=>reveal('')}>隐藏接入信息</button></div>:<button disabled={busy} className="primary full" onClick={()=>update('read')}>领取 IP 和接入信息</button>}</>}
 <p>{prompts[s]}</p>
 {s==='ready'&&<>
 <div className="options methods"><button aria-pressed={pay==='wxpay'} onClick={()=>method('wxpay')}>微信支付</button><button aria-pressed={pay==='alipay'} onClick={()=>method('alipay')}>支付宝</button></div>
 <div className="center"><p>收款方 · {pay==='wxpay'?'RUIJING(**龙)':'璃梦工作室'}　<strong>{price(order.total)}</strong></p><Code type={pay}/></div>
 <label>支付交易单号后 6 位<input autoComplete="off" placeholder="在支付账单详情查看" maxLength={6} value={tail} onChange={e=>suffix(e.target.value.trim())}/></label>
 <button className="primary full" disabled={busy||!/^[a-zA-Z0-9]{6}$/.test(tail)} onClick={()=>ask('check')}>我已付款</button></>}
 {!confirm&&<button className="outline full" onClick={contact}><MessagesSquare/>联系微信客服</button>}
 {confirm?<div className="verify"><p>{({closed:'确定关闭这笔订单？请先确认没有付款。',check:'确认已完成扫码付款并核对支付渠道及交易单号？客服将人工核款。'} as Record<string,string>)[confirm]}</p><div className="options"><button onClick={()=>ask('')}>返回</button><button className="primary" disabled={busy} onClick={()=>update(confirm)}>确定</button></div></div>:
 <div className="between bottom"><button onClick={()=>list(index)} className="link">返回订单列表</button>
 {(['new','quote'].includes(s))&&<button onClick={()=>ask('closed')}>关闭订单</button>}
 <button className="link" disabled={busy} onClick={()=>update('refresh')}><RefreshCw/>刷新</button></div>}
 </>}
 {error&&<div className="error" role="alert">{error}</div>}
 </div>
}


