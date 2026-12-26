import http from 'node:http'
import {readFileSync,statSync,createReadStream} from 'node:fs'
import {resolve,join,extname,dirname} from 'node:path'
import {fileURLToPath} from 'node:url'
import {random,hash,passwordHash,matches} from './security.mjs'
import {store,check} from './orders.mjs'
import {step} from './otp.mjs'
const root=dirname(fileURLToPath(import.meta.url))
const types={'.css':'text/css','.js':'text/javascript','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.txt':'text/plain'}
const live=!!process.env.PUBLIC_ORIGIN
const trial=!live&&process.env.LOCAL_TRIAL==='1'
const port=Number(process.env.PORT||8787)
const origin=process.env.PUBLIC_ORIGIN||'http://127.0.0.1:'+port
const host=new URL(origin).host
if(live&&(new URL(origin).origin!==origin||!origin.startsWith('https://')))throw Error('PUBLIC_ORIGIN 请填写 https://域名 且不带路径')
const cookieName=live?'__Host-shop':'shop_dev'
const icp=String(process.env.ICP_NUMBER||'').replace(/[^\u4e00-\u9fa5a-zA-Z0-9 -]/g,'')
process.umask(0o077)
const dir=resolve(process.env.STORE_DATA||'data')
const settings=JSON.parse(readFileSync(join(dir,'secrets.json'),'utf8'))
if(!settings.seed||!settings.password||![settings.index,settings.key].every(v=>/^[a-f0-9]{64}$/.test(v)))throw Error('配置无效')
const db=store(join(dir,'store.db'),settings)
let current=null,inProgress=false
const bucket=new Map()
function limit(k,n,ttl=60000){
 const t=Date.now()
 let v=bucket.get(k)
 if(!v||v.until<t){
   if(bucket.size>30000)check(false,'请求过多，请稍后重试',429)
   v={n:0,until:t+ttl};bucket.set(k,v)
 }
 check(++v.n<=n,'操作频繁，请稍后重试。',429)
}
setInterval(()=>{for(const [k,v] of bucket)if(v.until<Date.now())bucket.delete(k)},60000).unref()
async function body(req){
 check(req.method==='POST'&&req.headers.origin===origin&&req.headers['content-type']?.split(';')[0]==='application/json','请从本站页面提交',403)
 const chunks=[];let len=0
 for await(const b of req){len+=b.length;check(len<=65536,'提交内容过长',413);chunks.push(b)}
 let value
 try{value=JSON.parse(Buffer.concat(chunks).toString('utf8'))}catch{}
 check(value&&typeof value==='object'&&!Array.isArray(value))
 return value
}
const validAdmin=token=>!!current&&Date.now()<current.until&&typeof token==='string'&&matches(current.digest,hash(token))
async function merchant(data,token,ip){
 if(data.action==='lock'){if(validAdmin(token))current=null;return {ok:true}}
 limit('auth:'+ip,5,600000)
 check(!inProgress,'后台正在验证，请稍后重试',429)
 check(typeof data.password==='string'&&data.password.length<=128&&typeof data.otp==='string'&&/^\d{6}$/.test(data.otp),'请填写密码和动态口令')
 inProgress=true
 try{
   const verified=matches(await passwordHash(data.password,settings.salt),settings.password)
   const tick=step(settings.seed,data.otp)
   check(verified&&tick>Number(db.meta('last-step')||0),'密码或动态口令无效，请使用新的口令。',403)
   db.save('last-step',tick);bucket.delete('auth:'+ip)
   const token=random(),duration=1800000
   current={digest:hash(token),until:Date.now()+duration}
   return {token,duration}
 }finally{inProgress=false}
}
function shell(admin){
 const app=admin?'desk':'buyer'
 return '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>巧智利 IP · '+(admin?'商家管理后台':'全球静态独立 IP')+'</title><link rel="icon" href="/favicon.svg"><link rel="stylesheet" href="/'+app+'.css"></head><body>'+(trial?'<div style="display:block;text-align:center;background:#ffdd80;color:#251700;padding:7px;font-size:14px">本机演示 · 不会提交到正式店铺 · 请勿付款</div>':'')+'<div id="app" data-icp="'+icp+'"></div><noscript>请开启 JavaScript 后访问。</noscript><script defer src="/'+app+'.js"></script></body></html>'
}
const server=http.createServer(async(req,res)=>{
 const json=(obj,status=200)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(obj))}
 res.setHeader('Cache-Control','private, no-store')
 res.setHeader('Content-Security-Policy',"default-src 'self'; base-uri 'none'; form-action 'self'; object-src 'none'; frame-ancestors 'none'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; worker-src 'self'")
 res.setHeader('X-Content-Type-Options','nosniff')
 res.setHeader('Referrer-Policy','no-referrer')
 res.setHeader('X-Frame-Options','DENY')
 try{
   check(req.headers.host===host,'访问域名不匹配',403)
   const {pathname:p,searchParams:q}=new URL(req.url,origin)
   const ip=live?req.headers['x-real-ip']:req.socket.remoteAddress
   if(live)check(ip&&req.headers['x-forwarded-proto']==='https','需要 HTTPS 入口',403)
   const token=req.headers['x-merchant-session']
   if(p==='/api/merchant')return json(await merchant(await body(req),token,ip))
   if(p==='/api/orders'){
     limit('api:'+ip,240)
     const admin=token!==undefined
     if(q.has('all')||admin)check(validAdmin(token),'请重新验证后台',403)
     const cookie=req.headers.cookie?.split(/; */).find(x=>x.startsWith(cookieName+'='))?.slice(cookieName.length+1)
     const device=/^[a-f0-9]{64}$/.test(cookie||'')?cookie:random()
     const grant=(value,age)=>res.setHeader('Set-Cookie',cookieName+'='+value+'; Path=/; HttpOnly; SameSite=Lax; Max-Age='+age+(live?'; Secure':''))
     if(req.method==='GET')return json(db.list(q,hash(device),admin))
     const data=await body(req)
     if(admin)check(validAdmin(token),'本次后台验证已过期',403)
     if(data.action==='create')limit('new:'+ip,12)
     if(data.action==='recover')limit('recover:'+ip,12)
     const result=db.act(data,hash(device),admin)
     if(['create','recover'].includes(data.action))grant(device,90*86400)
     if(data.action==='forget')grant('',0)
     return json(result,data.action==='create'?201:200)
   }
   check(['GET','HEAD'].includes(req.method),'请求方式不符',405)
   if(p==='/'||p==='/admin'||p==='/admin/'){
     if(p!=='/')res.setHeader('X-Robots-Tag','noindex, nofollow')
     res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});return res.end(shell(p!=='/'))
   }
   if(p==='/healthz')return json({ok:true})
   if(trial&&['/alipay.jpg','/wxpay.jpg'].includes(p)){
     res.writeHead(200,{'Content-Type':'image/svg+xml'})
     return res.end('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 840"><rect width="600" height="840" fill="white"/><text x="300" y="360" font-size="36" text-anchor="middle" fill="#174579">演示模式</text><text x="300" y="420" font-size="26" text-anchor="middle" fill="#174579">不收款</text></svg>')
   }
   const ext=extname(p)
   check(/^\/(?:flags\/)?[a-z0-9_-]+\.[a-z]+$/i.test(p)&&Object.hasOwn(types,ext),'未找到资源',404)
   const path=join(root,'public',p)
   const info=statSync(path,{throwIfNoEntry:false})
   check(info?.isFile(),'未找到资源',404)
   res.writeHead(200,{'Content-Type':types[ext]+(ext==='.txt'?'; charset=utf-8':''),'Content-Length':info.size,'Cache-Control':['.js','.css'].includes(ext)?'no-cache':'public, max-age=86400'})
   if(req.method==='HEAD')return res.end()
   createReadStream(path).on('error',()=>res.destroy()).pipe(res)
 }catch(e){
   if(!res.headersSent)json({error:e.status?e.message:'服务暂时不可用，请稍后再试。'},e.status||500)
 }
})
server.requestTimeout=20000
server.listen(port,live&&process.env.CONTAINER==='1'?'0.0.0.0':'127.0.0.1',()=>console.log('Ready '+origin))
for(const signal of ['SIGTERM','SIGINT'])process.on(signal,()=>server.close(()=>{db.close();process.exit(0)}))
