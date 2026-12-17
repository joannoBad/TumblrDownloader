const defaultRoot = "D:\\Saved Materials";
const host = "local.tumblr_downloader";
const cleanTag = s => s.normalize("NFC").trim().replace(/^#+/, "").trim();
const tagKey = s => cleanTag(s).toLowerCase();
function folderName(s) {
  const name = s.replace(/[<>:"/\\|?*\x00-\x1f]/g,"_").trim().slice(0,90).replace(/[. ]+$/,"");
  return /^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(name) ? "_"+name : name || "Без тега";
}
function pageTag(raw) {
  try {
    const url = new URL(raw);
    const match = url.pathname.match(/^\/(?:tagged|search)\/([^/]+)/i);
    if (match) return cleanTag(decodeURIComponent(match[1].replace(/\+/g," ")));
  } catch {}
  return "";
}
function route(tree, page, tags) {
  const rules = new Map();
  function visit(nodes, path) {
    for (const n of nodes) {
      const next = [...path,folderName(n.name.trim())];
      if (n.tag) rules.set(tagKey(n.tag),next);
      visit(n.children,next);
    }
  }
  visit(tree,[]);
  const tag = page || tags.find(t => rules.has(tagKey(t))) || tags[0] || "Без тега";
  return rules.get(tagKey(tag)) || [folderName(cleanTag(tag))];
}

async function loadSettings() {
  const settings = await browser.storage.local.get({root:defaultRoot,tree:[],rootVersion:0});
  if (!settings.rootVersion) {
    if (/^d:[\\/]*$/i.test(settings.root)) settings.root = defaultRoot;
    await browser.storage.local.set({root:settings.root,rootVersion:1});
  }
  return settings;
}
