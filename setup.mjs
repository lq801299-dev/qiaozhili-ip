import {existsSync,writeFileSync,readFileSync,mkdirSync,renameSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {createInterface} from 'node:readline/promises'
import {Writable} from 'node:stream'
import {newSecrets} from './security.mjs'
import {step} from './otp.mjs'
process.umask(0o077)
const dir=resolve(process.env.STORE_DATA||'data'),file=join(dir,'secrets.json')
mkdirSync(dir,{recursive:true,mode:0o700})
const reset=process.argv.includes('--reset-admin')
if(existsSync(file)!==reset)throw Error(reset?'没有可重置的配置':'配置已存在，禁止覆盖。如需重设商家验证，请先备份并按说明操作。')
if(!reset&&existsSync(join(dir,'store.db')))throw Error('检测到已有订单库，请先恢复配套的密钥文件。')
if(!process.stdin.isTTY)throw Error('请使用交互式终端初始化。')
const terminal=createInterface({input:process.stdin,output:new Writable({write(chunk,encoding,cb){cb()}}),terminal:true,historySize:0})
async function ask(t){process.stdout.write(t);const v=await terminal.question('');console.log();return v}
try{
 const password=await ask('设置后台密码（至少 12 位，输入时不显示）  ')
 if(password.length<12||password.length>128||password.trim()!==password||password!==await ask('再输一次密码  '))throw Error('密码长度、空格或重复输入不符。')
 const settings=await newSecrets(password)
 if(reset){const old=JSON.parse(readFileSync(file,'utf8'));settings.key=old.key;settings.index=old.index}
 console.log('请在手机身份验证器中添加基于时间的账户「巧智利商家」。采用 SHA1、6 位、30 秒。请离线保存以下私密设置密钥，切勿发给他人。')
 console.log(settings.seed)
 if(step(settings.seed,await ask('验证手机上显示的 6 位口令  '))<0)throw Error('口令不匹配，未写入任何新密码。请检查设备时间并重新初始化。')
 writeFileSync(file+'.new',JSON.stringify(settings),{mode:0o600})
 renameSync(file+'.new',file)
 console.log('初始化成功。请单独加密备份 data 目录。')
}finally{terminal.close()}

