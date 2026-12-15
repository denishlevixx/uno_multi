const http=require('node:http'), crypto=require('node:crypto'), rooms=new Map()
const colors=['coral','sky','mint','gold']
const pick=a=>a[crypto.randomInt(a.length)]
const card=()=>pick(colors)+pick('00112233445566778899SRD')
function check(ok,msg='Invalid move'){if(!ok)throw Error(msg)}
const power={D:2,F:4,H:6,T:10}
const deal=r=>r.rules.mercy&&crypto.randomInt(8)==0?pick(['*H','*T',pick(colors)+'A',pick(colors)+'X']):crypto.randomInt(12)?card():pick(['*W','*F'])
const active=r=>r.p.filter(x=>!x.rank)
function legal(r,c){
 return r.debt?r.rules.stack&&(power[c.at(-1)]||0)>=(r.rules.mercy?r.min:1):c[0]=='*'||c.startsWith(r.color)||c.at(-1)==r.top.at(-1)
}
function advance(r,n=1){while(n-->0)do{r.turn=(r.turn+r.dir+r.p.length)%r.p.length}while(r.p[r.turn].rank)}
function finish(r,p,out=false){
 p.rank=out?r.last--:r.first++
 p.out=out
 if(active(r).length==1){active(r)[0].rank=r.first;r.win=r.p.find(x=>x.rank==1).name}
}
function take(r,p,n){
 while(n-->0&&!p.rank){p.h.push(deal(r));if(r.rules.mercy&&p.h.length>=25)finish(r,p,true)}
}
function jump(r,i,c){return r.rules.jump&&!r.debt&&!r.forced&&i!==r.turn&&!r.p[i].rank&&c===r.top&&/[0-9]$/.test(c)}
function move(r,b,me=r.turn){
 const before=r.p.map(x=>x.h.length),recipient=b.a==='catch'?r.open:me
 const c=b.a==='play'?r.p[me].h[b.i]:null
 applyMove(r,b,me)
 let transfers=[]
 if(b.a==='swap'){
 transfers=[[me,b.target],[b.target,me]]
 }
 if(c?.endsWith('0')&&r.rules.rotate&&!r.win){
 let ids=r.p.map((x,i)=>x.rank?null:i).filter(i=>i!==null)
 transfers=ids.map((id,i)=>[id,ids[(i+r.dir+ids.length)%ids.length]])
 }
 const draw=c||b.a==='swap'?0:r.p[recipient].h.length-before[recipient]
 const fx={id:r.rev+1,actor:me,c,recipient,draw,transfers,debt:r.debt,next:r.turn,dir:r.dir}
 r.events=[...(r.events||[]),fx].slice(-6)
}

function applyMove(r,b,me=r.turn){
 let p=r.p[me],h=p.h,c=h[b.i],v=c?.at(-1)
 if(r.pending){
  const q=r.p[b.target]
  check(b.a==='swap'&&me===r.turn&&Number.isInteger(b.target)&&q&&q!==p&&!q.rank)
  p.h=q.h;q.h=h;r.pending=false
  r.note=p.name+' swapped with '+q.name
  advance(r)
  return
 }
 if(b.a=='catch'){
 let q=r.p[r.open];check(q&&q!==p&&!p.rank&&!q.rank)
 r.open=null;take(r,q,2);r.note=q.name+' caught · +2'
 if(!r.win&&r.p[r.turn].rank)advance(r)
 return
 }
 if(b.a=='draw'){
 check(me===r.turn&&!r.forced)
 r.open=null
 let initial=h.length,n=r.debt||1,penalty=r.debt
 take(r,p,n)
 while(!penalty&&r.rules.until&&!p.rank&&!legal(r,h.at(-1))&&n<100){take(r,p,1);n++}
 r.note=p.name+' drew '+(h.length-initial)
 r.debt=0
 if(!penalty&&!p.rank&&(r.rules.until||r.rules.force)&&legal(r,h.at(-1))){r.forced=true;r.note+=' · play drawn card'}
 else if(!r.win)advance(r)
 return
 }
 check(b.a=='play'&&Number.isInteger(b.i)&&c&&legal(r,c)&&(me===r.turn||jump(r,me,c))&&(!r.forced||b.i===h.length-1))
 if(c[0]=='*')check(colors.includes(b.color))

 r.turn=me;r.forced=false;r.open=null
 r.top=c;r.color=c[0]=='*'?b.color:c.slice(0,-1)
 h.splice(b.i,1)
 r.note=p.name+' played '+(power[v]?'+'+power[v]:({S:'Skip',R:'Reverse',W:'Wild',A:'Sweep',X:'Encore'}[v]||v))
 if(v=='A')p.h=h=h.filter(x=>!x.startsWith(r.color))
 if(!h.length)finish(r,p)
 if(r.win)return
 if(!p.rank&&v=='7'&&r.rules.swap){r.pending=true;r.note=p.name+' played 7 · choosing a player';return}
 if(v=='0'&&r.rules.rotate){let a=active(r),hands=a.map(x=>x.h);a.forEach((x,i)=>x.h=hands[(i-r.dir+a.length)%a.length]);r.note+=' · hands rotated'}
 if(h.length===1&&p.h===h&&r.rules.call&&!b.call&&!p.bot)r.open=me
 if(v=='R')r.dir*=-1
 if(power[v]){r.min=power[v];r.debt+=r.min}
 if(v!='X'||p.rank)advance(r,v=='S'||v=='R'&&active(r).length===2&&!p.rank?2:1)
}
function update(r,newTurn=true){
 r.rev++
 if(newTurn)r.started=Date.now()
 clearTimeout(r.timer)
 if(!r.top||r.win)return
 let p=r.p[r.turn]
 if(p.bot||p.auto){
 r.timer=setTimeout(()=>{
 let h=p.h,i=r.forced?h.length-1:h.findIndex(c=>legal(r,c))
 move(r,{a:r.pending?'swap':i<0?'draw':'play',i,color:pick(colors),call:true,target:pick(r.p.map((x,j)=>!x.rank&&j!==r.turn?j:null).filter(j=>j!==null))});update(r)
 },r.events?.at(-1)?.transfers.length?2800:2150)}
}
setInterval(()=>{
 for(const r of rooms.values()){
 if(!r.top||r.win)continue
 let p=r.p[r.turn]
 if(p.bot||p.auto)continue
 let now=Date.now()
 if(now-p.seen>=10000||now-r.started>=30000){
 p.auto=now-p.seen>=10000?'offline':'idle'
 update(r,false)
 }
 }
},250).unref()

function action(b){
 let {a,code,id}=b,r=rooms.get(code)
 if(a=='create'){
 do{code=crypto.randomBytes(3).toString('hex').toUpperCase()}while(rooms.has(code))
 r={p:[],rev:0,rules:{size:7,stack:true,swap:true,rotate:true,until:false,force:false,jump:false,call:true,mercy:false}}
 rooms.set(code,r)
 }
 check(r,'Room expired or wrong code')
 let P=r.p
 if(['create','join','bot'].includes(a)){
 check(!r.top&&P.length<8,'Room full or already playing')
 if(a=='bot')check(P.find(x=>!x.bot).id===id)
 let name=a=='bot'?'Bot '+P.length:String(b.name||'').trim().slice(0,16)
 check(name&&!P.some(x=>x.name===name),'Choose a different name')
 let token=crypto.randomUUID()
 P.push({seen:Date.now(),name,id:token,bot:a=='bot',h:[]})
 if(a!='bot')id=token
 }else{
 let me=P.findIndex(x=>x.id===id)
  check(me>=0&&!P[me].bot,'Session expired')
 let player=P[me]
 player.seen=Date.now()
 if(a=='resume'||(a=='state'&&player.auto=='offline')){
 if(player.auto){player.auto=false;update(r,r.turn===me)}
 a='state'
 }
 if(a=='leave'){
 if(r.top&&!r.win){P[me].bot=true;P[me].id=null}
 else P.splice(me,1)
 if(!P.some(x=>!x.bot)){clearTimeout(r.timer);rooms.delete(code);return {}}
 }else if(a=='start'||a=='reset'||a=='rules'){
 check(me===P.findIndex(x=>!x.bot))
 if(a=='reset'){Object.assign(r,{pending:false,top:null,win:null,note:'',debt:0});P.forEach(x=>{x.auto=false;x.h=[];x.rank=0;x.out=false})}
 else{
 check(!r.top)
 if(a=='rules'){
 check(Object.hasOwn(r.rules,b.key))
 check(b.key=='size'?[3,5,7,9,12].includes(b.value):typeof b.value=='boolean')
 r.rules[b.key]=b.value; if(b.key=="mercy")Object.assign(r.rules,{stack:true,swap:true,rotate:true,until:b.value})
 }else{
 check(P.length>=2,'Invite someone or add a bot')
 P.forEach(x=>x.h=Array.from({length:r.rules.size},()=>deal(r)))
 let color=pick(colors)
 Object.assign(r,{pending:false,events:[],first:1,last:P.length,forced:false,open:null,turn:0,dir:1,top:color+crypto.randomInt(10),color,debt:0,penalty:false,note:'Match colour or symbol'})
 }}
 }else if(a!='state'){
 check(!player.auto&&r.top&&!r.win&&r.rev===b.rev)
 move(r,b,me)
 }}
 r.time=Date.now()
 if(a!='state')update(r,['start','draw','play','swap'].includes(a))
 let me=P.findIndex(x=>x.id===id)
 if(me<0)return {}
 let {rev,rules,turn,top,color,debt,win,note,dir}=r
 return {pending:!!r.pending,events:(r.events||[]).filter(e=>e.id>(b.rev||0)),left:Math.max(0,30000-Date.now()+r.started),open:r.open,forced:r.forced,code,id,me,host:P.findIndex(x=>!x.bot),rev,rules,turn,top,color,debt,win,note,dir,players:P.map(x=>({name:x.name,bot:x.bot,auto:x.auto,rank:x.rank,out:x.out,count:x.h.length})),hand:P[me].h.map((c,i)=>[c,!!top&&!win&&!r.pending&&(turn===me&&(!r.forced||i===P[me].h.length-1)&&legal(r,c)||jump(r,me,c))])}
}
setInterval(()=>{for(let [k,r] of rooms)if(Date.now()-r.time>7200000)rooms.delete(k)},60000).unref()
const port=Number(process.env.PORT||4174)
http.createServer(async(req,res)=>{
 res.setHeader('Cache-Control','no-store')
 if(req.method=='GET'){res.setHeader('Content-Type','text/html; charset=utf-8');return res.end(require('fs').readFileSync(__dirname+'/index.html'))}
 try{
 check(req.headers['content-type']==='application/json')
 let s='';for await(let t of req){s+=t;check(s.length<2048)}
 res.end(JSON.stringify(action(JSON.parse(s))))
 }catch(e){res.end(JSON.stringify({error:e.message}))}
}).listen(port,'0.0.0.0',()=>{console.log('http://localhost:'+port);for(let x of Object.values(require('os').networkInterfaces()).flat())if(!x.internal&&x.family=='IPv4')console.log('Wi-Fi: http://'+x.address+':'+port)})





