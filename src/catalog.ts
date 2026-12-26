import data from './countries.json'
export type Order={id:string,key?:string,created:number,location:string,carrier:string,count:number,months:number,contact:string,channel?:string,tail?:string,status:string,total:number|null,received?:number,expires?:number}
export const countries=data
export const zones=['亚洲','欧洲','北美洲','南美洲','非洲','大洋洲']
export const zoneFor=(name:string)=>countries.find(c=>c[0]===name)?.[2]||'其他地区'
export const art=['us','jp','sg','gb','kr','de','au','fr','ca','br','za','th']
const normalize=(v:string)=>v.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f\s.（）()’'-]/g,'')
const index=countries.map(c=>{
  const terms=[c[0],c[1],c[3],...c[4].split(' ')].map(normalize)
  return {c,terms}
})
export function findCountries(zone:string,input:string){
 const q=normalize(input)
 const filtered=index.filter(({c})=>zone==='全部'||zone===c[2])
 if(!q)return filtered.map(r=>r.c)
 const codes=filtered.filter(({c})=>c[3]===q || c[4].split(' ')[0]===q || (c[3]==='gb'&&q==='uk') || (c[3]==='ae'&&q==='uae'))
 if(codes.length)return codes.map(r=>r.c)
 return filtered.map(({c,terms})=>({c,rank:terms.includes(q)?0:terms.some(t=>t.startsWith(q))?1:terms.some(t=>t.includes(q))?2:3}))
  .filter(r=>r.rank<3).sort((a,b)=>a.rank-b.rank).map(r=>r.c)
}
export const statuses:Record<string,string>={new:'待确认',quote:'待报价',ready:'待付款',check:'待核款',paid:'已收款，待开通',done:'已交付',closed:'已关闭'}
export const monthly=50
export const price=(total:number|null)=>total==null?'单独询价':'¥'+Number((total/100).toFixed(2)).toLocaleString('zh-CN',{maximumFractionDigits:2})
export const terms=[1,3,6,12]


