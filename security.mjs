import {randomBytes,createHash,createHmac,createCipheriv,createDecipheriv,scrypt,timingSafeEqual} from 'node:crypto'
import {promisify} from 'node:util'
import {makeSeed} from './otp.mjs'
const derive=promisify(scrypt)
export const random=(n=32)=>randomBytes(n).toString('hex')
export const hash=value=>createHash('sha256').update(value).digest('hex')
export const matches=(a,b)=>timingSafeEqual(Buffer.from(hash(a),'hex'),Buffer.from(hash(b),'hex'))
export const passwordHash=async(password,salt)=>(await derive(password,salt,32,{N:131072,r:8,p:1,maxmem:192*1024*1024})).toString('hex')
export async function newSecrets(password){
 const salt=random(16)
 return {version:1,salt,password:await passwordHash(password,salt),seed:makeSeed(),key:random(),index:random()}
}
export function vault(secrets){
 const key=Buffer.from(secrets.key,'hex')
 function tag(x){return createHmac('sha256',Buffer.from(secrets.index,'hex')).update(x).digest('hex')}
 function seal(value,scope){
   const iv=randomBytes(12),box=createCipheriv('aes-256-gcm',key,iv)
   box.setAAD(Buffer.from(scope))
   return Buffer.concat([iv,box.update(value,'utf8'),box.final(),box.getAuthTag()]).toString('base64')
 }
 function open(value,scope){
   const bytes=Buffer.from(value,'base64'),box=createDecipheriv('aes-256-gcm',key,bytes.subarray(0,12))
   box.setAAD(Buffer.from(scope));box.setAuthTag(bytes.subarray(-16))
   return Buffer.concat([box.update(bytes.subarray(12,-16)),box.final()]).toString('utf8')
 }
 return {tag,seal,open,claim:id=>id+'-'+tag('claim:'+id).slice(0,32)}
}

