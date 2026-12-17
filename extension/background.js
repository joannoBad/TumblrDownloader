const menuId = "download-tumblr-post";
browser.menus.create({
  id: menuId,
  title: "Скачать пост Tumblr",
  contexts: ["page", "selection", "link", "image", "video", "audio", "frame"],
  documentUrlPatterns: ["https://*.tumblr.com/*"]
});

browser.menus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId !== menuId) return;
  try {
    await browser.tabs.sendMessage(tab.id, {
      action: "downloadTargetPost",
      targetId: info.targetElementId
    }, {frameId: info.frameId ?? 0});
  } catch (error) {
    console.warn("Tumblr menu", error.message);
  }
});

async function completed(id) {
  while (true) {
    const [item] = await browser.downloads.search({id});
    if (!item || item.state === "interrupted") throw new Error("Загрузка прервана");
    if (item.state === "complete") return item.filename;
    await new Promise(resolve => setTimeout(resolve, 400));
  }
}

const active = new Set();

browser.runtime.onMessage.addListener(async (msg, sender) => {
  if (msg?.action !== "savePost" || !/^https:\/\/([\w-]+\.)*tumblr\.com\//i.test(sender.url)
      || !/^\d{1,24}$/.test(msg.id) || !Array.isArray(msg.files)) return;
  if (active.has(msg.id)) return "Этот пост уже скачивается";
  active.add(msg.id);
  let count = 0;
  try {
    const {root,tree} = await loadSettings();
    const folders = route(tree,pageTag(sender.tab?.url) || pageTag(msg.page),msg.tags || []);
    let native = Boolean(root);
    if (native) {
      try { native = (await browser.runtime.sendNativeMessage(host,{action:"ping"})).ok; }
      catch { native = false; }
    }
    const files = [...new Set(msg.files)];
    for (const [i, raw] of files.entries()) {
      try {
        const url = new URL(raw);
        if (!["https:", "http:"].includes(url.protocol) || url.username || url.password) continue;
        let name = url.pathname.split("/").pop() || "file";
        try { name = decodeURIComponent(name); } catch {}
        name = name.normalize("NFC").replace(/[^\p{L}\p{M}\p{N}_. -]/gu, "_").slice(-100).replace(/[. ]+$/, "") || "file";
        // Tumblr JPEG URLs sometimes end in .pnj. The Windows host also checks the bytes.
        if (/(^|\.)tumblr\.com$/i.test(url.hostname)) name = name.replace(/\.pnj$/i, ".jpg");
        const leaf = msg.id + "_" + String(i+1).padStart(3,"0") + "_" + name;
        const token = crypto.randomUUID().replaceAll("-","");
        const filename = native ? "Tumblr/td_" + token + "_" + leaf : ["Tumblr",...folders,leaf].join("/");
        const id = await browser.downloads.download({url:url.href,filename,saveAs:false,conflictAction:"uniquify"});
        const source = await completed(id);
        if (native) {
          const result = await browser.runtime.sendNativeMessage(host,{action:"move",root,folders,token,source});
          if (!result.ok) throw new Error(result.error);
        }
        count++;
      } catch (error) { console.warn("Tumblr download", error.message); }
    }
    const path = [native ? root.replace(/\\$/, "") : "Загрузки\\Tumblr",...folders].join("\\");
    const warning = root && !native ? "Помощник недоступен. " : "";
    return warning + "Сохранено " + count + " из " + files.length + " в " + path +
      (count < files.length ? ". Проверьте Загрузки\\Tumblr и Ctrl+J" : "");
  } finally { active.delete(msg.id); }
});

