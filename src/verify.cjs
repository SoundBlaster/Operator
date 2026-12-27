const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require("node:fs"),path=require('node:path')
const {pathToFileURL}=require('node:url')

async function render({html,pdf,browserName,verify,trainer,scenarios}){
 const channel=browserName || (fs.existsSync(chromium.executablePath())?'chromium':'chrome')
 const browser=await chromium.launch({channel:channel==='chrome'?'chrome':undefined,headless:true})
 try{
 const page=await browser.newPage({viewport:{width:1440,height:900},locale:'ru-RU'})
 page.setDefaultTimeout(3500)
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('request',r=>{if(!/^(file|data|about):/.test(r.url()))errors.push(r.url())})
 await page.route(/^https?:/,route=>route.abort())
 await page.goto(pathToFileURL(html).href)
 const at=async(name)=>{await page.waitForSelector('#'+name+'.on',{state:'visible'});await page.evaluate(()=>document.fonts.ready)}
 await at('start')
 const images=page.locator("figure img")
 assert.equal(await images.count(),scenarios.length+1)
 assert.ok(await images.evaluateAll(imgs=>imgs.every(x=>x.complete && x.naturalWidth>0)), 'Broken image')
 if(verify){
 const last=scenarios.at(-1)
 const selected=scenarios[3] || scenarios[0]
 await page.click('.fast a')
 await at(last)
 if(trainer){
 await page.click('#beam')
 assert.ok(await page.isVisible('dialog'))
 await page.waitForFunction(()=>document.querySelector('#viewer img').naturalWidth>0)
 await page.keyboard.press('Escape')
 }
 await page.keyboard.press('Escape')
 await at('start')
 await page.click(`.contents a[href="#${selected}"]`)
 await at(selected)
 await page.click('#'+selected+' .zoom')
 assert.ok(await page.isVisible('dialog'))
 await page.click('#scale')
 assert.ok(await page.isVisible('dialog section.native'))
 await page.keyboard.press('Escape')
 assert.ok(!(await page.isVisible('dialog')))
 await page.keyboard.press('ArrowRight')
 await at(scenarios[scenarios.indexOf(selected)+1] || (trainer?'concept':'demo'))
 await page.keyboard.press('ArrowLeft')
 await at(selected)
 await page.keyboard.press('Escape')
 await at('start')
 if(trainer){
 await page.click('nav a[href="#concept"]')
 await at("concept")
 const check=async(s,t)=>assert.ok((await page.locator(s).innerText()).includes(t),s+' '+await page.locator(s).innerText()+" expected "+t)
 await check('#position','007')
 await check('#stats','1 ИЗ 1')
 await page.fill('#find','даты')
 console.log('matches for даты:',await page.innerText('#stats'))
 await check('#stats','1 ИЗ 2')
 await check('#position','005')
 await page.keyboard.press("ArrowDown")
 await check('#position','010')
 await check('#stream .picked strong','007')
 await page.keyboard.press('Enter')
 await check('#stream .picked strong','010')
 await page.keyboard.press('Escape')
 assert.ok(!(await page.isVisible('#inspector')))
 await page.click('#toggle')
 await check('#position','010')
 await page.fill('#find','абракадабра')
 await check('#stats','СОВПАДЕНИЙ НЕТ')
 await page.click('[data-word="след"]')
 console.log('matches for след:',await page.innerText('#stats'))
 await page.locator('#matches button').last().click()
 await check('.frozen .picked','Прокрутка журнала')
 await check('.terminal header','ПОСЛЕСВЕЧЕНИЕ')
 await page.fill('#find','инерция')
 await page.keyboard.press('Enter')
 await check('#stream .picked strong','007')
 await page.keyboard.press('Alt+ArrowDown')
 await check('#stream .picked strong','008')
 await check('#position','008')
 await page.evaluate(()=>{Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>window.cited=text}})})
 for(const n of [7, 8, 9]){
   await page.locator('#stream button').nth(n-1).click()
   await check('#position',String(n).padStart(3,'0'))
   await page.click('#quote')
   const citation=await page.evaluate(()=>window.cited)
   const message=await page.evaluate(i=>messages[i],n-1)
   assert.ok(citation.includes('> '+message.text))
   assert.ok(citation.endsWith('message_id: '+message.mid))
 }
 await page.locator('#stream button').nth(7).click()
 await page.click('#quote')
 assert.match(await page.evaluate(()=>window.cited),/008 · ChatGPT[\s\S]*> Убираем след[\s\S]*message_id:/)
 }
 }
 await page.goto(pathToFileURL(html).href+'#'+(trainer?'concept':'start'))
 await page.reload()
 await at(trainer?'concept':'start')
 if(pdf){
 await page.emulateMedia({media:'print'})
 if(trainer) await page.evaluate(()=>{document.querySelector('#stream').scrollTop=document.querySelector('#stream').children[6].offsetTop})
 await page.pdf({path:pdf,preferCSSPageSize:true,printBackground:true,outline:true,tagged:true})
 await page.emulateMedia({media:'screen'})
 }
 if(verify){
 for (const width of [1440,1200,1024,390]){
  await page.setViewportSize({width,height:width<420?844:900})
  const sizes=[]
  for(const id of ['start',...scenarios,...(trainer?['concept']:[]),'demo']){
   await page.evaluate(id=>{location.hash=id},id)
   await at(id)
   let [w,h]=await page.evaluate(()=>[document.documentElement.scrollWidth,document.documentElement.scrollHeight])
   sizes.push({id,w,h})
  }
  console.log(width,'heights',sizes.map(x=>x.h).join(' '),'overflow',sizes.filter(x=>x.w>width))
  assert.ok(sizes.every(x=>x.w<=width))
 }
 }
 assert.deepEqual(errors,[])
 console.log('OK, offline, no JS errors')
 }finally{await browser.close()}
}
module.exports={render}
