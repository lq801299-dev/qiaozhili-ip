import {mkdirSync,writeFileSync,mkdtempSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {spawn} from 'node:child_process'
import {newSecrets,random} from './security.mjs'
import {code} from './otp.mjs'
if(process.env.PUBLIC_ORIGIN)throw Error('请在独立的本机目录中预览，禁止在正式环境预览。')
mkdirSync('preview-data',{recursive:true,mode:0o700})
const dir=mkdtempSync(resolve('preview-data/trial-'))
const password=random(10),settings=await newSecrets(password)
writeFileSync(join(dir,'secrets.json'),JSON.stringify(settings),{mode:0o600,flag:'wx'})
process.env.STORE_DATA=dir
process.env.PORT='8792'
process.env.LOCAL_TRIAL='1'
await import('./server.mjs')
const login=()=>console.log('本机临时密码',password,'动态口令',code(settings.seed),'（每 30 秒更新）')
console.log('本机演示，不要真实付款。后台 http://127.0.0.1:8792/admin')
login()
let last=code(settings.seed)
setInterval(()=>{if(code(settings.seed)!==last){last=code(settings.seed);login()}},1000)
if(process.platform==='win32')spawn('rundll32.exe',['url.dll,FileProtocolHandler','http://127.0.0.1:8792/'],{windowsHide:true,stdio:'ignore'})

