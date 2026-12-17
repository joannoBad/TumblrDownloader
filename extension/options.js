const get = id => document.getElementById(id);
function append(parent,node={name:"",tag:"",children:[]}) {
  const block = document.createElement("div");
  block.innerHTML = '<div class="row"><input placeholder="Имя папки" aria-label="Имя папки"><input placeholder="#тег" aria-label="Тег"><button>+ Подпапка</button><button title="Удалить правило">×</button></div><div class="branch"></div>';
  const [name,tag,add,remove] = block.firstChild.children;
  name.value=node.name;
  tag.value=node.tag;
  add.onclick=()=>append(block.lastChild);
  remove.onclick=()=>{
    if (!block.lastChild.children.length || confirm("Удалить правило со всеми дочерними правилами?")) block.remove();
  };
  parent.append(block);
  node.children.forEach(child=>append(block.lastChild,child));
}
function read(parent,seen) {
  return [...parent.children].map(block=>{
    const [a,b]=block.firstChild.children;
    const tag=cleanTag(b.value);
    const name=a.value.trim() || folderName(tag);
    if ((!a.value.trim() && !tag) || name!==folderName(name)) throw Error("Проверьте имя папки " + a.value);
    if (tag && seen.has(tagKey(tag))) throw Error("Повтор тега #" + tag);
    if (tag) seen.add(tagKey(tag));
    return {name,tag,children:read(block.lastChild,seen)};
  });
}
async function init() {
  const {root,tree}=await loadSettings();
  get("root").value=root;
  tree.forEach(n=>append(get("tree"),n));
  get("add").onclick=()=>append(get("tree"));
  get("save").onclick=async()=>{
    try {
      let root=get("root").value.trim().replaceAll("/","\\");
      if (/^[a-z]:$/i.test(root)) root+="\\";
      if (root && (!/^[a-z]:\\/i.test(root) || root.slice(3).split("\\").some(x=>x && x!==folderName(x))))
        throw Error("Укажите полный путь, например D:\\Saved Materials");
      await browser.storage.local.set({root,rootVersion:1,tree:read(get("tree"),new Set())});
      get("root").value=root;
      get("result").textContent="Настройки сохранены";
    } catch(e) { get("result").textContent=e.message; }
  };
  try {
    if ((await browser.runtime.sendNativeMessage(host,{action:"ping"})).ok) {
      get("status").textContent="Помощник Windows подключён";
      return;
    }
  } catch {}
  get("status").textContent="Помощник недоступен. До подключения файлы будут сохраняться в Загрузки\\Tumblr.";
}
init();
