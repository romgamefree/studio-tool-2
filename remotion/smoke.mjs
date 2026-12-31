import {readFileSync,writeFileSync,mkdtempSync} from 'node:fs'
import {spawn} from 'node:child_process'
import {createServer} from 'node:http'
const dir=mkdtempSync('/private/tmp/twice-')
const server=createServer(async(req,res)=>{
 if(req.url==='/result'){
 let s='';for await(const part of req)s+=part
 console.log(s);res.end();finish(s==='OK'?0:1);return
 }
 res.setHeader('Content-Type','text/html; charset=utf-8')
 res.end(readFileSync('preview.html','utf8')+`<script>
window.onerror=m=>fetch('/result',{method:'POST',body:String(m)});window.onunhandledrejection=e=>window.onerror(e.reason);episodes.push({...episodes[0],id:'test'})
for(const item of episodes)item.total=1
setTimeout(async()=>{
const c=document.querySelector('canvas')
for(const d of episodes)for(const f of d.frames) draw(c,d,f.start+1)
document.querySelectorAll('button')[2].click()
const id=setInterval(async()=>{
 const links=[...document.querySelectorAll('a')]
 if(links.length!==2){if(document.querySelector('p').innerText.includes('thất bại'))window.onerror(document.querySelector('p').innerText);return}
 clearInterval(id)
 for(const a of links){
 const b=await (await fetch(a.href)).blob()
 if(b.size<1000) throw Error('empty')
 const v=document.createElement('video');v.src=a.href;v.muted=true;await new Promise((ok,fail)=>{v.onloadeddata=ok;v.onerror=fail;v.load()})
 if(v.videoWidth!==1280)throw Error('bad video')
 }
 fetch('/result',{method:'POST',body:'OK'})
},250)
},300)</script>`)
})
let child
function finish(code){child.kill();server.close();process.exit(code)}
server.listen(0,'127.0.0.1',()=>{
child=spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',['--headless','--disable-background-timer-throttling','--disable-renderer-backgrounding','--no-first-run','--user-data-dir='+dir+'/profile','http://127.0.0.1:'+server.address().port],{stdio:'ignore'})
setTimeout(()=>finish(1),20000)
})
