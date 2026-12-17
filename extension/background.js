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

const active = new Set();

browser.runtime.onMessage.addListener(async (msg, sender) => {
  if (msg?.action !== "savePost" || !/^https:\/\/([\w-]+\.)*tumblr\.com\//i.test(sender.url)
      || !/^\d{1,24}$/.test(msg.id) || !Array.isArray(msg.files)) return;
  if (active.has(msg.id)) return "Этот пост уже скачивается";
  active.add(msg.id);
  let count = 0;
  try {
    const files = [...new Set(msg.files)];
    for (const [i, raw] of files.entries()) {
      try {
        const url = new URL(raw);
        if (!["https:", "http:"].includes(url.protocol) || url.username || url.password) continue;
        let name = url.pathname.split("/").pop() || "file";
        try { name = decodeURIComponent(name); } catch {}
        name = name.normalize("NFC").replace(/[^\p{L}\p{M}\p{N}_. -]/gu, "_").slice(-100).replace(/[. ]+$/, "") || "file";
        const filename = 'Tumblr/' + msg.id + '/' + String(i+1).padStart(3,"0") + '_' + name;
        await browser.downloads.download({url: url.href, filename, saveAs: false, conflictAction: "uniquify"});
        count++;
      } catch (error) { console.warn("Tumblr download", error.message); }
    }
    return "Передано в загрузки Firefox: " + count + " из " + files.length;
  } finally { active.delete(msg.id); }
});
