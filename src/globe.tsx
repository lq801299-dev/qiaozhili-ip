'use client'
import {useEffect,useRef,useState} from 'react'
import {Pause,Play} from 'lucide-react'
import {makeRings} from './rings'
export default function Globe(){
 const back=useRef<HTMLCanvasElement>(null),front=useRef<HTMLCanvasElement>(null)
 const ref=useRef<HTMLCanvasElement>(null),halt=useRef(false)
 const [paused,pause]=useState(false),[ready,setReady]=useState(false)
 useEffect(()=>{
  const canvas=ref.current!
  const ctx=canvas.getContext('2d')
  if(!ctx || !window.Worker || !window.OffscreenCanvas)return
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
  if(reduced){halt.current=true;pause(true)}
  const size=Math.round(Math.min(756,Math.max(400,canvas.offsetWidth*Math.min(1.48,devicePixelRatio*1.26))))
  canvas.width=canvas.height=size
  const rings=makeRings(back.current!,front.current!,size)
  let elapsed=0
  rings(0)
  let worker:Worker
  try{worker=new Worker('/orbital.js')}catch{return}
  let active=true,busy=true,moving=false,dirty=true,lon=116,cloud=0,frame=0,prev=0
  let start=0,last=0,speed=0,goal=0
  worker.onmessage=({data})=>{
   if(data.bitmap){
    ctx.clearRect(0,0,size,size)
    ctx.drawImage(data.bitmap,0,0);data.bitmap.close()
   }else if(data.ready){
    setReady(true)
   }
   busy=false
  }
  worker.onerror=()=>{setReady(false);worker.terminate()}
  worker.postMessage({init:size})
  function draw(t:number){
    frame=requestAnimationFrame(draw)
    if(!active||document.hidden||busy||(!dirty&&halt.current)||t-prev<(moving?16:39)||document.querySelector('dialog[open]'))return
    const dt=Math.min(.065,(t-prev)/1000)
    prev=t
    if(!moving&&!halt.current){
      lon=lon-(dt*2.45)+(speed*dt*40)
      cloud-=dt*.5;elapsed+=dt;rings(elapsed)
      speed*=Math.pow(.915,dt*60)
      if(Math.abs(goal)>.02){lon+=goal*.115;goal*=.885}
    }
    lon=(lon%360+360)%360
    cloud=(cloud%360+360)%360
    dirty=false;busy=true
    worker.postMessage({lon,cloud})
  }
  function down(e:PointerEvent){
    if(!e.isPrimary||e.button!==0)return
    canvas.setPointerCapture(e.pointerId)
    start=last=e.clientX;moving=true;speed=0;goal=0
  }
  function move(e:PointerEvent){
    if(!moving||!e.isPrimary)return
    const step=(last-e.clientX)*142/canvas.offsetWidth
    lon+=step;last=e.clientX;speed=Math.max(-2,Math.min(2,step));dirty=true
  }
  function up(e:PointerEvent){
    if(!moving||!e.isPrimary)return
    if(e.type==='pointerup'&&Math.abs(e.clientX-start)<5){
     if(halt.current)lon-=18
     else goal=-28
    }
    moving=false;dirty=true
  }
  const observer=new IntersectionObserver(([v])=>{active=v.isIntersecting})
  observer.observe(canvas)
  canvas.addEventListener('pointerdown',down);canvas.addEventListener('pointermove',move)
  canvas.addEventListener('pointerup',up);canvas.addEventListener('pointercancel',up)
  frame=requestAnimationFrame(draw)
  return ()=>{worker.terminate();observer.disconnect();cancelAnimationFrame(frame)
    canvas.removeEventListener('pointerdown',down);canvas.removeEventListener('pointermove',move)
    canvas.removeEventListener('pointerup',up);canvas.removeEventListener('pointercancel',up)}
 },[])
 return <div className={'earthScene'+(paused?' frozen':'')}>
  <div className="stage">
   <div className="limb"/><canvas className="orbitalPaths" ref={back} aria-hidden="true"/>
   <div className="worldSpin"><canvas ref={ref} aria-disabled={!ready} aria-label={ready?'昼夜地球，左右拖动可旋转':'昼夜地球'} role="img"/></div>
   <div className="sunburst"/><div className="umbra"/>
   <canvas className="orbitalPaths" ref={front} aria-hidden="true"/>
  </div>
  {ready&&<button className="halt" aria-label={paused?'播放地球动画':'暂停地球动画'} onClick={()=>{halt.current=!paused;pause(!paused)}}>{paused?<Play/>:<Pause/>}</button>}
 </div>
}

