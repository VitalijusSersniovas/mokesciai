const test=require("node:test");
const assert=require("node:assert/strict");
const vm=require("node:vm");
const fs=require("node:fs");
const path=require("node:path");
const read=name=>fs.readFileSync(path.join(__dirname,"..","docs",name),"utf8");
const origin="https://vitalijussersniovas.github.io";

function harness(options={}) {
  const calls=[],events={},time=new Set();
  const node=()=>({children:[],listeners:{},isConnected:true,append(...x){this.children.push(...x);},
    after(x){this.prompt=x;},closest(){return dialog;},remove(){this.isConnected=false;},
    addEventListener(name,fn){this.listeners[name]=fn;},setAttribute(){},click(){this.listeners.click();}});
  const dialog=node(),anchor=node();
  dialog.open=true;
  const context={navigator:{},location:{origin},document:{createElement:node,addEventListener:(k,fn)=>events[k]=fn},
    addEventListener:(k,fn)=>events[k]=fn,
    setTimeout:fn=>{time.add(fn);return fn;},clearTimeout:fn=>time.delete(fn),
    fetch:async(url,params)=>calls.push({url,...params}),...options};
  vm.runInNewContext(read("statistics.js"),context);
  return {context,calls,events,anchor,dialog,tick:()=>[...time].forEach(fn=>fn()),stats:context.taxStats,
    sent:()=>calls.map(c=>c.body)};
}

test("no page load, invalid edit, duplicate action or financial fields in analytics",()=>{
  const {stats,calls,tick,events,sent}=harness();
  stats.calculation(true);stats.calculation(false);tick();
  assert.equal(calls.length,0);
  stats.calculation(true);stats.calculation(true);tick();
  stats.calculation(true);stats.finish();events.pagehide();
  stats.basket();stats.basket();
  assert.deepEqual(sent(),["calculation","basket"]);
  for(const req of calls) {
    assert.equal(req.method,"POST");
    assert.equal(req.url,"https://mokesciu-kortele.artfulhippo5.chatgpt.site/metrics/event");
    assert.equal(req.credentials,"omit");assert.equal(req.referrerPolicy,"no-referrer");
    assert.equal(req.keepalive,true);assert.equal(req.redirect,"error");
    assert.equal(req.headers,undefined);
  }
  assert.doesNotMatch(read("statistics.js"),/localStorage|sessionStorage|document\.cookie|\.href|\.value|\.search|\.hash/);
});

test("only a positive answer after an action confirms one share, channels overlap",()=>{
  const {stats,anchor,dialog,sent}=harness();
  stats.ask(anchor);anchor.prompt.children[2].click();
  assert.deepEqual(sent(),["started"]);
  stats.ask(anchor);const abandoned=anchor.prompt;dialog.listeners.close();abandoned.children[1].click();
  assert.deepEqual(sent(),["started"]);
  stats.ask(anchor,true);
  assert.deepEqual(sent(),["started","native"]);
  anchor.prompt.children[1].click();
  stats.ask(anchor,true);
  assert.deepEqual(sent(),["started","native","shared"]);
  assert.equal(anchor.prompt.isConnected,false);
});

test("DNT, GPC, local preview, missing analytics and offline conditions do not affect calculations",()=>{
  for (const navigator of [{doNotTrack:"1"},{globalPrivacyControl:true}])
    assert.equal(harness({navigator}).stats,undefined);
  const local=harness({location:{origin:"http://localhost:3000"}});
  local.stats.basket();local.stats.ask(local.anchor);
  assert.deepEqual(local.sent(),[]);
  for(const fetch of [undefined,()=>Promise.reject(Error("offline"))]) {
    const {stats,events}=harness({fetch});
    stats.calculation(true);events.pagehide();stats.basket();
  }
});

test("trusted form edits with an actual result count, unlike the default example or unused fields",()=>{
  const calc=read("calculator.js");
  const source=calc.slice(calc.indexOf("const lastText ="),calc.indexOf("function readChildMonths"));
  const email={tagName:"INPUT",type:"text",value:"1"};
  const flags=[];
  const base={wageInput:{},element:()=>({}),calculateResult:()=>true,taxStats:{calculation:x=>flags.push(x)}};
  for(const [result,expected] of [
    [{mode:"wages",gross:2000,example:true},false],
    [{mode:"wages",gross:2000,example:true,purchases:[{price:12100}]},true],
    [{mode:"wages",gross:2000,example:false},true],
    [{mode:"paid",tax:0,psd:500},true],
    [{mode:"self",gross:100},true],
    [{mode:"none",purchases:[{price:0,vat:0}]},false],
    [{mode:"dividends",gross:10},true],
    [{mode:"pension",pensionIncome:10},true],
  ]) {
    const update=vm.runInNewContext(source+"\nupdateFromForm",{...base,exampleIncome:true,result:{purchases:[],...result}});
    update({target:email,type:"input",isTrusted:false});assert.equal(flags.length,0);
    update({target:email,type:"input",isTrusted:true});assert.deepEqual(flags.splice(0),[expected]);
  }
});

test("only result actions can ask for confirmation, and native sharing must resolve first",async()=>{
  const elements=new Map();
  const node=()=>({listeners:{},addEventListener(k,f){this.listeners[k]=f;},before(){},append(){},style:{},
    replaceChildren(){},removeAttribute(){},select(){},focus(){}});
  function get(id){if(!elements.has(id))elements.set(id,node());return elements.get(id);}
  const {stats,sent,anchor}=harness();
  const context={document:{querySelector:()=>({href:origin+"/mokesciai/"}),getElementById:get,createElement:node},
    URL,navigator:{clipboard:{writeText:async()=>{}},share:async()=>{throw {name:"AbortError"};}},
    taxStats:{...stats,ask:(_,native)=>stats.ask(anchor,native)},productCardOrigin:"https://preview.test",money:String};
  const link=vm.runInNewContext(read("sharing.js")+"\ninstallPublicLinkSharing()",context);
  link.render("link",{});
  get("facebook-share").listeners.click();
  await get("copy-site-link").listeners.click();
  assert.deepEqual(sent(),[]);
  link.render("summary",{scope:"t",income:111,employer:0,buying:22,total:133});
  await get("native-preview").listeners.click();
  assert.deepEqual(sent(),[]);
  get("facebook-share").listeners.click();
  assert.deepEqual(sent(),["started"]);
  context.navigator.share=async()=>{};
  await get("native-preview").listeners.click();
  assert.deepEqual(sent(),["started","native"]);
  anchor.prompt.children[1].click();
  assert.deepEqual(sent(),["started","native","shared"]);
});
