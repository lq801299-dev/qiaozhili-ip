// Orthographic projection in camera space. Cache lighting and texture coordinates;
// rotation advances longitude, independently for cloud cover and the surface.
const {sin,cos,asin,atan2,hypot,max,min,pow,sqrt,PI}=Math
const tw=4096,th=tw/2
function planet(size,textures,lat=21,roll=-15){
 const {surface,lights,weather}=textures
 const radius=size*.5, n=size*size
 const u=new Float32Array(n), row=new Int32Array(n),shade=new Float32Array(n*8)
 const ct=cos(lat*PI/180),st=sin(lat*PI/180),cr=cos(roll*PI/180),sr=sin(roll*PI/180)
 // Upper-right sunlight, soft terminator, Rayleigh-like atmospheric rim.
 for(let i=0;i<n;i++){
  const x=(i%size+.5-radius)/radius,y=(radius-((i/size)|0)-.5)/radius
  const d=x*x+y*y
  if(d>=1){row[i]=-1;continue}
  const z=sqrt(1-d),ax=x*cr+y*sr,ay=y*cr-x*sr
  const lon=atan2(ax,z*ct-ay*st)/PI,phi=asin(ay*ct+z*st)/PI
  u[i]=lon*tw*.5+tw
  row[i]=min(th-1,max(0,Math.round((.5-phi)*(th-1))))*tw
  const angle=.911*x+.397*y+.091*z
  const daylight=min(1,max(0,(angle+.11)/.42))
  const fade=daylight*daylight*(3-2*daylight)
  const day=fade*(.40+.70*sqrt(max(0,angle)))
  const spec=pow(max(0,x*.57+y*.346+z*.747),38)
  const rim=pow(1-z,3),haze=pow(1-z,1.35)
  const density=haze*(.35+.65*day)
  const edge=rim*(.2+.8*day)
  const k=i*8
  shade[k]=day
  shade[k+1]=1-fade
  shade[k+2]=1.6+day*2+density*26+edge*57
  shade[k+3]=6+day*16+density*83+edge*178
  shade[k+4]=16+day*36+density*190+edge*178
  shade[k+5]=spec
  shade[k+6]=.98-haze*.69
  shade[k+7]=255*min(1,(1-d)*radius*.5)
 }
 return function render(out,lon,cloud){
  const turn=(lon+180)*tw/360,drift=cloud*tw/360
  for(let i=0;i<n;i++){
   const offset=row[i]
   if(offset===-1)continue
   const q=u[i]+turn+tw*4, px=q|0,f=q-px
   const m=offset+(px&4095),n2=offset+((px+1)&4095)
   const k=i*8,idx=i*4
   const w=q+drift,wx=w|0,wf=w-wx
   const cloudBase=weather[offset+(wx&4095)]*(1-wf)+weather[offset+((wx+1)&4095)]*wf
   const shadow=weather[offset+((wx+4)&4095)]
   const cloudAlpha=cloudBase*.00365
   const r=surface[m*4]*(1-f)+surface[n2*4]*f,g=surface[m*4+1]*(1-f)+surface[n2*4+1]*f,b=surface[m*4+2]*(1-f)+surface[n2*4+2]*f
   const water=min(1,max(0,(b-r-3)*.05))
   const day=shade[k],night=shade[k+1],surfaceVisibility=shade[k+6]
   const lit=day*surfaceVisibility*(1-cloudAlpha)*(.97-.00182*shadow)
   const lamp=(lights[m]*(1-f)+lights[n2]*f)*night*surfaceVisibility*(1-.58*cloudAlpha)*1.62
   const sky=cloudBase*(day*.945+night*.048)*surfaceVisibility
   const glare=shade[k+5]*water*lit
   const red=lit*(r*.65+water*1)+sky*.88+shade[k+2]+glare*89+lamp*1.47
   const green=lit*(g*.86+water*13)+sky*.97+shade[k+3]+glare*110+lamp*.84
   const blue=lit*(b*1.04+r*.21+water*45)+sky+shade[k+4]+glare*107+lamp*.29
   out[idx]=red;out[idx+1]=green;out[idx+2]=blue;out[idx+3]=shade[k+7]
  }
 }
}



async function loadMap(name,mono){
 const res=await fetch('/'+name+'.webp')
 if(!res.ok)throw Error('texture')
 const img=await createImageBitmap(await res.blob())
 const tmp=new OffscreenCanvas(tw,th),c=tmp.getContext('2d',{willReadFrequently:true})
 c.drawImage(img,0,0,tw,th);img.close()
 const bytes=c.getImageData(0,0,tw,th).data;tmp.width=tmp.height=1
 if(!mono)return bytes
 const layer=new Uint8Array(tw*th)
 for(let i=0;i<layer.length;i++)layer[i]=bytes[4*i]
 return layer
}
let render, image, output, ctx, last=0
self.onmessage=async({data})=>{
 if(data.init){
  const N=data.init
  const lights=await loadMap('citylights',true),weather=await loadMap('cloud-layer',true),surface=await loadMap('surface',false)
  output=new OffscreenCanvas(N,N)
  ctx=output.getContext('2d')
  image=ctx.createImageData(N,N)
  render=planet(N,{surface,lights,weather})
  self.postMessage({ready:true})
 }else if(render){
  render(image.data,data.lon,data.cloud)
  ctx.putImageData(image,0,0)
  const bitmap=output.transferToImageBitmap()
  self.postMessage({bitmap},[bitmap])
 }
}
