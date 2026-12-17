(() => {
  const posts = '[data-post-id],[data-postid],article,.post[id]';
  const skip = 'header,footer,nav,[data-testid*="avatar" i],[class*="avatar" i],[role="button"][aria-haspopup],.notes';
  const direct = /\.(?:jpe?g|pnj|png|gif|webp|avif|bmp|tiff?|svg|mp4|mov|webm|m4v|mkv|avi|mp3|wav|flac|ogg|opus|m4a|aac|pdf|zip|rar|7z|tar|gz|txt|docx?|xlsx?|pptx?|epub|psd|clip)$/i;
  function collect(post) {
    const files = new Map();
    function add(raw, score = 0) {
      if (!raw) return;
      try {
        const u = new URL(raw, document.baseURI);
        if (!/^https?:$/.test(u.protocol) || /\/avatar_|\.m3u8$|\.mpd$/i.test(u.pathname)) return;
        u.hash = "";
        const key = /(^|\.)media\.tumblr\.com$/.test(u.hostname)
          ? u.pathname.replace(/\/s\d+x\d+[^/]*\/[^/]+$/, "/").replace(/_(?:75|100|250|400|500|540|640|1280|2048)(?=\.\w+$)/, "")
          : u.href;
        score = Math.max(score, Number(u.pathname.match(/(?:\/s|_)(\d+)(?:x\d+|\.\w+$)/)?.[1]) || 0);
        if (!files.has(key) || score > files.get(key).score) files.set(key, {url:u.href, score});
      } catch {}
    }
    for (const el of post.querySelectorAll("img,video,audio,a[href]")) {
      if (post.contains(el.closest(skip))) continue;
      if (el.matches("a")) {
        if (el.hasAttribute("download") || direct.test(el.pathname)) add(el.href);
      } else if (el.matches("img")) {
        if (el.closest("video,audio") || (el.width && el.height && Math.max(el.width, el.height) <= 48 && !el.closest("figure"))) continue;
        const candidates = [el.dataset.origFile, el.dataset.src, el.currentSrc, el.getAttribute("src")];
        const sets = [el.srcset, el.dataset.srcset, ...(el.closest("picture")?.querySelectorAll("source") || [])];
        const variants = sets.flatMap(s => (typeof s === "string" ? s : s?.srcset || "").split(","))
          .map(v => v.trim().split(/\s+/)).filter(([url]) => url && !url.startsWith("data:"))
          .map(([url,size]) => [url,parseFloat(size)||1]).sort((a,b) => b[1]-a[1]);
        if (variants.length && !el.dataset.origFile) add(...variants[0]);
        else add(candidates.find(v => v && !/^(data|blob):/.test(v)));
      } else {
        const sources = [...el.querySelectorAll("source")].sort((a,b) => Number(b.dataset.height||0)-Number(a.dataset.height||0));
        add([el.dataset.src, ...sources.map(s => s.src), el.currentSrc, el.getAttribute("src")]
          .find(v => v && !/^(blob|data):|\.(m3u8|mpd)(\?|$)/i.test(v)));
      }
    }
    return [...files.values()].map(f => f.url);
  }

  let toast, timer;
  function show(message) {
    toast?.remove();
    clearTimeout(timer);
    toast = document.createElement("div");
    toast.setAttribute("role","status");
    toast.style.cssText = "position:fixed;bottom:24px;left:50%;transform:translateX(-50%);z-index:2147483647;background:#14283d;color:white;padding:12px 20px;border-radius:12px;font:15px system-ui;pointer-events:none;box-shadow:0 3px 16px #0004";
    toast.textContent = message;
    document.body.append(toast);
    timer = setTimeout(() => toast.remove(), 3500);
  }

  browser.runtime.onMessage.addListener(async message => {
    if (message.action !== "downloadTargetPost") return;
    const target = browser.menus.getTargetElement(message.targetId);
    const post = target?.closest("[data-post-id],[data-postid]") || target?.closest(posts);
    if (!post) return show("Нажмите правой кнопкой внутри поста Tumblr");
    const files = collect(post);
    if (!files.length) return show("В посте не найдено доступных файлов");
    const id = [post.dataset.postId,post.dataset.postid,post.id,post.querySelector('a[href*="/post/"]')?.href]
      .map(v => v?.match(/\d{5,24}/)?.[0]).find(Boolean) || String(Date.now());
    const tags = [...post.querySelectorAll('a[href*="/tagged/"],a[rel~="tag"]')]
      .map(a => a.textContent.trim().replace(/^#+/, "").trim()).filter(Boolean);
    show("Найдено файлов: " + files.length);
    try { show(await browser.runtime.sendMessage({action:"savePost",id,files,tags,page:location.href})); }
    catch { show("Не удалось запустить загрузку. Обновите страницу."); }
  });
})();
