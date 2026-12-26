import {test} from 'node:test'
import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {mkdirSync,writeFileSync,readFileSync,existsSync,mkdtempSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {newSecrets,random} from '../security.mjs'
import {code} from '../otp.mjs'
import {createServer} from 'node:net'
test('独立商城与两位买家、跨设备领取及商家核款交付',async t=>{
 const password=random(20),config=await newSecrets(password)
 mkdirSync('test-data',{recursive:true})
 const dir=mkdtempSync(resolve('test-data/fixture-'))
 writeFileSync(join(dir,'secrets.json'),JSON.stringify(config),{mode:0o600})
 const tmp=createServer();tmp.listen(0,'127.0.0.1');await once(tmp,'listening')
 const port=tmp.address().port;tmp.close();await once(tmp,'close')
 const origin='http://127.0.0.1:'+port
 const p=spawn(process.execPath,['server.mjs'],{env:{...process.env,STORE_DATA:dir,PORT:port,PUBLIC_ORIGIN:''},stdio:['ignore','pipe','inherit']})
 t.after(()=>p.kill())
 await Promise.race([once(p.stdout,'data'),once(p,'exit').then(()=>{throw Error('未启动')})])
 for(const url of ['/','/admin','/orbital.js','/buyer.js','/desk.js','/wechat.jpg','/wxpay.jpg','/alipay.jpg','/surface.webp']){
   const r=await fetch(origin+url);assert.equal(r.status,200,url)
   if(url.endsWith('js'))assert.doesNotMatch(await r.text(),/chatgpt|cloudflare:workers|openai\.com/i)
 }
 for(const path of ['/data/secrets.json','/server.mjs','/store.db'])assert.equal((await fetch(origin+path)).status,404)
 const places=JSON.parse(readFileSync('catalog.json','utf8'));assert.equal(places.length,200)
 for(const v of places)assert.ok(existsSync('public/flags/'+v[3]+'.svg'))
 const client=()=>{
   let cookie='',token=''
   return async(data=null,status=200,path='/api/orders')=>{
     const r=await fetch(origin+path,{headers:{cookie,origin,'content-type':'application/json',...(token?{'x-merchant-session':token}:{})},...(data?{method:'POST',body:JSON.stringify(data)}:{})})
     const j=await r.json()
     assert.equal(r.status,status,(data?.action||path)+' '+(j.error||''))
     if(r.headers.has('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0]
     if(j.token)token=j.token
     return j
   }
 }
 const a=client(),b=client(),desk=client(),second=client()
 const purchase={action:'create',count:2,months:3,location:'日本',contact:'fixture@example.invalid',carrier:'',total:1}
 const {id,key,total}=await a(purchase,201);assert.equal(total,30000);assert.ok(key)
 const other=await b({...purchase,carrier:'测试运营商'},201);assert.equal(other.total,null)
 assert.equal((await b()).rows.length,1)
 await b({id,action:'read'},404)
 await b({action:'recover',key:id},404)
 await b(null,403,'/api/orders?all')
 await a({action:'check',id,tail:'123456',channel:'alipay'})
 await a({action:'paid',id,reference:'TEST123456'},409)
 const auth={password,otp:code(config.seed)}
 await desk({...auth,password:'invalid'},403,'/api/merchant')
 await desk(auth,200,'/api/merchant')
 await second(auth,403,'/api/merchant')
 const list=await desk(null,200,'/api/orders?all')
 assert.equal(list.counts.check,1);assert.equal(list.rows.length,2);assert.ok(!list.rows[0].key)
 await desk({id:other.id,action:'ready',total:45600})
 await b({id:other.id,action:'check',tail:'123456',channel:'alipay'})
 await desk({id,action:'paid',reference:'TEST123456'})
 await desk({id:other.id,action:'paid',reference:'TEST123456'},409)
 await desk({id:other.id,action:'paid',reference:'TEST2123456'})
 const deliver={id,action:'done',addresses:['192.0.2.2','192.0.2.3'],note:'dummy-secret-123'}
 await desk(deliver)
 await desk({...deliver,id:other.id},409)
 await b({id,action:'read'},404)
 await second({action:'recover',key})
 assert.equal((await second()).rows.length,1)
 assert.ok((await second({id,action:'read'})).delivery.includes(deliver.note))
 await second({action:'forget'});await second({id,action:'read'},404)
 await desk({action:'lock'},200,'/api/merchant');await desk(null,403,'/api/orders?all')
 for(const file of ['store.db','store.db-wal'])if(existsSync(join(dir,file))){
   const data=readFileSync(join(dir,file))
   for(const v of [password,key,deliver.note,deliver.addresses[0],purchase.contact])assert.equal(data.includes(v),false)
 }
})
