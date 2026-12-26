import {build} from 'esbuild'
import {readFileSync,writeFileSync} from 'node:fs'
const shared={bundle:true,minify:true,legalComments:'eof',logLevel:'info'}
await build({...shared,entryPoints:['src/buyer.tsx','src/desk.tsx'],outdir:'public',target:'es2020',jsx:'automatic',define:{'process.env.NODE_ENV':'"production"'}})
await build({...shared,entryPoints:['src/totp.mjs'],outfile:'otp.mjs',platform:'node',format:'esm',target:'node24'})
for(const target of ['buyer','desk']){
 let names=['globals','motion','directory','orbit','guest']
 if(target==='desk')names.push('admin/desk')
 writeFileSync('public/'+target+'.css',names.map(n=>readFileSync('src/'+n+'.css','utf8').trim()).join('\n'))
}
writeFileSync('catalog.json',readFileSync('src/countries.json','utf8').trim())

