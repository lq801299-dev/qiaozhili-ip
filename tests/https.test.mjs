import {test} from 'node:test'
import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {request} from 'node:http'
import {mkdirSync,writeFileSync,mkdtempSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {newSecrets,random} from '../security.mjs'
import {createServer} from 'node:net'
test('反向代理入口与 HTTPS 生产配置',async t=>{
 mkdirSync('test-data',{recursive:true})
 const dir=mkdtempSync(resolve('test-data/https-'))
 writeFileSync(join(dir,'secrets.json'),JSON.stringify(await newSecrets(random())),{mode:0o600})
 const tmp=createServer();tmp.listen(0,'127.0.0.1');await once(tmp,'listening')
 const port=tmp.address().port;tmp.close();await once(tmp,'close')
 const host='shop.example.com',origin='https://'+host
 const p=spawn(process.execPath,['server.mjs'],{env:{...process.env,STORE_DATA:dir,PORT:port,CONTAINER:'0',PUBLIC_ORIGIN:origin,ICP_NUMBER:'测试备案标记'},stdio:['ignore','pipe','inherit']})
 t.after(()=>p.kill())
 await Promise.race([once(p.stdout,'data'),once(p,'exit').then(()=>{throw Error('未启动')})])
 const send=(path='/',headers={},post=false)=>new Promise((resolve,reject)=>{
  const req=request({host:'127.0.0.1',port,path,method:post?'POST':'GET',headers:{host,origin,'content-type':'application/json','x-real-ip':'192.0.2.10','x-forwarded-proto':'https',...headers}},r=>{
    let text='';r.setEncoding('utf8');r.on('data',c=>text+=c);r.on('end',()=>resolve({text,headers:r.headers,status:r.statusCode}))
  })
  req.on('error',reject)
  req.end(post?JSON.stringify({action:'create',count:1,months:1,location:'日本',contact:'test@example.invalid',carrier:''}):'')
 })
 assert.ok((await send()).text.includes('测试备案标记'))
 assert.equal((await send('/',{'x-forwarded-proto':'http'})).status,403)
 assert.equal((await send('/api/orders',{origin:'https://other.invalid'},true)).status,403)
 const order=await send('/api/orders',{},true)
 assert.equal(order.status,201)
 const c=order.headers['set-cookie'][0]
 for(const field of ['__Host-shop=','HttpOnly','Secure','SameSite=Lax'])assert.ok(c.includes(field))
 assert.ok((await send('/api/orders',{cookie:c.split(';')[0]})).text.includes(JSON.parse(order.text).id))
})
