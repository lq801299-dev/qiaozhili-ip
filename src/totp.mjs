import {TOTP,Secret} from 'otpauth'
export const makeSeed=()=>new Secret({size:20}).base32
export const code=(secret,timestamp=Date.now())=> new TOTP({secret}).generate({timestamp})
export function step(secret,token){
 const now=Date.now()
 if(!/^\d{6}$/.test(token)) return -1
 const delta=new TOTP({secret}).validate({token,timestamp:now,window:1})
 return delta===null?-1:Math.floor(now/30000)+delta
}
