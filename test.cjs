const vm = require("node:vm"), fs = require("node:fs"), assert = require("node:assert/strict");
let click, handler, receive, menu;
const downloads = [];
const context = vm.createContext({
  URL, console, clearTimeout, setTimeout:()=>0,
  document:{baseURI:"https://www.tumblr.com/",createElement:()=>({style:{},setAttribute(){},remove(){}}),body:{append(){}}},

  browser:{
    menus:{create:opts=>menu=opts,onClicked:{addListener:fn=>click=fn},
      getTargetElement:id=>id===42?{closest:()=>post}:null},
    tabs:{sendMessage:(tab,msg,opts)=>receive(msg)},
    runtime:{onMessage:{addListener:fn=>{if(handler) receive=fn; else handler=fn;}},sendMessage:m=>handler(m,{url:"https://www.tumblr.com/"})},
    downloads:{download:async opts=>downloads.push(opts)}}
});
for (const name of ["background","post"]) vm.runInContext(fs.readFileSync("extension/"+name+".js","utf8"),context);
const element = (tag,props)=>({dataset:{},matches:t=>tag===t,closest:()=>null,getAttribute:()=>null,querySelectorAll:()=>[],hasAttribute:()=>false,...props});
const base="https://64.media.tumblr.com/abc/def/";
const post={dataset:{postId:"123456789"},querySelector:()=>null,contains:()=>false,querySelectorAll:()=>[
  element("img",{srcset:base+"s100x100/a.jpg 100w, "+base+"s1280x1280/b.jpg 1280w"}),
  element("img",{currentSrc:base+"s100x100/a.jpg"}),
  element("video",{currentSrc:"blob:test",querySelectorAll:()=>[{src:base+"movie.mp4"}]}),
  element("audio",{currentSrc:base+"music.mp3"}),
  element("a",{pathname:"/file.zip",href:base+"file.zip?token=xyz"}),
  element("a",{pathname:"/page"})
]};
(async()=>{
 assert.ok(menu.contexts.includes("image"));
 assert.equal(menu.title,"Скачать пост Tumblr");
 const event={menuItemId:menu.id,targetElementId:42};
 await click({...event,menuItemId:"other"},{id:1});
 await click({...event,targetElementId:99},{id:1});
 assert.equal(downloads.length,0);
 await click(event,{id:1});
 assert.deepEqual(downloads.map(d=>d.filename),["001_b.jpg","002_movie.mp4","003_music.mp3","004_file.zip"].map(f=>"Tumblr/123456789/"+f));
 assert.ok(downloads[3].url.endsWith("?token=xyz"));
 console.log("OK");
})();

