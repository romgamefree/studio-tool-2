import {readFileSync,readdirSync,writeFileSync} from 'node:fs'
import {createServer} from 'node:http'
const read=p=>readFileSync(p,'utf8')
if(process.argv[2]==='prompt'){
  console.log(read('PROMPT.md').replace('{{CHỦ ĐỀ}}',()=>process.argv.slice(3).join(' ')||'Điền chủ đề ở đây'))
  process.exit()
}
function compile(e,id){
  const frames=[]
  function str(s,n,key){
    if(typeof s!=='string'||!s.trim()||s.length>n)throw Error(id+' / '+key+' cần chuỗi 1–'+n+' ký tự')
    return s.trim().replace(/\s+/g,' ')
  }
  function list(a,min,max,key){
    if(!Array.isArray(a)||a.length<min||a.length>max)throw Error(id+' / '+key+' cần '+min+'–'+max+' mục')
    return a
  }
  function add(label,title,v='',options=[],pause=0){
    const read=Math.max(3,Math.ceil((v||[title,...options].join(' ')).split(' ').length/3.3)+1)
    frames.push({label,title,v,options,pause,seconds:read+pause})
  }
  function beats(key,items,min=1,max=8){
    for(const item of list(items,min,max,key)){
      const [t,v]=list(item,2,2,key)
      add(key,str(t,48,key),str(v,200,key))
    }
  }
  function ask(key,item,pause=5){
    const [q,a,b]=list(item,3,3,key)
    add(key,str(q,64,key),'',[str(a,26,key),str(b,26,key)],pause)
  }
  beats('01   Lời đề nghị',e.hook)
  beats('02   Luật chơi',e.setup)
  list(e.rounds,3,5,'rounds').forEach((r,i)=>{
    const k='03   Tình huống '+(i+1)+' / '+e.rounds.length
    beats(k,r.beats,1,5);ask(k,r.ask)
  })
  ask('04   Chốt lựa chọn',e.decision,7)
  beats('05   Lật mở',e.twist)
  beats('06   Nhìn lại',e.explain)
  beats('07   Thử lại',e.replay);ask('07   Thử lại',e.again)
  beats('08   Lời kết',e.close)
  add('08   Lời kết',str(e.end,64,'end'),'',[],5)
  let total=0
  for(const f of frames){f.start=total;total+=f.seconds}
  return {id,title:str(e.title,90,'title'),frames,total}
}
const data=readdirSync('episodes').filter(x=>x.endsWith('.json')).sort().map(x=>compile(JSON.parse(read('episodes/'+x)),x.slice(0,-5)))
if(!data.length)throw Error('Thiếu tập trong episodes/')
for(const d of data)console.log(d.id,d.title,d.frames.length+' cảnh',d.total+'s')
if(process.argv[2]==='check')process.exit()
const vendor=['react','react-dom'].map(x=>read('node_modules/'+x+'/umd/'+x+'.production.min.js')).join(';\n')
const html=read('index.html').replace('/*lib*/',()=>vendor).replace('/*episodes*/',()=>JSON.stringify(data).replaceAll('<','\\u003c'))
writeFileSync('preview.html',html)
if(process.argv[2]!=='build')createServer((_,res)=>{res.setHeader('Content-Type','text/html; charset=utf-8');res.end(html)}).listen(4173,'127.0.0.1',()=>console.log('http://127.0.0.1:4173'))
