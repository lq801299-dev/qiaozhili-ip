'use client'
import {useState,useEffect,useRef} from 'react'
import {Globe2,Gauge,ShieldCheck,ArrowDownUp,MessagesSquare,ClipboardList,Search,Menu,X,MessageCircleMore,MapPin,ScanLine,PlugZap,ChevronDown,Headset,SlidersHorizontal,ShoppingBag} from 'lucide-react'
import {countries,monthly,art,zones,findCountries} from './catalog'
import Checkout from './checkout'
import Globe from './globe'

const topics=['首页','节点选购','开通流程','常见问题']
const ids=['home','shop','guide','faq']
const faq=[
 ['静态独立 IP 和共享 IP 有什么区别？','在服务期内，你独享所分配的固定 IP，其他买家不会同时使用这个地址。共享 IP 则可能由多个用户同时使用。'],
 ['需要自己搭建链式代理吗？','不需要。开通后，按客服提供的接入信息在支持的客户端中完成配置，即可直连。购买前可先通过微信确认设备和软件是否适配。'],
 ['每个月 50 元包含哪些服务？','大部分国家每个 IP 每月 50 元，包含 100 Mbps 带宽和每月 150 GB 流量。特殊地区和指定运营商单独报价。实际连接速度受本地网络和线路影响。'],
 ['可以指定运营商或其他国家吗？','可以。选择「指定运营商询价」，填写国家或地区及运营商名称。列表外的地区也可手动填写，客服确认资源后会给出总价。'],
 ['付款后如何获取 IP？','在「我的订单」中核对金额，使用微信或支付宝扫码付款。付款后填写交易单号后 6 位，点击「我已付款」。客服核实到账、生成 IP 并交付后，在下单设备或凭取单码进入「我的订单」，打开对应订单，点击「领取 IP 和接入信息」。'],
 ['如何续费或增加流量？','请在到期或流量用尽前，带上订单号联系微信客服，确认原 IP 能否保留以及续费或额外流量的价格。']
]
function Logo(){return <a href="#home" className="logo"><img src="/favicon.svg" alt=""/>巧智利<span>IP</span></a>}
export default function Shop(){
 const [active,setActive]=useState(0),[menu,toggle]=useState(false),[filter,setFilter]=useState('全部'),[term,search]=useState('')
 const [panel,open]=useState(''),[loc,select]=useState('美国')
 const dialog=useRef<HTMLDialogElement>(null)
 useEffect(()=>{
  function scroll(){
   const top=window.scrollY
   const h=document.querySelector<HTMLElement>('.hero')
   if(h)h.style.setProperty('--shift',String(Math.min(top/h.offsetHeight,1)))
   document.querySelector('header')?.classList.toggle('lift',top>24)
   setActive(window.scrollY+window.innerHeight>=document.documentElement.scrollHeight-8?3:ids.reduce((a,k,i)=>(document.getElementById(k)?.getBoundingClientRect().top??999)<=130?i:a,0))}
  const observer=new IntersectionObserver(entries=>entries.forEach(item=>{
    if(item.isIntersecting){item.target.classList.add('in');observer.unobserve(item.target)}
   }),{threshold:.06})
  document.querySelectorAll('.catalog,.guide,.faq').forEach(node=>{node.classList.add('animate');observer.observe(node)})
  scroll(); window.addEventListener('scroll',scroll,{passive:true})
  if(location.hash==='#admin')location.replace('/admin')
  return ()=>{observer.disconnect();window.removeEventListener('scroll',scroll)}
 },[])
 useEffect(()=>{
  if(panel){dialog.current?.showModal();toggle(false)}else dialog.current?.close()
 },[panel])
 const [page,go]=useState(1)
 const pageSize=12
 const results=findCountries(filter,term)
 const pages=Math.ceil(results.length/pageSize)
 const visible=results.slice((page-1)*pageSize,page*pageSize)
 function chooseZone(zone:string){setFilter(zone);search('');go(1)}
 function turn(n:number){go(n);document.getElementById('shop')?.scrollIntoView({block:'start'})}
 const start=Math.max(1,Math.min(page-2,pages-4))
 const numbers=Array.from({length:Math.min(5,pages)},(_,n)=>start+n)
 function buy(name:string,quote=false){select(name);open(quote?'quote':'buy')}
 return <>
 <header><div className="wrap bar"><Logo/>
 <nav className={menu?'expanded':''}>{topics.map((t,i)=><a key={i} className={active===i?'current':''} href={'#'+ids[i]} onClick={()=>toggle(false)}>{t}</a>)}</nav>
 <div className="tools"><button className="plain" onClick={()=>open('list')}><ClipboardList/>我的订单</button>
 <button className="primary" onClick={()=>open('contact')}><MessagesSquare/>微信咨询</button>
 <button className="hamb" aria-expanded={menu} aria-label="导航菜单" onClick={()=>toggle(!menu)}>{menu?<X/>:<Menu/>}</button></div></div></header>
 <main onClick={()=>toggle(false)}>
 <section id="home" className="hero">
 <div className="starscape" aria-hidden="true"/><div className="stardust" aria-hidden="true"/>
 <Globe/>
 <div className="wrap intro">
 <div className="tag"><Globe2/>全球直连网络<span className="dash"/>{countries.length} 个国家和地区</div>
 <h1>静态独立 <span>IP</span></h1>
 <p>开通即直连，无需自行搭建链式代理</p>
 <div className="features">
 <span><Gauge/>100 Mbps 带宽</span><span><ArrowDownUp/>150 GB 月流量</span><span><ShieldCheck/>一人独享</span>
 </div>
 <div className="heroPrice"><b>¥<strong>50</strong></b><span>/ 月 / IP</span><small>指定运营商单独报价</small></div>
 <div className="actions"><a className="primary" href="#shop"><ShoppingBag/>立即选购</a><button className="outline" onClick={()=>buy('美国',true)}><MessageCircleMore/>指定运营商询价</button></div>
 </div>
 <a className="slideCue" href="#shop" aria-label="向下查看节点"><span/></a>
 </section>
 <aside aria-label="页面位置" className="rail">{topics.map((t,i)=><a key={i} href={'#'+ids[i]} aria-label={t} aria-current={active===i?'location':undefined}><span>{t}</span></a>)}</aside>
 <section className="wrap catalog" id="shop">
 <div className="titlebar"><h2>节点选购</h2><span className="catalog-count" aria-live="polite">{term?'找到 ':''}{results.length} 个国家和地区</span>
 <label className="search"><Search/><input type="search" aria-label="搜索国家或地区" placeholder="输入国家、拼音或地区代码" value={term} onChange={e=>{search(e.target.value);setFilter('全部');go(1)}}/></label></div>
 <div className="filters" role="group" aria-label="按洲选择">{['全部',...zones].map(x=><button key={x} aria-pressed={filter===x} onClick={()=>chooseZone(x)}>{x}<small>{x==='全部'?countries.length:countries.filter(c=>c[2]===x).length}</small></button>)}</div>
 <div className="tiles">{visible.map(c=>{
  const i=art.indexOf(c[3])
  return <button className="tile" onPointerMove={e=>{
    const b=e.currentTarget,box=b.getBoundingClientRect()
    b.style.setProperty('--x',e.clientX-box.left+'px')
    b.style.setProperty('--y',e.clientY-box.top+'px')
   }} key={c[0]} onClick={()=>buy(c[0])}>
   {i>=0?<span aria-hidden className="city" style={{backgroundPosition:(i%4*100/3)+'% '+Math.floor(i/4)*50+'%'}}/>:<span aria-hidden className="city world" style={{backgroundImage:'url(/view-'+zones.indexOf(c[2])+'.webp)'}}/>}
   <span className={c[0].length>6?'place long':'place'}><img src={'/flags/'+c[3]+'.svg'} alt=""/><b>{c[0]}</b></span>
   <span className="en">{c[1]}</span>
   <span className="fee"><strong><i>¥</i>{monthly}</strong> / 月</span>
   <span className="choose">{c[3].toUpperCase()}</span>
  </button>})}</div>
 {pages>1&&<div className="paging" role="group" aria-label="节点分页">
   <button disabled={page===1} onClick={()=>turn(page-1)}>上一页</button>
   {numbers.map(n=><button key={n} aria-label={'第 '+n+' 页'} aria-current={n===page?'page':undefined} onClick={()=>turn(n)}>{n}</button>)}
   <button disabled={page===pages} onClick={()=>turn(page+1)}>下一页</button>
   <span>共 {pages} 页</span>
 </div>}
 {!visible.length&&<div className="empty">没有找到匹配的节点。<button className="link" onClick={()=>chooseZone('全部')}>查看全部</button></div>}
 <div className="note"><span><SlidersHorizontal/>普通节点 ¥50 / 月，指定运营商及列表外地区单独报价。</span><button onClick={()=>buy('其他地区')} className="link">其他地区询价</button></div>
 </section>
 <section className="guide" id="guide"><div className="wrap"><h2>开通流程</h2>
 <div className="steps"><div><span className="step-icon"><MapPin/></span><h3>选择地区</h3><p>选择节点、数量和租期，填写联系方式。指定运营商可单独询价。</p></div>
 <div><span className="step-icon"><ScanLine/></span><h3>扫码付款</h3><p>普通订单可直接扫码付款。指定运营商或列表外地区，请等待客服报价。</p></div>
 <div><span className="step-icon"><PlugZap/></span><h3>配置直连</h3><p>提交交易单号后 6 位。核款交付后，在原订单领取 IP，配置客户端即可直连。</p></div></div>
 </div></section>
 <section className="wrap faq" id="faq"><div><h2>常见问题</h2><button className="link" onClick={()=>open('contact')}><Headset/>联系微信客服</button></div>
 <div>{faq.map(([q,a])=><details key={q}><summary>{q}<ChevronDown/></summary><p>{a}</p></details>)}</div></section>
 </main>
 <footer><div className="wrap"><Logo/><span>© 巧智利 IP</span><a className="sources" href="/credits.txt" target="_blank" rel="noreferrer">图像来源</a><button onClick={()=>open('list')}>我的订单</button><button onClick={()=>open('contact')}>微信咨询</button></div>{document.getElementById('app')?.dataset.icp&&<div className="footlegal"><a href="https://beian.miit.gov.cn/" target="_blank" rel="noreferrer">{document.getElementById('app')?.dataset.icp}</a></div>}</footer>
 <dialog ref={dialog} onCancel={()=>open('')} onClick={e=>{if(e.target===dialog.current)open('')}} aria-label="订单与咨询">
 {panel&&<Checkout initial={panel} location={loc} close={()=>open('')}/>}</dialog>
 </>
}


