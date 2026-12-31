import {readFileSync,writeFileSync,readdirSync,mkdirSync,mkdtempSync,rmSync,existsSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {createRequire} from 'node:module'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const require=createRequire(import.meta.url),read=p=>readFileSync(p,'utf8')
const engine=['faces.js','sounds.js','rush.js','engine.js'].map(read).join('\n')
const {compile,paint,chime}=Function(engine+';return {compile,paint,chime}')()
const [mode,...args]=process.argv.slice(2)
if(mode==='rush-prompt'){console.log(read('RUSH.md').replace('{{TOPICS}}',()=>args.join(' ')||'Điền chủ đề'));process.exit()}
if(mode==='prompt'){
 console.log(read('PROMPT.md').replace('{{TOPICS}}',()=>args.join('\n')||'Điền mỗi chủ đề một dòng'));process.exit()
}
if(mode==='import'){
 const chunks=read(args[0]).trim().split(/^=== /m)
 if(chunks.shift().trim()||!chunks.length)throw Error('Cần dòng === ma-tap')
 const names=new Set()
 const batch=chunks.map(chunk=>{
  const [id,...body]=chunk.trim().split(/\r?\n/),src=body.join('\n')
  if(!/^[a-z0-9-]+$/.test(id)||names.has(id)||existsSync('episodes/'+id+'.txt'))throw Error('Mã sai hoặc đã có: '+id)
  names.add(id);compile(src,id);return {id,src}
 })
 for(const {id,src} of batch)writeFileSync('episodes/'+id+'.txt',src+'\n',{flag:'wx'})
}
const ds=readdirSync('episodes').filter(p=>p.endsWith('.txt')).sort().map(p=>compile(read('episodes/'+p),p.slice(0,-4)))
if(!ds.length)throw Error('Thiếu tập')
for(const d of ds)console.log(d.id,d.events.length,'nhịp',d.length/24,'giây')
if(['build','import'].includes(mode)){
 const lib=['react','react-dom'].map(x=>read(require.resolve(x+'/package.json').replace('package.json','umd/'+x+'.production.min.js'))).join(';\n')
 writeFileSync('preview.html',read('player.html').replace('/*source*/',()=>lib+';\n'+engine+'\nconst episodes='+JSON.stringify(ds).replaceAll('<','\\u003c')+';const rushPrompt='+JSON.stringify(read('RUSH.md'))+';'))
}
if(mode==='render'){
 const {createCanvas}=require('@napi-rs/canvas')
 mkdirSync('out',{recursive:true})
 for(const id of args)if(!ds.some(d=>d.id===id))throw Error('Không tìm thấy '+id)
 for(const d of ds.filter(d=>!args.length||args.includes(d.id))){
  const tmp=mkdtempSync(tmpdir()+'/inner-'),file=tmp+'/ping.raw'
  try{
   const audio=new Float32Array(d.length*2000)
   for(const e of d.events)if(e.fx)for(let i=0;i<38400&&e.t*2000+i<audio.length;i++)audio[e.t*2000+i]+=chime(e,i)
   writeFileSync(file,audio)
   const enc=spawn('ffmpeg',['-v','error','-y','-f','image2pipe','-framerate','24','-vcodec','mjpeg','-i','-','-f','f32le','-ar','48000','-ac','1','-i',file,'-c:v','libx264','-preset','veryfast','-crf','17','-pix_fmt','yuv420p','-c:a','aac','-movflags','+faststart','out/'+d.id+'.mp4'],{stdio:['pipe','inherit','inherit']})
   const done=once(enc,'close')
   const canvas=createCanvas(1280,720),ctx=canvas.getContext('2d')
   for(let n=0;n<d.length;n++){
    paint(ctx,d,n)
    if(!enc.stdin.write(canvas.toBuffer('image/jpeg',94)))await once(enc.stdin,'drain')
   }
   enc.stdin.end();if((await done)[0])throw Error('FFmpeg failed')
  }finally{rmSync(tmp,{recursive:true})}
 }
}
