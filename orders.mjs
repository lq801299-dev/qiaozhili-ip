import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import {isIPv4} from 'node:net'
import {random,hash,vault,matches} from './security.mjs'
const places=new Set(JSON.parse(readFileSync(new URL('catalog.json',import.meta.url),'utf8')).map(x=>x[0]))
export function check(condition,message='请求无效',status=400){if(!condition)throw Object.assign(Error(message),{status})}
function clean(x,max,min=0){check(typeof x==='string'&&x.trim().length>=min&&x.length<=max);return x.trim()}
function endOfTerm(t,months){
 const d=new Date(t+28800000),day=d.getUTCDate()
 d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()+months)
 d.setUTCDate(Math.min(day,new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate()))
 return d.getTime()-28800000
}
export function store(file,secrets){
 const db=new DatabaseSync(file)
 db.exec(`PRAGMA journal_mode=WAL;PRAGMA foreign_keys=ON;PRAGMA busy_timeout=4000;
 CREATE TABLE IF NOT EXISTS orders(
 id TEXT PRIMARY KEY, created INTEGER NOT NULL, location TEXT NOT NULL, carrier TEXT NOT NULL,
 contact TEXT NOT NULL, count INTEGER NOT NULL, months INTEGER NOT NULL, total INTEGER, status TEXT NOT NULL,
 channel TEXT, tail TEXT, reference TEXT UNIQUE, sealed TEXT, expires INTEGER, received INTEGER
 );
 CREATE INDEX IF NOT EXISTS by_time ON orders(created DESC);
 CREATE TABLE IF NOT EXISTS devices(device TEXT, id TEXT REFERENCES orders(id), until INTEGER, PRIMARY KEY(device,id));
 CREATE TABLE IF NOT EXISTS assigned(ip TEXT PRIMARY KEY,expires INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS meta(name TEXT PRIMARY KEY,value TEXT NOT NULL);`)
 const run=(q,...p)=>db.prepare(q).run(...p),one=(q,...p)=>db.prepare(q).get(...p),all=(q,...p)=>db.prepare(q).all(...p)
 const {tag,claim,seal,open}=vault(secrets)
 const meta=name=>one('SELECT value FROM meta WHERE name=?',name)?.value
 const save=(name,value)=>run('INSERT OR REPLACE INTO meta VALUES(?,?)',name,String(value))
 const keycheck=tag('v1:'+secrets.key)
 if(meta('keycheck')!==undefined&&meta('keycheck')!==keycheck)throw Error('订单库与密钥不匹配，已停止启动')
 save('keycheck',keycheck)
 function transaction(fn){
   db.exec('BEGIN IMMEDIATE')
   try{const result=fn();db.exec('COMMIT');return result}
   catch(e){db.exec('ROLLBACK');throw e}
 }
 function view(row,admin){
   const {sealed,reference,contact,...data}=row
   return {...data,contact:open(contact,'contact:'+row.id),...(!admin?{key:claim(row.id)}:{})}
 }
 function list(q,device,admin){
   const page=Math.min(10000,Math.max(0,parseInt(q.get('page'))||0))
   const text=(q.get('q')||'').trim().slice(0,90).toLowerCase()
   const clauses=[],params=[]
   if(!admin){clauses.push('id IN (SELECT id FROM devices WHERE device=? AND until>?)');params.push(device,Date.now())}
   if(q.get('id')){clauses.push('id=?');params.push(q.get('id'))}
   if(admin&&q.get('stage')){clauses.push('status=?');params.push(q.get('stage'))}
   const query='SELECT * FROM orders'+(clauses.length?' WHERE '+clauses.join(' AND '):'')+' ORDER BY created DESC, rowid DESC'
   let rows=[]
   if(text){
     let skip=page*20
     for(const r of db.prepare(query).iterate(...params)){
       const v=view(r,admin)
       if(![v.id,v.location,v.tail,v.contact].some(k=>k?.toLowerCase().includes(text)))continue
       if(skip-->0)continue
       rows.push(v);if(rows.length===21)break
     }
   }else rows=all(query+' LIMIT 21 OFFSET ?',...params,page*20).map(r=>view(r,admin))
   const counts=admin?Object.fromEntries(all('SELECT status,count(*) n FROM orders GROUP BY status').map(r=>[r.status,r.n])):undefined
   return {rows:rows.slice(0,20),more:rows.length>20,counts}
 }
 function act(b,device,admin){
   const t=Date.now(),action=b.action
   const grant=id=>run('INSERT OR REPLACE INTO devices VALUES(?,?,?)',device,id,t+90*86400000)
   const get=id=>one('SELECT * FROM orders WHERE id=?',id)
   if(action==='forget'&&!admin){run('DELETE FROM devices WHERE device=?',device);return {ok:true}}
   if(action==='create'&&!admin){
     const id='Q'+random(8).toUpperCase()
     const location=clean(b.location,48,1),carrier=clean(b.carrier,60),contact=clean(b.contact,90,3)
     check(Number.isInteger(b.count)&&b.count>=1&&b.count<=100&&[1,3,6,12].includes(b.months),'请检查数量与租期')
     const quote=b.customRegion||!!carrier||!places.has(location)
     run('INSERT INTO orders(id,created,location,carrier,contact,count,months,total,status) VALUES(?,?,?,?,?,?,?,?,?)',
        id,t,location,carrier,seal(contact,'contact:'+id),b.count,b.months,quote?null:b.count*b.months*5000,quote?'quote':'ready')
     run('DELETE FROM devices WHERE until<=?',t);grant(id);return view(get(id),false)
   }
   if(action==='recover'&&!admin){
     const key=clean(b.key,100,1),id=key.split('-')[0]
     check(matches(key,claim(id))&&get(id),'取单码无效，请检查是否复制完整。',404)
     grant(id);return view(get(id),false)
   }
   const id=clean(b.id,32,1),r=get(id)
   check(r&&(admin||one('SELECT 1 FROM devices WHERE device=? AND id=? AND until>?',device,id,t)),'未找到订单，请使用取单码找回。',404)
   if(action==='read'&&r.status==='done'){
     check(r.expires>t,'租期已结束，请联系商家')
     if(!admin&&!r.received)run('UPDATE orders SET received=? WHERE id=?',t,id)
     return {delivery:open(r.sealed,'delivery:'+id)}
   }
   const allowed=admin?{quote:['ready','closed'],ready:['closed'],check:['paid','retry'],paid:['done']}:{quote:['closed'],ready:['check']}
   check(allowed[r.status]?.includes(action),'没有操作权限或状态已变更，请刷新。',409)
   switch(action){
     case 'closed':run("UPDATE orders SET status='closed' WHERE id=?",id);break
     case 'ready':
       check(Number.isInteger(b.total)&&b.total>0&&b.total<=99999999,'请检查整单总价')
       run("UPDATE orders SET total=?,status='ready' WHERE id=?",b.total,id);break
     case 'check':
       check(['wxpay','alipay'].includes(b.channel)&&typeof b.tail==='string'&&/^[a-z0-9]{6}$/i.test(b.tail),'请填写交易号末 6 位')
       run("UPDATE orders SET status='check',tail=?,channel=? WHERE id=?",b.tail.toUpperCase(),b.channel,id);break
     case 'retry':
       run("UPDATE orders SET status='ready',channel=NULL,tail=NULL WHERE id=?",id);break
     case 'paid':{
       const ref=clean(b.reference,80,10).toUpperCase()
       check(/^[A-Z0-9_-]+$/.test(ref)&&ref.endsWith(r.tail),'完整交易号与买家填写的尾号不匹配')
       const fingerprint=tag('ref:'+r.channel+':'+ref)
       check(!one('SELECT 1 FROM orders WHERE reference=?',fingerprint),'该笔收款已经核销',409)
       run("UPDATE orders SET status='paid',reference=? WHERE id=?",fingerprint,id);break
     }
     case 'done':{
       const ips=b.addresses,note=clean(b.note,12000,1),expires=endOfTerm(t,r.months)
       check(Array.isArray(ips)&&ips.length===r.count&&new Set(ips).size===r.count&&ips.every(ip=>typeof ip==='string'&&isIPv4(ip)),'请按订单数量填写不同的 IPv4 地址')
       run('DELETE FROM assigned WHERE expires<=?',t)
       for(const ip of ips) check(run('INSERT OR IGNORE INTO assigned VALUES(?,?)',tag('ip:'+ip),expires).changes,'IP 已在其他有效订单中使用，请核对。',409)
       run("UPDATE orders SET status='done',sealed=?,expires=? WHERE id=?",seal(ips.join('\n')+'\n\n'+note,'delivery:'+id),expires,id);break
     }
     default:check(false)
   }
   return view(get(id),admin)
 }
 return {list,act:(...args)=>transaction(()=>act(...args)),meta,save,close:()=>db.close()}
}

