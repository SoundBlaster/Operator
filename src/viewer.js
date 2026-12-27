"use strict"
const el=s=>document.querySelector(s), all=s=>Array.from(document.querySelectorAll(s))
const sheets=all('.sheet'), viewer=el('#viewer'), zoom=el('#viewer img'), stage=el('#viewer section')
const stats=el('#stats'), input=el('#find'), stream=el('#stream'), list=el('#matches')
let at=0, chosen=6, matches=[]
const fullTitle=document.title
el('#cover').src=all('.run img').at(-1).src
function switchTo(){
 const current=sheets.findIndex(x=>x.id===location.hash.slice(1))
 at=Math.max(0,current)
 if(viewer.open) viewer.close()
 sheets.forEach((s,i)=>s.classList.toggle('on',i===at))
 all('.top nav a').forEach(a=>{
   if(a.hash==='#'+sheets[at].id) a.setAttribute('aria-current','page')
   else a.removeAttribute('aria-current')
 })
 for(const [id,step] of [['#prev',-1],['#next',1]]){
   const a=el(id), page=sheets[at+step]
   a.hidden=!page
   if(!page)continue
   a.href='#'+page.id
   a.textContent=step>0?page.dataset.title+'  →':'←  '+page.dataset.title
 }
 document.title=guideName+' · '+sheets[at].dataset.title
 sheets[at].tabIndex=-1
 sheets[at].focus({preventScroll:true})
 if(sheets[at].id==='concept') render()
 window.scrollTo(0,0)
}
function go(n){
 if(sheets[at+n]) location.hash=sheets[at+n].id
}
function toggleZoom(){
 stage.classList.toggle('native')
 el('#scale').textContent=stage.classList.contains('native')?'Вписать':'1:1'
}
for(const button of all('.zoom')){
 button.onclick=()=>{
   const img=button.querySelector('img')
   zoom.src=img.src;zoom.alt=img.alt
   el('#viewer span').textContent=img.alt
   stage.classList.remove('native')
   el('#scale').textContent='1:1'
   viewer.showModal()
   el('#close').focus()
 }
}
el('#close').onclick=()=>viewer.close()
el('#scale').onclick=toggleZoom
zoom.onclick=toggleZoom
viewer.onclick=ev=>{if(ev.target===viewer) viewer.close()}
el('#print').onclick=()=>window.print()
function key(e){
 if(e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || viewer.open || e.target===input) return
 if(e.key==='Escape' && sheets[at].id==='concept' && el('#inspector').contains(e.target)){
    toggle(false)
 }else if(e.key==='Escape')location.hash="start"
 else if(e.key==='ArrowRight')go(1)
 else if(e.key==='ArrowLeft')go(-1)
 else return
 e.preventDefault()
}
function toggle(state){
 el('.terminal').classList.toggle('closed',!state)
 el('#toggle').setAttribute('aria-expanded',state)
 el('#toggle').textContent=state?'Скрыть инспектор':'Показать инспектор'
 if(!state){input.value='';reset()}
 render()
 if(state) { input.focus();input.select() } else {el('#toggle').focus()}
}
if(input) el('#toggle').onclick=()=>toggle(el('.terminal').classList.contains('closed'))
function text(parent,value,term){
 const lower=value.toLowerCase()
 let p=0, index
 while(term && (index=lower.indexOf(term,p))!==-1){
   parent.append(value.slice(p,index))
   const m=document.createElement('mark')
   m.textContent=value.slice(index,index+term.length)
   parent.append(m)
   p=index+term.length
 }
 parent.append(value.slice(p))
}
function number(idx){return String(idx+1).padStart(3,'0')}

let cursor=0, follow=false, following=null, activeMatch='инерция'
// A direct selection outside the search results is still a valid quote.
const picked=()=>follow?following:cursor<0?{index:chosen}:matches[cursor]
function updateFocus() {
 const hit=picked()
 Array.from(list.children).forEach((row,i)=>row.setAttribute('aria-pressed',follow ? i===matches.length : i===cursor))
 stats.textContent=!input.value.trim()?(cursor+1)+' из 16':!matches.length?'Совпадений нет':(cursor+1)+' из '+matches.length
 el('#before').disabled=el('#after').disabled=!matches.length || (matches.length===1 && !follow && cursor>=0)
 el('#quote').disabled=!hit
 el('#copied').textContent=''
 el('#position').textContent=hit?'№ '+number(hit.index)+' · '+messages[hit.index].role+' · '+messages[hit.index].time:'Нет выбранной реплики'
 const target=list.children[follow?matches.length:cursor]
 if(target && (target.offsetTop<list.scrollTop || target.offsetTop+target.offsetHeight>list.scrollTop+list.clientHeight)) list.scrollTop=target.offsetTop
}
function read() {
 stream.replaceChildren()
 for(const [i,m] of messages.entries()){
   const row=document.createElement('button')
   const tag=document.createElement('strong')
   tag.textContent=number(i)+'   '+m.role+'  /  '+m.time
   tag.className=m.role==='Вы'?'user':'assistant'
   row.append(tag)
   text(row,m.text,i===chosen && activeMatch?activeMatch:'послесвечение')
   row.classList.toggle('picked',i===chosen)
   row.onclick=()=>{
      chosen=i;activeMatch=''
      follow=following?.index===i
      cursor=follow?0:matches.findIndex(hit=>hit.index===i)
      updateFocus()
      read()
   }
   stream.append(row)
 }
 const current=stream.children[chosen]
 if(current)stream.scrollTop=current.offsetTop
}
function visit() {
 const hit=picked()
 if(!hit)return
 chosen=hit.index
 activeMatch=follow || cursor<0?'':input.value.trim().toLowerCase()
 read()
}
function render() {
 read()
 search()
}
function reset(){
 const term=input.value.trim().toLowerCase()
 matches=[];follow=false;following=null
 messages.forEach((m,index)=>{
    if(!term){matches.push({index,offset:0});return}
    const lower=m.text.toLowerCase()
    for(let pos=0;(pos=lower.indexOf(term,pos))>=0;pos+=term.length)matches.push({index,offset:pos})
 })
 cursor=term?0:chosen
 if(term && matches.length===1 && matches[0].index+1<messages.length)following={index:matches[0].index+1,offset:0}
}
function search(){
 reset()
 const term=input.value.trim().toLowerCase()
 list.replaceChildren()
 const rows=following?[...matches,following]:matches
 for(const [n,hit] of rows.entries()) {
   const next=n===matches.length
   const m=messages[hit.index]
   const row=document.createElement('button'),label=document.createElement('span')
   label.textContent='№ '+number(hit.index)+'  /  '+m.role+(next?'    СЛЕДОМ ⌥↓':'    '+m.time)
   row.append(label)
   if(next || !term)row.append(m.text)
   else {
      const start=Math.max(0,hit.offset-26),end=hit.offset+term.length+48
      const mark=document.createElement('mark')
      mark.textContent=m.text.slice(hit.offset,hit.offset+term.length)
      row.append((start?'…':'')+m.text.slice(start,hit.offset),mark,m.text.slice(hit.offset+term.length,end)+(end<m.text.length?'…':''))
   }
   row.onclick=()=>{follow=next;cursor=next?0:n;updateFocus();visit()}
   list.append(row)
 }
 updateFocus()
}
function move(d){
 if(!matches.length)return
 cursor=cursor<0?(d>0?0:matches.length-1):(cursor+d+matches.length)%matches.length
 follow=false
 updateFocus()
}
if(input){
el('#before').onclick=()=>move(-1)
el('#after').onclick=()=>move(1)
input.oninput=search
input.onkeydown=e=>{
 if(e.key==='Escape')toggle(false)
 else if(e.key==='ArrowDown' && e.altKey && following){follow=true;updateFocus();visit()}
 else if(e.key==='ArrowUp' || e.key==='ArrowDown')move(e.key==='ArrowUp'?-1:1)
 else if(e.key==='Enter')visit()
 else return
 e.preventDefault()
}
for(const button of all('.sample'))button.onclick=()=>{input.value=button.dataset.word;toggle(true)}
el('#quote').onclick=async()=>{
 const hit=picked()
 if(!hit)return
 const m=messages[hit.index]
 const cite='Прокрутка журнала · № '+number(hit.index)+' · '+m.role+' · 25.12.2026, '+m.time+' (учебная беседа)\n\n> '+m.text+'\n\nhttps://chatgpt.com/c/'+m.cid+'\nmessage_id: '+m.mid
 try{await navigator.clipboard.writeText(cite);el('#copied').textContent='Цитата скопирована'}
 catch{window.prompt('Скопируйте цитату вручную',cite)}
}
el('#beam').onclick=()=>{
 zoom.src=beamSource
 zoom.alt='Один проход луча по рамке инспектора при открытии · замедлено в 4 раза'
 el('#viewer span').textContent=zoom.alt
 stage.classList.remove('native')
 el('#scale').textContent='1:1'
 viewer.showModal()
 el('#close').focus()
}
}
viewer.addEventListener('close',()=>zoom.removeAttribute('src'))
window.addEventListener('hashchange',switchTo)
window.addEventListener('keydown',key)
window.addEventListener('beforeprint',()=>{document.title=fullTitle})
window.addEventListener('afterprint',()=>{document.title=guideName+' · '+sheets[at].dataset.title})
if('scrollRestoration' in history)history.scrollRestoration='manual'
switchTo()
