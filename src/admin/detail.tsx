'use client'
import {useState} from 'react'
import {X,Copy,ClipboardCheck} from 'lucide-react'
import {type Order,price,statuses} from '../catalog'
import type {RequestFn} from './console'
export default function Detail({order:initial,close,call,reload}:{order:Order,close:()=>void,call:RequestFn,reload:()=>void}){
 const [order,set]=useState(initial),[error,err]=useState(''),[busy,wait]=useState(false),[copied,copy]=useState(false),[confirm,ask]=useState('')
 const [amount,offer]=useState(initial.total?String(initial.total/100):''),[reference,receipt]=useState(''),[ips,provision]=useState(''),[note,instruct]=useState(''),[delivery,reveal]=useState('')
 const s=order.status
 async function update(action:string){
  if(busy)return
  wait(true);err('')
  try{
    const data=await call('',{action,id:order.id,...(action==='paid'?{reference}:action==='ready'?{total:Math.round(Number(amount)*100)}:action==='done'?{addresses:ips.trim().split(/[\s,，]+/),note}:{})})
    if(action==='read')reveal(data.delivery)
    else {set(data);reload();receipt('');provision('');instruct('')}
  }catch(e){err(e instanceof Error?e.message:'操作未完成，请刷新后核实')}
  finally{wait(false);ask('')}
 }
 return <div className="modal">
 <div className="modHead"><h2>订单详情</h2><button aria-label="关闭" onClick={close}><X/></button></div>
 <div className="between"><strong>{order.location} · 静态独立 IP</strong><span className="badge" data-key={s}>{statuses[s]}</span></div>
 <div className="summary">
 <div className="between">订单号 <button className="link" onClick={async()=>{try{await navigator.clipboard.writeText(order.id);copy(true)}catch{err('请手动复制订单号')}}}>{order.id}{copied?<ClipboardCheck/>:<Copy/>}{copied&&'已复制'}</button></div>
 <div className="between">节点<b>{order.location} · {order.carrier||'不限运营商'}</b></div>
 <div className="between">数量与时长<b>{order.count} 个 IP × {order.months} 个月</b></div>
 <div className="between">联系方式<b>{order.contact}</b></div>
 {order.tail&&<div className="between">支付凭据<b>{order.channel==='wxpay'?'微信':'支付宝'} · 尾号 {order.tail}</b></div>}
 {order.expires&&<div className="between">到期时间<b>{new Date(order.expires).toLocaleString('zh-CN',{hour12:false})}</b></div>}
 {order.expires&&<div className="between">买家领取<b>{order.received?new Date(order.received).toLocaleString('zh-CN'):'尚未查看'}</b></div>}
 <div className="between">提交时间<b>{new Date(order.created).toLocaleString('zh-CN',{hour12:false})}</b></div>
 <div className="between">{s==='new'?'预估总价':'订单总价'}<strong>{price(order.total)}</strong></div>
 </div>
 
 {s==='done'&&<>{delivery?<div className="private"><pre>{delivery}</pre><button className="link" onClick={()=>reveal('')}>隐藏接入信息</button></div>:<button disabled={busy} className="primary full" onClick={()=>update('read')}>查看交付内容</button>}</>}

{!confirm&&<div className="management">
 {(s==='quote'||s==='new')&&<form onSubmit={e=>{e.preventDefault();void update('ready')}}>
 <label>填写整单总价（元）<input type="number" min="0.01" step="0.01" max="999999.99" value={amount} required onChange={e=>offer(e.target.value)}/></label>
 <button disabled={busy} className="primary full">发送报价</button></form>}
 {s==='check'&&<><p>请核对实际到账金额、付款备注和交易单号。如无法核对，请先联系买家确认凭证。</p>
 <label>收款记录中的完整交易单号<input autoComplete="off" value={reference} onChange={e=>receipt(e.target.value.trim())} placeholder="核对尾号并检查重复收款"/></label>
 <button className="primary full" disabled={busy||reference.length<10} onClick={()=>ask('paid')}>核对无误，确认收款</button><button className="link full" onClick={()=>ask('retry')}>退回重填凭据</button></>}
 {s==='paid'&&<form onSubmit={e=>{e.preventDefault();if(ips.trim().split(/[\s,，]+/).length!==order.count)return err('IP 数量与订单不一致');ask('done')}}>
 <label>交付 IPv4 地址（共 {order.count} 个，每行一个）<textarea placeholder="每行只填写一个 IP 地址" required value={ips} onChange={e=>provision(e.target.value)}/></label>
 <label>接入信息<textarea required placeholder="请按上面的 IP 顺序填写端口、协议、账号、密码及配置说明" autoComplete="off" maxLength={12000} value={note} onChange={e=>instruct(e.target.value)}/></label>
 <p>交付即起租。请核对地区、联系方式和配置，提交后买家即可在原订单领取。</p>
 <button className="primary full" disabled={busy}>交付到本订单</button></form>}
 </div>}
 {confirm?<div className="verify"><p>{({retry:'请先告知买家仅更正凭据，不要重复付款。确定退回？',closed:'确定关闭这笔订单？请先确认没有付款。',check:'确认已完成扫码付款并核对支付渠道及交易单号？客服将人工核款。',paid:'已核实全额到账，确认收款？',done:'确认将 '+ips+' 交付给 '+order.contact+' 的订单 '+order.id+'？'} as Record<string,string>)[confirm]}</p><div className="options"><button onClick={()=>ask('')}>返回</button><button className="primary" disabled={busy} onClick={()=>update(confirm)}>确定</button></div></div>:

 <div className="between bottom"><button className="link" onClick={close}>返回列表</button>{['new','ready','quote'].includes(s)&&<button disabled={busy} onClick={()=>ask('closed')}>关闭订单</button>}</div>}
 {error&&<div className="error" role="alert">{error}</div>}
 </div>
}


