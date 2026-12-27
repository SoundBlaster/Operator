const fs=require("node:fs"), path=require("node:path")
const {marked}=require('marked')
const read=file=>fs.readFileSync(file,'utf8'), here=file=>read(path.join(__dirname,file))
const uri=(file,mime='image/png')=>'data:'+mime+';base64,'+fs.readFileSync(file).toString('base64')
const pad=i=>String(i).padStart(2,'0')

const escape=value=>String(value).replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const script=value=>JSON.stringify(value).replace(/</g,'\\u003c')

function compose(project){
 const config=JSON.parse(read(path.join(project,'guide.json')))
 if(!/^[a-zA-Z0-9][a-zA-Z0-9 _.-]*$/.test(config.name)) throw Error('Invalid guide.json name')
 const {name,title,intro,platform,version,date,disclaimer}=Object.fromEntries(
   ['name','title','intro','platform','version','date','disclaimer'].map(key=>{
     if(typeof config[key]!=='string' || !config[key].trim()) throw Error('Missing guide.json field: '+key)
     return [key,escape(config[key])]
   }))
 const docs=fs.realpathSync(path.join(project,'Docs'))
 function asset(src){
   const file=fs.realpathSync(path.resolve(docs,src))
   if(!file.startsWith(docs+path.sep)) throw Error('Expected a local file inside Docs: '+src)
   return file
 }
 const sections=read(asset('Runbook.md')).replaceAll('\r\n','\n').split(/^<a id="(\w+)"><\/a>\n## /m)
 const lead=marked.parse(sections.shift())
 const first=lead.match(/<p><strong>.*?<\/p>/s)?.[0] || lead.match(/<p>.*?<\/p>/s)?.[0] || ''
 const pages=[]
 while(sections.length){
   const id=sections.shift(),content=sections.shift().trim()
   const [heading,...lines]=content.split('\n')
   const expected='s'+pad(pages.length+1)
   if(id!==expected && !(id==='demo' && !sections.length)) throw Error('Expected '+expected+' or final demo, found '+id)
   pages.push({id,title:escape(heading.replace(/^\d+\. /,'')),body:lines.join('\n').trim()})
 }
 const practice=pages.pop()
 if(practice?.id!=='demo' || !pages.length) throw Error('Expected scenarios followed by a demo section in Docs/Runbook.md')
 const guide=pages
 if(!Array.isArray(config.tags) || config.tags.length!==guide.length) throw Error('Provide one tag per scenario in guide.json')
 const last=guide.at(-1)
 const trainer=config.trainer==='bunker'
 if(config.trainer && !trainer) throw Error('Unknown trainer: '+config.trainer)
 const total=guide.length+2
 const counter=(no,label)=>`<header class="eyebrow"><span>${label}</span><span>${pad(no)} / ${total}</span></header>`
 const category=new Intl.PluralRules('ru').select(guide.length)
 const count=guide.length+' '+({one:'сценарий',few:'сценария'}[category] || 'сценариев')
const logo=`<span class="logo"><i></i><b>${name}</b></span>`
const toc=guide.map(({id,title},i)=>`<a href="#${id}"><span>${pad(i+1)}</span>${title}</a>`).join("")
const tocText=`<div class="contents">${toc}</div>`
const items=guide.map(({id,title,body},i)=>{
 const images=[...body.matchAll(/!\[([^\]]+)\]\(([^)]+)\)/g)]
 if(images.length!==1) throw Error('Expected one screenshot in '+id)
 const [image,caption,src]=images[0]
 const alt=escape(caption)
 const [copy,note]=body.split(image)
 const tag=escape(config.tags[i])
 const mime={'.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp'}[path.extname(src).toLowerCase()]
 if(!mime) throw Error('Unsupported screenshot format: '+src)
 if(id===last.id) last.alt=alt
 return `<article id="${id}" class="sheet run" data-title="${title}">
 ${counter(i+2,name+" &nbsp; / &nbsp; "+tag)}
 <div class="spread"><div class="copy">
 <p class="category">${tag} &nbsp; / &nbsp; ${pad(i+1)} из ${guide.length}</p><h1><span class="print">${pad(i+1)} · </span>${title}</h1>
 ${marked.parse(copy).replace('<p><strong>Результат.</strong>','<p class="result"><strong>Результат</strong>')}
 </div>
 <figure><button type="button" class="zoom" aria-label="Увеличить снимок. ${alt}"><img id="img-${id}" src="${uri(asset(src),mime)}" alt="${alt}"></button>
 <figcaption><span>${alt}</span><span class="expand">⤢ &nbsp;Увеличить</span></figcaption></figure>
 <div class="note">${marked.parse(note)}${trainer && id===last.id?'<p class="screen lab-links"><a href="#concept">Попробовать в тренажёре →</a><button id="beam" type="button">Посмотреть проход луча · замедлено в 4 раза</button></p>':""}</div></div>
 </article>`
}).join("")
const data=trainer?JSON.parse(read(path.join(project,'trainer.json'))):null
const messages=trainer?data.messages.map(m=>({...m,cid:data.cid})):[]
const demoColumn=trainer?data.titles.map((title,i)=>`<div class="static-row ${i===1?'picked':''}"><span>${pad(i+1)}</span><div>${escape(title)}<small>${i===3?'Лаборатория':'Терминал'}</small></div></div>`).join(""):''
const concept=trainer?`<article id="concept" class="sheet lab" data-title="Тренажёр инспектора">

 <h1>Тренажёр инспектора <span class="badge">Учебная беседа</span></h1>
 <div class="screen lead">Попробуйте ввести <button class="sample" data-word="даты">даты</button> или <button class="sample" data-word="след">след</button> в поле «В этой беседе». Стрелками выберите совпадение. Нажмите Enter для перехода. <a href="#${last.id}">Инструкция и снимок ${name} →</a></div>

 <div class="terminal">
 <header><span>По всему архиву &nbsp; / &nbsp; <b>послесвечение</b></span><button type="button" id="toggle" aria-expanded="true" aria-controls="inspector">Скрыть инспектор</button></header>
 <div class="columns">
 <div class="frozen"><div class="strip">Результаты <span>04</span></div>${demoColumn}<p>Для примера выбрана вторая беседа.</p></div>
 <div class="transcript"><div class="strip">Прокрутка журнала <span>16 сообщ.</span></div>
 <div id="stream" tabindex="0" aria-label="Сообщения вымышленной беседы"></div></div>
 <div id="inspector"><div class="strip">Инспектор <span>#${escape(data.cid).slice(-8).toUpperCase()}</span></div>
 <div class="fields"><div>Терминал &nbsp; / &nbsp; 25.12.26</div>
 <div id="position"></div></div>
 <label for="find">В этой беседе</label>
 <input id="find" type="search" aria-controls="matches" autocomplete="off" value="инерция" placeholder="Введите слово" spellcheck="false">
 <div class="match-bar"><span aria-live="polite" id="stats"></span><button id="before" aria-label="Предыдущее совпадение">↑</button><button id="after" aria-label="Следующее совпадение">↓</button></div>
 <div id="matches"></div>
 <button type="button" id="quote">Скопировать цитату</button><div id="copied" role="status"></div>
 </div></div>
 </div>
 <p class="screen hint">Здесь доступны только 16 вымышленных сообщений. В поле поиска нажмите ⌥↓ для перехода к ответу под единственным совпадением. Esc скроет панель.</p>
 <p class="print">В интерактивной версии руководства можно проверить локальный поиск по 16 учебным сообщениям и скопировать цитату с реквизитами беседы.</p>
 </article>`:''
const practiceHTML=marked.parse(practice.body).replace('<a href="demo.py">','<span class="print">demo.py</span><a class="screen" download="demo.py" href="'+(practice.body.includes('](demo.py)')?uri(asset('demo.py'),'text/plain'):'')+'">')
const demo=`<article id="demo" class="sheet demo" data-title="${trainer?'Учебный архив':'Практика'}">
 ${counter(total,name+" &nbsp; / &nbsp; Практика")}
 <div class="practice"><p class="category">${platform.split(" ")[0]} &nbsp; / &nbsp; Практика</p>
 <h1>${practice.title}</h1>
 ${practiceHTML}
 <p class="screen"><a class="major" href="#s01">Открыть первый сценарий →</a></p></div>
 </article>`
const start=`<article id="start" class="sheet start" data-title="Сценарии">
 ${counter(1,[name,platform,version].join(" &nbsp; / &nbsp; "))}
 <div class="start-wrap"><div class="overview">
 <p class="category">Руководство &nbsp; / &nbsp; ${count}</p><h1>${title}</h1>
 <p class="intro">${intro}</p>
 ${tocText}</div>
 <div class="hero"><figure><button class="zoom" aria-label="Увеличить снимок. ${last.alt}"><img id="cover" alt="${last.alt}"></button></figure>
 <div class="fast">${first}<a class="major" href="#${last.id}">${trainer?'К инспектору':last.title} →</a></div>
 </div></div>
 <footer class="disclaimer">${[name+" "+version,platform,date].join(" &nbsp; / &nbsp; ")} &nbsp; · &nbsp; ${disclaimer}</footer>
 <div class="print endlinks"><a href="#${last.id}">Стр. ${total-1} &nbsp; ${escape(config.tags.at(-1))}</a><a href="#demo">Стр. ${total} &nbsp; ${practice.title}</a></div>
 </article>`
const html=`<!doctype html><html lang="ru"><head><meta charset="utf-8">
 <meta name="viewport" content="width=device-width, initial-scale=1">
 <meta name="color-scheme" content="dark">
 <title>${name} · ${title}</title><style>${here('style.css')}</style></head><body>
 <header class="top"><div class="bar"><a href="#start" aria-label="${name}. Сценарии">${logo}</a>
 <nav aria-label="Разделы"><a href="#start">Сценарии</a>${trainer?'<a href="#concept">Тренажёр</a>':''}<a href="#demo">${trainer?'Учебный архив':'Практика'}</a></nav>
 <button type="button" id="print">Печать</button></div></header>
 <main>${start}${items}${concept}${demo}</main>
 <footer class="bottom"><div class="bar"><a id="prev"></a><span class="arrows">← &nbsp; → &nbsp; Листать &nbsp; &nbsp; Esc &nbsp; К оглавлению</span><a id="next"></a></div></footer>
 <dialog aria-label="Снимок интерфейса" id="viewer"><div><span></span><button type="button" id="scale">1:1</button><button type="button" id="close">Закрыть <kbd>Esc</kbd></button></div><section tabindex="0"><img alt=""></section></dialog>
 <script>const guideName=${script(config.name)};
 const beamSource='${trainer?uri(path.join(project,'beam.gif'),'image/gif'):''}';
 const messages=${script(messages)};
 ${here('viewer.js')}</script></body></html>`
 return {html,name,trainer,scenarios:guide.map(page=>page.id)}
}
module.exports={compose}
