// Ads engine for WatchStream.
//  1) Video ads (MP4 or animated CSS motion spots): slots "pre" and "mid".
//     Auto-plays pre-roll immediately on every movie page (except Kids Mode) and
//     also plays on manual Play clicks so no movie bypasses video ads.
//  2) Poster-style "banner" ads placed inside Home rows and Discover grids.
// Kids profiles never see ads. An ad that fails to load never blocks playback.
(function () {
  var ROOT = new URL(".", document.currentScript.src), active = 0, adsP = null;

  var css = document.createElement("style");
  css.textContent =
    ".sxl{position:absolute;inset:0;z-index:20;background:#040818;color:#f3f6ff;display:grid;place-items:center;overflow:hidden;font-family:'DM Sans',system-ui,sans-serif}" +
    ".sxl video{width:100%;height:100%;object-fit:contain;background:#000}" +

    /* Shared animated CSS video stage */
    ".ws-vad{position:absolute;inset:0;width:100%;height:100%;overflow:hidden;display:flex;align-items:center;justify-content:center;text-align:center;padding:clamp(44px,6vw,64px) clamp(20px,5vw,56px);" +
      "background:radial-gradient(90% 80% at 20% 15%,rgba(59,99,255,.48),transparent 62%),radial-gradient(80% 70% at 85% 85%,rgba(28,64,214,.46),transparent 64%),linear-gradient(135deg,#04081a 0%,#091642 50%,#050b24 100%)}" +
    ".ws-vad.box-office{" +
      "background:radial-gradient(90% 80% at 80% 20%,rgba(82,119,255,.52),transparent 62%),radial-gradient(75% 70% at 15% 82%,rgba(14,165,233,.32),transparent 62%),linear-gradient(140deg,#030716 0%,#0b1a4d 52%,#05091e 100%)}" +
    ".ws-vad-orb{position:absolute;border-radius:50%;filter:blur(42px);opacity:.5;pointer-events:none;animation:wsOrb 9s ease-in-out infinite alternate}" +
    ".ws-vad-orb.a{width:46%;aspect-ratio:1;left:-10%;top:-14%;background:#3b66ff}" +
    ".ws-vad-orb.b{width:40%;aspect-ratio:1;right:-8%;bottom:-16%;background:#1d4ed8;animation-delay:-4s}" +
    ".ws-vad.box-office .ws-vad-orb.a{background:#4f74ff}.ws-vad.box-office .ws-vad-orb.b{background:#0284c7}" +
    ".ws-vad-strip{position:absolute;left:-10%;right:-10%;height:2px;background:linear-gradient(90deg,transparent,rgba(154,186,255,.6),transparent);pointer-events:none;opacity:.55;animation:wsBeam 4.5s ease-in-out infinite}" +
    ".ws-vad-strip.s1{top:20%}.ws-vad-strip.s2{bottom:22%;animation-delay:-2.2s}" +
    ".ws-vad-reel{position:absolute;inset:0;pointer-events:none;background-image:linear-gradient(90deg,rgba(162,190,255,.05) 1px,transparent 1px);background-size:64px 100%;opacity:.6;animation:wsPan 12s linear infinite}" +

    /* 3-scene animated storyboard */
    ".ws-vad-stage{position:relative;z-index:2;width:min(760px,100%);height:100%;max-height:280px;display:flex;align-items:center;justify-content:center}" +
    ".ws-scene{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;opacity:0;transform:translateY(18px) scale(.97);pointer-events:none;padding:0 8px}" +
    ".ws-scene.s1{animation:wsScene1 12s cubic-bezier(.16,1,.3,1) both}" +
    ".ws-scene.s2{animation:wsScene2 12s cubic-bezier(.16,1,.3,1) both}" +
    ".ws-scene.s3{animation:wsScene3 12s cubic-bezier(.16,1,.3,1) both;pointer-events:auto}" +
    ".ws-vad-kicker{font-family:'Plus Jakarta Sans',system-ui,sans-serif;font-size:clamp(.72rem,1.4vw,.9rem);font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#a8c5ff}" +
    ".ws-vad-title{font-family:'Plus Jakarta Sans',system-ui,sans-serif;font-size:clamp(1.35rem,3.8vw,2.75rem);font-weight:800;line-height:1.1;letter-spacing:-.03em;color:#fff;text-wrap:balance;text-shadow:0 10px 34px rgba(2,6,22,.65)}" +
    ".ws-vad-sub{font-size:clamp(.9rem,1.8vw,1.18rem);color:rgba(226,236,255,.92);max-width:44ch;line-height:1.45}" +
    ".ws-vad-price{display:inline-block;font-family:'Plus Jakarta Sans',system-ui,sans-serif;font-size:clamp(1.9rem,4.8vw,3.3rem);font-weight:800;color:#b8cdff;letter-spacing:-.04em;text-shadow:0 0 28px rgba(82,119,255,.72)}" +
    ".ws-vad-actions{display:flex;flex-wrap:wrap;justify-content:center;align-items:center;gap:10px;margin-top:6px}" +
    ".ws-vad-cta{display:inline-flex;align-items:center;gap:6px;padding:10px 20px;border-radius:11px;background:linear-gradient(180deg,#5d80ff,#2145d6);border:1px solid rgba(202,220,255,.4);color:#fff;text-decoration:none;font-family:'Plus Jakarta Sans',system-ui,sans-serif;font-weight:700;font-size:.88rem;box-shadow:0 10px 28px rgba(33,69,214,.48)}" +
    ".ws-vad-cta:hover{filter:brightness(1.08)}" +
    ".ws-vad-mail{display:inline-flex;align-items:center;padding:9px 14px;border-radius:11px;background:rgba(162,190,255,.14);border:1px solid rgba(186,208,255,.34);color:#eef4ff;text-decoration:none;font-size:.82rem;font-weight:500}" +
    ".ws-vad-mail:hover{background:rgba(162,190,255,.24)}" +

    "@keyframes wsOrb{0%{transform:translate(0,0) scale(1)}100%{transform:translate(10%,8%) scale(1.14)}}" +
    "@keyframes wsBeam{0%,100%{transform:translateX(-14%);opacity:.25}50%{transform:translateX(14%);opacity:.75}}" +
    "@keyframes wsPan{from{transform:translateX(0)}to{transform:translateX(-64px)}}" +
    "@keyframes wsScene1{0%{opacity:0;transform:translateY(22px) scale(.96)}7%,28%{opacity:1;transform:translateY(0) scale(1)}34%,100%{opacity:0;transform:translateY(-18px) scale(1.02)}}" +
    "@keyframes wsScene2{0%,31%{opacity:0;transform:translateY(22px) scale(.96)}38%,60%{opacity:1;transform:translateY(0) scale(1)}66%,100%{opacity:0;transform:translateY(-18px) scale(1.02)}}" +
    "@keyframes wsScene3{0%,63%{opacity:0;transform:translateY(22px) scale(.96)}70%,97%{opacity:1;transform:translateY(0) scale(1)}100%{opacity:1;transform:translateY(0) scale(1)}}" +

    /* Video ad HUD chrome */
    ".sx-top{position:absolute;top:calc(14px + env(safe-area-inset-top,0px));left:16px;right:16px;z-index:10;display:flex;gap:10px;align-items:center;pointer-events:none}" +
    ".sx-tag{font-family:'Plus Jakarta Sans',system-ui,sans-serif;font-size:.7rem;font-weight:700;letter-spacing:.05em;padding:3px 9px;border-radius:6px;background:rgba(82,119,255,.94);color:#fff}" +
    ".sx-name{font-size:.86rem;font-weight:600;color:rgba(232,240,255,.94)}" +
    ".sx-bot{position:absolute;left:16px;right:16px;bottom:calc(16px + env(safe-area-inset-bottom,0px));z-index:10;display:flex;justify-content:space-between;gap:10px;align-items:center}" +
    ".sx-visit{padding:8px 15px;border-radius:10px;background:rgba(162,190,255,.16);border:1px solid rgba(186,208,255,.38);color:#fff;text-decoration:none;font-weight:600;font-size:.84rem;backdrop-filter:blur(10px)}" +
    ".sx-visit:hover{background:rgba(162,190,255,.26)}" +
    ".sx-skip{padding:8px 16px;border-radius:10px;font:inherit;font-weight:600;font-size:.84rem;color:#fff;background:rgba(6,11,32,.82);border:1px solid rgba(186,208,255,.46);cursor:pointer;backdrop-filter:blur(10px);font-variant-numeric:tabular-nums}" +
    ".sx-skip:disabled{opacity:.76;cursor:default}" +
    ".sx-bar{position:absolute;left:0;right:0;bottom:0;z-index:10;height:4px;background:rgba(255,255,255,.16)}" +
    ".sx-bar i{display:block;height:100%;width:0;background:linear-gradient(90deg,#4f74ff,#b8cdff)}" +

    /* Premium poster-style banner ad card */
    ".adcard{text-decoration:none;color:#fff;justify-content:space-between !important;background-image:radial-gradient(120% 80% at 88% 8%,rgba(138,170,255,.34),transparent 58%),linear-gradient(160deg,var(--c1,#1e40af) 0%,var(--c2,#081238) 100%) !important;border-color:rgba(154,186,255,.34) !important}" +
    ".adcard::before{display:none}" +
    ".adcard::after{background:linear-gradient(180deg,rgba(4,8,23,.08),rgba(4,8,23,.48)) !important}" +
    ".adcard .ad-top{position:relative;z-index:2;display:flex;align-items:center;justify-content:space-between;gap:6px}" +
    ".adcard .ad-badge{font-family:'Plus Jakarta Sans',system-ui,sans-serif;font-size:.66rem;font-weight:700;letter-spacing:.06em;color:#dbe7ff;background:rgba(255,255,255,.14);border:1px solid rgba(202,220,255,.28);padding:2px 7px;border-radius:6px}" +
    ".adcard .ad-body{position:relative;z-index:2;display:flex;flex-direction:column;gap:6px;margin-top:auto}" +
    ".adcard .sx-head{font-family:'Plus Jakarta Sans',system-ui,sans-serif;font-size:.9rem;line-height:1.28;font-weight:700;letter-spacing:-.015em;color:#fff;text-shadow:0 2px 10px rgba(0,0,0,.45)}" +
    ".adcard .ad-name{font-size:.76rem;font-weight:600;color:rgba(202,218,255,.88)}" +
    ".adcard .ad-cta{display:inline-flex;align-items:center;gap:4px;margin-top:4px;font-size:.74rem;font-weight:700;color:#b8cdff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}" +
    ".adcard.img{background-image:linear-gradient(to top,rgba(4,8,23,.9),rgba(4,8,23,.25) 55%),var(--thumb) !important;background-size:cover !important;background-position:center !important}" +
    "@media (max-width: 600px){.ws-vad{padding:44px 16px 58px}.ws-vad-mail{display:inline-flex;font-size:.75rem;padding:7px 11px}.ws-vad-cta{font-size:.82rem;padding:8px 14px}}" +
    "@media (prefers-reduced-motion: reduce){.ws-vad-orb,.ws-vad-strip,.ws-vad-reel{animation:none !important}.ws-scene.s1,.ws-scene.s2{display:none}.ws-scene.s3{animation:none !important;opacity:1 !important;transform:none !important}}";
  document.head.appendChild(css);

  function today() { var d = new Date(); return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }
  function track(name, ad, slot) { try { if (window.gtag) window.gtag("event", name, { ad_id: ad.id, ad_slot: slot }); } catch (e) {} }
  function isTest() { return /[?&]adtest=1/.test(location.search); }
  function kidsOn() { return !!(window.Stream && Stream.isKids && Stream.isKids()); }

  function getAds() {
    if (adsP) return adsP;
    adsP = fetch(new URL("ads.json?v=2027.01.04", ROOT), { cache: "no-store" })
      .then(function (r) { return r.ok ? r.json() : []; })
      .catch(function () { return []; });
    return adsP;
  }

  function inWindow(a) { var t = today(); return (!a.start || t >= a.start) && (!a.end || t <= a.end); }
  function pickAd(list, slot) {
    var allVideos = (list || []).filter(function (a) {
      return a.type !== "banner" && (a.src || a.template || a.demo) && (!a.slots || a.slots.indexOf(slot) > -1);
    });
    var inDate = allVideos.filter(inWindow);
    var pool = inDate.length ? inDate : allVideos;
    return pool.length ? pool[Math.floor(Math.random() * pool.length)] : null;
  }

  // ---------- poster-style banner card ----------
  function adCard(ad, where) {
    var a = document.createElement("a");
    a.className = "card poster adcard" + (ad.image ? " img" : "");
    a.href = ad.link || "#";
    a.target = "_blank";
    a.rel = "noopener sponsored";
    a.setAttribute("aria-label", "Sponsored: " + (ad.name || ad.headline || ""));
    a.style.setProperty("--c1", ad.color1 || "#1e40af");
    a.style.setProperty("--c2", ad.color2 || "#081238");
    if (ad.image) a.style.setProperty("--thumb", "url(" + new URL(ad.image, ROOT).href + ")");

    var top = document.createElement("div");
    top.className = "ad-top";
    var badge = document.createElement("span");
    badge.className = "ad-badge";
    badge.textContent = "Sponsored";
    top.appendChild(badge);
    a.appendChild(top);

    var body = document.createElement("div");
    body.className = "ad-body";
    if (ad.headline) {
      var h = document.createElement("span");
      h.className = "sx-head";
      h.textContent = ad.headline;
      body.appendChild(h);
    }
    var nm = document.createElement("span");
    nm.className = "ad-name";
    nm.textContent = ad.name || "";
    body.appendChild(nm);

    var cta = document.createElement("span");
    cta.className = "ad-cta";
    var ctaTxt = ad.cta || "Learn more";
    cta.textContent = ctaTxt + (/[›>↗]$/.test(ctaTxt) ? "" : " ›");
    body.appendChild(cta);
    a.appendChild(body);

    a.addEventListener("click", function () { track("ad_click", ad, "card-" + where); });
    if ("IntersectionObserver" in window) {
      var io = new IntersectionObserver(function (es) {
        es.forEach(function (e) {
          if (e.isIntersecting) { track("ad_impression", ad, "card-" + where); io.disconnect(); }
        });
      }, { threshold: 0.55 });
      io.observe(a);
    }
    return a;
  }

  // spots: [{ c: container, i: position }]
  function placeNative(where, spots) {
    if (kidsOn() || !spots || !spots.length) return Promise.resolve();
    return getAds().then(function (list) {
      var cards = (list || []).filter(function (a) {
        return a.type === "banner" && (!a.where || a.where.indexOf(where) > -1);
      });
      var inDate = cards.filter(inWindow);
      if (inDate.length) cards = inDate;
      if (!cards.length) return;
      cards = cards.slice().sort(function () { return Math.random() - 0.5; });
      var k = 0;
      var assigned = spots
        .filter(function (s) { return s && s.c; })
        .map(function (s) { return { c: s.c, i: s.i, ad: cards[k++ % cards.length] }; });

      assigned.sort(function (a, b) {
        if (a.c === b.c) return b.i - a.i;
        return 0;
      });
      assigned.forEach(function (s) {
        var kids = s.c.children;
        if (s.i > kids.length) return;
        s.c.insertBefore(adCard(s.ad, where), kids[s.i] || null);
      });
    });
  }

  // ---------- animated CSS video spot builder ----------
  function buildCssVideo(ad, slot) {
    var wrap = document.createElement("div");
    var isBox = ad.template === "box-office";
    wrap.className = "ws-vad" + (isBox ? " box-office" : "");

    wrap.innerHTML =
      '<div class="ws-vad-reel" aria-hidden="true"></div>' +
      '<div class="ws-vad-orb a" aria-hidden="true"></div>' +
      '<div class="ws-vad-orb b" aria-hidden="true"></div>' +
      '<div class="ws-vad-strip s1" aria-hidden="true"></div>' +
      '<div class="ws-vad-strip s2" aria-hidden="true"></div>' +
      '<div class="ws-vad-stage">' +
        (isBox
          ? '<div class="ws-scene s1">' +
              '<span class="ws-vad-kicker">WatchStream Plus · Box Office</span>' +
              '<div class="ws-vad-title">Tonight feels like cinema.</div>' +
            '</div>' +
            '<div class="ws-scene s2">' +
              '<div class="ws-vad-price">$2.99</div>' +
              '<div class="ws-vad-title">Rent a box office movie for as low as $2.99</div>' +
            '</div>' +
            '<div class="ws-scene s3">' +
              '<span class="ws-vad-kicker">plus.watchstream.app/box-office</span>' +
              '<div class="ws-vad-title">Stream bigger releases anytime.</div>' +
              '<div class="ws-vad-actions">' +
                '<a class="ws-vad-cta" href="https://plus.watchstream.app/box-office" target="_blank" rel="noopener sponsored">Rent now ↗</a>' +
                '<a class="ws-vad-mail" href="mailto:support@plus.watchstream.app">support@plus.watchstream.app</a>' +
              '</div>' +
            '</div>'
          : '<div class="ws-scene s1">' +
              '<span class="ws-vad-kicker">WatchStream Plus</span>' +
              '<div class="ws-vad-title">Want more catalogs?</div>' +
            '</div>' +
            '<div class="ws-scene s2">' +
              '<span class="ws-vad-kicker">Upgrade your movie night</span>' +
              '<div class="ws-vad-title">More box office. More premium movies.</div>' +
            '</div>' +
            '<div class="ws-scene s3">' +
              '<span class="ws-vad-kicker">WatchStream Plus</span>' +
              '<div class="ws-vad-title">plus.watchstream.app got you.</div>' +
              '<div class="ws-vad-sub">Explore expanded catalogs and new releases today.</div>' +
              '<div class="ws-vad-actions">' +
                '<a class="ws-vad-cta" href="https://plus.watchstream.app" target="_blank" rel="noopener sponsored">Learn more ↗</a>' +
                '<a class="ws-vad-mail" href="mailto:support@plus.watchstream.app">support@plus.watchstream.app</a>' +
              '</div>' +
            '</div>') +
      '</div>';

    Array.prototype.forEach.call(wrap.querySelectorAll("a"), function (lnk) {
      lnk.addEventListener("click", function () { track("ad_click", ad, slot); });
    });
    return wrap;
  }

  // ---------- video ads ----------
  function playAd(root, ad, slot, done) {
    if (!root || !ad) { if (done) done(); return; }
    // Remove any existing ad overlay before mounting a new one
    var prev = root.querySelector(".sxl");
    if (prev && prev.parentNode) prev.parentNode.removeChild(prev);

    var layer = document.createElement("div");
    layer.className = "sxl";
    var skipAfter = ad.skipAfter == null ? 5 : +ad.skipAfter;
    var video = null, t0 = Date.now(), finished = false, tick, guard;

    layer.innerHTML =
      '<div class="sx-top"><span class="sx-tag">Ad · Sponsored</span><span class="sx-name"></span></div>' +
      '<div class="sx-bot"><a class="sx-visit" target="_blank" rel="noopener sponsored">Learn more ↗</a><button type="button" class="sx-skip" disabled></button></div>' +
      '<div class="sx-bar"><i></i></div>';

    layer.querySelector(".sx-name").textContent = ad.name || "";
    var visit = layer.querySelector(".sx-visit");
    var skip = layer.querySelector(".sx-skip");
    var bar = layer.querySelector(".sx-bar i");
    var link = ad.link || "";
    if (link) {
      visit.href = link;
      visit.textContent = (ad.cta || "Learn more") + " ↗";
      visit.addEventListener("click", function () { track("ad_click", ad, slot); });
    } else {
      visit.style.display = "none";
    }

    function finish() {
      if (finished) return;
      finished = true;
      clearInterval(tick);
      clearTimeout(guard);
      active = Math.max(0, active - 1);
      if (video) { try { video.pause(); video.removeAttribute("src"); video.load(); } catch (e) {} }
      if (layer.parentNode) layer.parentNode.removeChild(layer);
      try { localStorage.setItem("stream-ad-last", String(Date.now())); } catch (e) {}
      if (done) done();
    }

    active++;
    layer.addEventListener("click", function (e) { e.stopPropagation(); });
    skip.addEventListener("click", finish);

    var animLen = (ad.durationSeconds || ad.demoSeconds || 12) * 1000;
    if (ad.template || ad.demo) {
      var stage = buildCssVideo(ad, slot);
      layer.insertBefore(stage, layer.firstChild);
      track("ad_impression", ad, slot);
    } else {
      video = document.createElement("video");
      video.playsInline = true;
      video.autoplay = true;
      video.src = new URL(ad.src, ROOT).href;
      video.addEventListener("playing", function () { clearTimeout(guard); track("ad_impression", ad, slot); }, { once: true });
      video.addEventListener("ended", finish);
      video.addEventListener("error", finish);
      layer.insertBefore(video, layer.firstChild);
      guard = setTimeout(finish, 9000);
    }

    root.appendChild(layer);
    skip.textContent = "Skip in " + Math.max(1, Math.ceil(skipAfter));

    if (video) {
      var pr = video.play();
      if (pr && pr.catch) pr.catch(function () {});
    }

    tick = setInterval(function () {
      var el = video ? video.currentTime : (Date.now() - t0) / 1000;
      var len = video ? (video.duration || 0) : animLen / 1000;
      if (len) bar.style.width = Math.min(100, (el / len) * 100) + "%";
      if (!video && el * 1000 >= animLen) { finish(); return; }
      if (el >= skipAfter) { skip.disabled = false; skip.textContent = "Skip ad ›"; }
      else skip.textContent = "Skip in " + Math.max(1, Math.ceil(skipAfter - el));
    }, 200);
  }

  window.StreamAds = {
    placeNative: placeNative,
    playAd: playAd,
    attach: function (pl, root, o) {
      o = o || {};
      if (o.kids) return;
      if (!pl || !root) return;
      var test = isTest();
      var v = pl.video;
      var usedPre = false;
      var shownMid = false;
      var preObj = null;
      var midObj = null;

      // Ensure movie never plays underneath an active ad
      v.addEventListener("play", function () {
        if (active > 0) try { v.pause(); } catch (e) {}
      });

      function runPre(onAfter) {
        if (usedPre || !preObj) { if (onAfter) onAfter(); return; }
        usedPre = true;
        try { v.pause(); } catch (e) {}
        playAd(root, preObj, "pre", function () {
          if (onAfter) onAfter();
          else {
            var p = v.play();
            if (p && p.catch) p.catch(function () {});
          }
        });
      }

      // Catch clicks on big play button, bottom play button, or video element if pre-roll hasn't run yet
      root.addEventListener("click", function (e) {
        if (usedPre || !preObj || active > 0) return;
        var trigger = e.target.closest && e.target.closest('.start, [data-act="play"], .wp-video');
        if (!trigger) return;
        e.stopPropagation();
        e.preventDefault();
        runPre();
      }, true);

      getAds().then(function (list) {
        preObj = pickAd(list, "pre");
        midObj = pickAd(list, "mid");

        // Auto-play pre-roll immediately on movie entry so it plays on every movie clicked
        if (preObj && o.autoplayAd !== false && !usedPre) {
          runPre();
        }

        if (midObj) {
          v.addEventListener("timeupdate", function () {
            if (shownMid || !v.duration || active > 0) return;
            var at = test ? 20 : v.duration * 0.5;
            if (!test && v.duration < 900) return;
            if (v.currentTime >= at && v.currentTime < at + 30 && (o.startAt || 0) < at) {
              shownMid = true;
              try { v.pause(); } catch (e) {}
              playAd(root, midObj, "mid", function () {
                var p = v.play();
                if (p && p.catch) p.catch(function () {});
              });
            }
          });
        }
      });
    }
  };
})();
