// Same orthographic camera as orbital.js. Lengths in globe radii, +z toward viewer.
// The two canvases sandwich the opaque disc, including the glow and moving tails.
const tau=2*Math.PI
const orbits=[
 {r:1.31, tilt:-22, minor:.34, phase:2.43, period:15.6, color:'53,195,255',core:'#c1faff',alpha:.62,pair:true},
 {r:1.18, tilt:29, minor:-.44, phase:.54, period:13.4, color:'105,150,255',core:'#a6ccff',alpha:.49,pair:true},
 {r:1.24, tilt:-63, minor:-.38, phase:1.68, period:14.35, color:'137,132,255',core:'#c9c5ff',alpha:.44,pair:false}
].map(o=>{
 const a=o.tilt*Math.PI/180,c=Math.cos(a),s=Math.sin(a),depth=Math.sqrt(1-o.minor**2)
 const at=(t:number)=>{
   const u=Math.cos(t),v=Math.sin(t)
   return {x:300*o.r*(c*u-s*v*o.minor),y:300*o.r*(s*u+c*v*o.minor),z:v*depth}
 }
 return {...o,at}
})
export function makeRings(back:HTMLCanvasElement,front:HTMLCanvasElement,size:number){
 const far=back.getContext('2d'),near=front.getContext('2d')
 if(!far||!near)return ()=>{}
 const width=Math.round(size*1.5)
 for(const c of [far,near]){
   c.canvas.width=c.canvas.height=width
   c.setTransform(width/900,0,0,width/900,width/2,width/2)
   c.lineCap='round'
 }
 return (time:number)=>{
   for(const c of [far,near]) c.clearRect(-450,-450,900,900)
   for(const o of orbits){
     // Two half-circles meet exactly at the camera plane, outside Earth's limb.
     for(const c of [far,near]){
       const t=c===near?0:Math.PI
       const path=new Path2D()
       for(let j=0;j<=160;j++){
         const p=o.at(t+j*Math.PI/160)
         if(j===0)path.moveTo(p.x,p.y)
         else path.lineTo(p.x,p.y)
       }
       c.globalAlpha=o.alpha*(c===near?1:.59)
       c.lineWidth=5
       c.strokeStyle='rgba('+o.color+',.18)'
       c.stroke(path)
       c.lineWidth=c===near?1.22:1
       c.strokeStyle=o.core
       c.stroke(path)
       c.globalAlpha=1
     }
     for(let n=0;n<(o.pair?2:1);n++){
       const t=o.phase+tau*time/o.period+n*Math.PI
       const p=o.at(t)
       let before=p
       for(let j=1;j<=34;j++){
         const q=o.at(t-j*.015),c=(before.z+q.z)>=0?near:far
         const k=(1-j/35)**1.6
         c.beginPath();c.moveTo(before.x,before.y);c.lineTo(q.x,q.y)
         c.globalAlpha=k*.20;c.lineWidth=7;c.strokeStyle='rgb('+o.color+')';c.stroke()
         c.globalAlpha=k*.92;c.lineWidth=2.6;c.strokeStyle=o.core;c.stroke()
         c.globalAlpha=1;before=q
       }
       const c=p.z>=0?near:far,scale=1+.26*p.z
       const glow=c.createRadialGradient(p.x,p.y,0,p.x,p.y,22*scale)
       for(const [stop,alpha] of [[0,1],[.18,.9],[.4,.35],[1,0]])glow.addColorStop(stop,'rgba('+o.color+','+alpha+')')
       c.fillStyle=glow;c.fillRect(p.x-30,p.y-30,60,60)
       c.beginPath();c.arc(p.x,p.y,3.35*scale,0,tau);c.fillStyle='#f2ffff';c.fill()
     }
   }
 }
}
