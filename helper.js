// stream help assistant. It answers common questions on the device itself:
// nothing typed here is sent anywhere or saved.
(function () {
  var ROOT = new URL(".", document.currentScript.src);
  var data = { movies: [], channels: [] };
  fetch(new URL("movies.json", ROOT)).then(function (r) { return r.json(); }).then(function (m) { data.movies = Array.isArray(m) ? m : []; }).catch(function () {});
  fetch(new URL("channels.json", ROOT)).then(function (r) { return r.json(); }).then(function (c) { data.channels = Array.isArray(c) ? c : []; }).catch(function () {});

  function norm(s) { return " " + String(s).toLowerCase().replace(/['’`]/g, "").replace(/[^a-z0-9]+/g, " ").trim() + " "; }
  function stem(w) { return w.length > 4 ? w.replace(/(ing|ed|es|s)$/, "") : w; }
  function lev(a, b) {
    var m = a.length, n = b.length, d = [], i, j;
    for (i = 0; i <= m; i++) { d[i] = [i]; }
    for (j = 1; j <= n; j++) { d[0][j] = j; }
    for (i = 1; i <= m; i++) for (j = 1; j <= n; j++)
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    return d[m][n];
  }
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
  function getChannels() {
    if (data.channels && data.channels.length) return data.channels;
    if (window.Stream && typeof Stream.channels === "function") {
      try { var res = Stream.channels(); if (Array.isArray(res)) return res; } catch (e) {}
    }
    return [];
  }

  var CHIPS = ["How does stream work?", "Channel won't play", "Won't download", "Privacy policy"];

  var KB = [
    // Greetings & Meta
    { k: ["hi", "hello", "hey", "good morning", "good afternoon", "good evening", "howdy", "sup", "yo"], a: "Hi! 👋 What can I help you with on stream?" },
    { k: ["thanks", "thank you", "thx", "appreciate", "cheers", "okay thanks", "ok thanks"], a: "You're welcome! 😊 Anything else about stream?" },
    { k: ["bye", "goodbye", "see you", "good night", "goodnight"], a: "Bye! Enjoy watching on stream. 🍿" },
    { k: ["who are you", "what are you", "are you a bot", "are you human", "are you real", "who made you", "your name", "are you ai", "astra", "who is astra", "what is astra"],
      a: "I'm Astra, stream's automated help assistant. I only answer questions about stream—accounts, films, live TV, downloads, privacy and playback. For anything else, visit [Help](help/)." },
    { k: ["help", "need help", "assist", "question", "what can you do", "what do you know", "topics"],
      a: "I can help with stream films, live TV channels, playback or download issues, profiles, PIN lock, privacy policy and account settings. Pick a topic or ask in your own words.", chips: CHIPS },

    // Getting Started & Pricing
    { k: ["what is stream", "how does it work", "how does stream work", "how do i use", "how to use", "dont understand", "confused", "lost", "where do i start", "explain", "get started", "new here", "first time", "what does this do"],
      a: "stream is a free app for public-domain classic films and live TV. Use Home to continue watching, [Discover](discover/) to browse films, and [Live TV](live/) for live channels." },
    { k: ["free", "cost", "price", "how much", "pay", "paid", "subscription", "subscribe", "charge", "money", "premium", "plan", "plans", "billing"],
      a: "stream is completely free—there are no subscriptions or hidden fees. Non-personalized sponsored cards and skippable pre-roll ads help cover running costs, and Kids profiles don't see ads." },

    // Live TV & Channel Playback Issues
    { k: ["channel wont play", "channel not playing", "channel not working", "my channel wont play", "channels wont play", "live tv not working", "live tv wont play", "channel offline", "channel wont load", "isnt available right now", "channel is blank", "channel blank", "channel doesnt work", "stream wont play", "m3u8", "live stream broken"],
      a: "Live channels come from external broadcasters, so some streams go offline, change links or restrict certain regions. Try switching to another channel on [Live TV](live/), or tap **Report a problem with this channel** right under the player so we can fix or replace it.",
      chips: ["Live TV channels", "Report a problem", "A film won't play"] },
    { k: ["report channel", "report problem", "report a problem", "report broken", "broken stream", "channel broken", "report issue", "flag channel"],
      a: "Open [Live TV](live/), pick the broken channel, and tap **Report a problem with this channel** right below the video player." },
    { k: ["channels", "channel list", "what channels", "which channels", "live tv", "live tv channels", "tv channels", "categories", "available channels"],
      a: function () {
        var list = getChannels(), cats = [], names = [];
        list.forEach(function (c) {
          if (c.category && cats.indexOf(c.category) < 0) cats.push(c.category);
          if (c.name) names.push(c.name);
        });
        return list.length
          ? "We currently have " + list.length + " live channels across " + cats.join(", ") + ": " + names.join(", ") + ". Watch them on [Live TV](live/)."
          : "Open [Live TV](live/) to browse all available live channels and categories.";
      } },
    { k: ["schedule", "tv guide", "whats on", "program", "programme", "epg", "now playing", "what is on", "on now", "up next"],
      a: "On [Live TV](live/), look right under the player to see what's on now and next for channels that include schedule data." },

    // Film & General Playback Issues
    { k: ["a film wont play", "film wont play", "movie wont play", "movie not playing", "film not playing", "video wont play", "not playing", "wont play", "cant play", "buffering", "buffer", "loading", "stuck", "freezing", "freeze", "black screen", "blank screen", "lag", "laggy", "keeps stopping", "no sound", "no picture", "playback", "wont load", "wont open"],
      a: "Try refreshing the page, switching to a stronger Wi-Fi connection, and closing heavy background tabs. Films stream from the Internet Archive and can buffer slowly at peak times. If a live channel fails, test another channel or tap **Report a problem** under the player.",
      chips: ["Channel won't play", "Won't download", "Data usage"] },
    { k: ["a film", "film problem"], a: "Wait a few seconds for the Internet Archive stream to buffer, then tap Play again. If it stays stuck, refresh the page or try again on Wi-Fi." },
    { k: ["a live channel", "live channel problem"], a: "Test another channel on [Live TV](live/). If only one channel fails, its broadcast feed may be offline or geo-restricted—tap **Report a problem with this channel** under the player." },

    // Downloads & Offline Mode
    { k: ["wont download", "won t download", "cant download", "download not working", "downloads not working", "download failed", "download error", "download stuck", "download keeps failing", "download wont start", "why cant i download", "no download button", "download missing"],
      a: "To download films: 1) Install stream to your Home Screen and open it from the installed app icon (the Download button is hidden in normal browser tabs). 2) Make sure you have at least 1.5 GB of free storage. 3) Try Wi-Fi or another network, as some networks block the Internet Archive. Check [Downloads](downloads/) for specific error details.",
      chips: ["How to install app", "Offline mode", "Contact support"] },
    { k: ["downloads", "download film", "download films", "download a film", "download a movie", "download movies", "can i download", "downloading", "download to watch offline", "save film offline", "offline films", "download"],
      a: "Install stream as an app and open it from your home screen to download films. Saved titles appear in [Downloads](downloads/), play inside stream without internet, and typically take a few hundred MB each." },
    { k: ["offline", "works offline", "offline mode", "no internet", "without internet", "no network", "airplane mode"],
      a: "Your saved films in [Downloads](downloads/) work completely offline, along with Profile and Settings. Home, Discover and Live TV require an active internet connection." },
    { k: ["data usage", "how much data", "use data", "mobile data", "save data", "data saver", "low data", "weak network", "poor network", "slow internet"],
      a: "Streaming or downloading a full-length film can use several hundred MB of data, and live TV uses continuous data. Wi-Fi is recommended whenever possible." },

    // Privacy, Legal, Terms & Ads
    { k: ["privacy policy", "privacy", "my data", "personal information", "personal data", "do you sell", "data collection", "tracking", "analytics", "gdpr", "is my data safe"],
      a: "We only use your name, email, date of birth and profile preferences to run and sync your account—and we never sell your personal data. Anything you type to me stays on your device. Read the full [Privacy Policy](privacy/)." },
    { k: ["cookies", "cookie", "cookie policy", "local storage", "localstorage"],
      a: "stream uses essential cookies and local storage to keep you signed in, remember your active profile/Kids lock, and store offline downloads. Read the [Cookie Policy](cookies/)." },
    { k: ["terms", "terms of service", "terms and conditions", "conditions", "rules", "user agreement"],
      a: "Our [Terms of Service](terms/) cover account rules, acceptable use, and service disclaimers." },
    { k: ["where do films come from", "where from", "source", "legal", "is it legal", "copyright", "public domain", "internet archive", "pirated", "piracy", "illegal", "dmca", "takedown", "licence", "license", "rights"],
      a: "All films on stream come from the Internet Archive's public-domain collection, and live TV feeds come from public broadcaster streams. stream does not host copyrighted files. See the [Legal notice](legal/) for DMCA and licensing details." },
    { k: ["ads", "ad", "advert", "advertising", "adverts", "commercials", "sponsor", "sponsored"],
      a: "stream displays clearly labelled sponsored cards and short skippable pre-roll ads on select streams to keep the service free. Kids profiles never see ads." },

    // Accounts, Sign In & Passwords
    { k: ["sign up", "signup", "create account", "register", "new account", "join", "make an account", "why sign in", "need an account", "guest"],
      a: "Tap [Get started](signup/) to create a free account with your name, date of birth, email and password—or use Continue with Google. An account syncs your profiles, My List and watch progress." },
    { k: ["forgot password", "forgot my password", "reset password", "lost password", "change password", "password reset", "forgot"],
      a: "Open [Sign in](signin/), enter your email address, and tap **Forgot password** to receive a reset link (check your spam folder if it doesn't appear right away)." },
    { k: ["sign in", "signin", "log in", "login", "cant log in", "cant sign in", "wrong password", "cant login", "password wrong", "invalid"],
      a: "Double-check your email and password (tap Show to verify). If you created your account with Google, tap **Continue with Google** instead, or use Forgot password on [Sign in](signin/)." },
    { k: ["google sign in", "continue with google", "google login", "popup", "pop up"],
      a: "Make sure pop-ups are allowed for watchstream.app and open stream directly in Chrome or Safari rather than an in-app social media browser." },
    { k: ["sign out", "log out", "logout", "switch account", "different account"],
      a: "Go to [Profile](profile/), open Account settings, and tap Sign out." },
    { k: ["delete account", "delete my account", "remove account", "close account", "deactivate", "change name", "change email", "change my name"],
      a: "Open [Profile](profile/), then Account. You can update your account name there or permanently delete your account after confirmation." },

    // Profiles, Kids Mode & PIN
    { k: ["kids", "kids mode", "kids profile", "child profile", "children", "child", "age", "how old", "minimum age", "parental", "parental controls", "pin", "pin code", "lock profile"],
      a: "You must be 13+ to create an account. You can create a Kids profile under [Profile](profile/) to filter films and live channels to kid-safe categories, and set a profile PIN in settings so children can't switch back to an adult profile." },
    { k: ["profile", "profiles", "switch profile", "add profile", "create profile", "new profile", "manage profiles", "avatar", "change avatar", "profile picture", "settings"],
      a: "Open [Profile](profile/) to switch, add (up to 5) or manage profiles and view your My List. Tap your avatar or open [Settings](settings/) to change your profile picture or name." },
    { k: ["my list", "add to my list", "watchlist", "save film", "save for later", "favorites", "favourites", "bookmark"],
      a: "Open any film and tap **+ My List** to save it. Each profile has its own My List on Home and [Profile](profile/)." },
    { k: ["continue watching", "resume", "where i stopped", "progress", "history", "watch history", "sync", "synced", "another device"],
      a: "stream automatically saves where you paused each film under Continue watching on Home and syncs it across devices when you're signed in." },

    // App Installation, Devices, Player & Support
    { k: ["install", "how to install app", "add to home screen", "download app", "apk", "app store", "play store", "get the app", "home screen"],
      a: "stream installs directly from your browser: on Android Chrome, tap the menu (⋮) → **Install app** or **Add to Home screen**. On iPhone Safari, tap **Share** → **Add to Home Screen**." },
    { k: ["tv", "smart tv", "television", "samsung", "lg", "android tv", "fire tv", "firestick", "roku", "chromecast", "cast"],
      a: "Open watchstream.app in your Smart TV browser and navigate with your remote's arrow keys and OK/Enter. Add `?tv=1` to the URL once if the top navigation bar doesn't switch to TV layout automatically." },
    { k: ["rotate", "landscape", "sideways", "fullscreen", "full screen", "portrait", "auto rotate", "captions", "subtitles", "cc", "quality", "hd", "resolution"],
      a: "Tap the fullscreen icon to expand the player (on iPhone, unlock screen rotation and turn your phone sideways). Tap **CC** for captions whenever a live channel or film includes them. Stream quality adapts automatically to the source." },
    { k: ["search", "find", "looking for", "where is"],
      a: "Use the search bar on [Discover](discover/) to search films, or the search bar on [Live TV](live/) to filter channels." },
    { k: ["error", "something went wrong", "failed", "crash", "crashes", "broken", "white screen", "bug"],
      a: "Refresh the page first. If the issue continues, close all stream tabs, reopen the app, or report the details to support@watchstream.app.", chips: ["Channel won't play", "Won't download", "Contact support"] },
    { k: ["contact", "contact support", "support", "email", "complain", "feedback", "talk to someone", "human", "real person", "admin", "owner", "developer"],
      a: "App & playback support: support@watchstream.app · General inquiries: contact@watchstream.app · Privacy: privacy@watchstream.app · DMCA: dmca@watchstream.app · Legal: legal@watchstream.app. More details are on [Help](help/#contact)." }
  ];
  KB.forEach(function (e) { e.nk = e.k.map(norm); });

  function score(e, text, toks) {
    var s = 0;
    e.nk.forEach(function (k) {
      var kt = k.trim();
      if (text.indexOf(k) > -1) { s += 3 + kt.split(" ").length * 1.5; return; }
      if (kt.indexOf(" ") < 0) {
        var ks = stem(kt);
        for (var i = 0; i < toks.length; i++) {
          if (stem(toks[i]) === ks) { s += 2; return; }
          if (kt.length >= 5 && Math.abs(toks[i].length - kt.length) <= 1 && lev(toks[i], kt) <= 1) { s += 1.5; return; }
        }
      }
    });
    return s;
  }

  var OFF = {
    math: ["I don't do math or calculations—I only answer questions about stream. Need help with a film, live channel or your account?"],
    rival: ["I don't know about other apps or streaming platforms. I can only help with stream—want to check what's on here?"],
    other: ["I don't know about things outside stream. Ask me about stream films, live TV, downloads, privacy or playback."]
  };

  function reply(raw) {
    var low = raw.toLowerCase();
    if (/(kill myself|suicide|end my life|want to die|hurt myself|self.?harm)/.test(low))
      return { t: "I'm really sorry you're feeling this way. I'm only a simple help assistant, but you deserve real support. Please talk to someone you trust, or contact your local emergency number or a crisis line in your country. You don't have to go through this alone." };
    if (/(stupid bot|idiot|useless|trash|dumb bot|fuck|shit|bitch|hate you|you suck)/.test(low))
      return { t: "I'm sorry this is frustrating. Tell me what on stream isn't working and I'll point you to the fix.", chips: CHIPS };

    var text = norm(raw), toks = text.trim().split(" ").filter(Boolean);

    // 1. Dynamic movie lookup (auto-updates from movies.json)
    for (var i = 0; i < data.movies.length; i++) {
      var m = data.movies[i];
      var tt = norm(m.title || "");
      if (tt.trim().length > 2 && text.indexOf(tt) > -1) {
        return { t: "Yes! " + m.title + (m.year ? " (" + m.year + ")" : "") + " is available on stream. [Open it](movie/?id=" + encodeURIComponent(m.id) + ")" };
      }
    }

    // 2. Dynamic channel & category lookup (auto-updates from channels.json)
    var channelList = getChannels();
    for (var j = 0; j < channelList.length; j++) {
      var ch = channelList[j];
      var cn = norm(ch.name || "");
      if (cn.trim().length > 2 && text.indexOf(cn) > -1) {
        if (/(wont play|not playing|broken|offline|error|not working|blank|buffering)/.test(text)) {
          return {
            t: "If **" + ch.name + "** isn't playing, its external stream may be temporarily offline or restricted in your region. Try another channel on [Live TV](live/) or tap **Report a problem with this channel** under the player.",
            chips: ["Live TV channels", "Report a problem"]
          };
        }
        var catText = ch.category ? " under **" + ch.category + "**" : "";
        return { t: "Yes! **" + ch.name + "** is on Live TV" + catText + ". Open [Live TV](live/) to watch.", chips: ["Live TV channels", "Channel won't play"] };
      }
    }

    // Match category queries dynamically (e.g. "music channels", "news channels", "sports & action")
    if (/\b(channel|channels|live|watch|stream)\b/.test(text) && !/(wont play|not playing|broken|offline|not working)/.test(text)) {
      var matchedCats = [];
      channelList.forEach(function (c) {
        if (!c.category) return;
        var catNorm = norm(c.category).trim();
        var catWords = catNorm.split(" ").filter(function (w) { return w.length > 2 && w !== "and"; });
        var hit = text.indexOf(" " + catNorm + " ") > -1 || catWords.some(function (w) { return toks.indexOf(w) > -1 || toks.indexOf(stem(w)) > -1; });
        if (hit && matchedCats.indexOf(c.category) < 0) matchedCats.push(c.category);
      });
      if (matchedCats.length) {
        var matchingCh = channelList.filter(function (c) { return matchedCats.indexOf(c.category) > -1; }).map(function (c) { return c.name; });
        return {
          t: "In **" + matchedCats.join(" / ") + "**, we have: " + matchingCh.join(", ") + ". Open [Live TV](live/) to watch.",
          chips: ["Live TV channels", "Channel won't play"]
        };
      }
    }

    // 3. Score stream KB entries BEFORE out-of-scope checks
    var best = null, bs = 0;
    KB.forEach(function (e) { var s = score(e, text, toks); if (s > bs) { bs = s; best = e; } });
    if (best && bs >= 2) return { t: typeof best.a === "function" ? best.a() : best.a, chips: best.chips };

    // 4. Out-of-scope guard (only runs if nothing on stream matched)
    if (/\d+\s*[+\-x×*\/÷]\s*\d+/.test(low) || /(calculate|square root|plus|minus|times|equation|algebra|physics|chemistry)/.test(low)) return { t: pick(OFF.math), chips: CHIPS };
    if (/(netflix|disney|hulu|prime video|amazon prime|hbo|apple tv|peacock|paramount|showmax|dstv|youtube tv|spotify|tiktok|instagram|whatsapp|facebook)/.test(low)) return { t: pick(OFF.rival), chips: CHIPS };
    if (/(joke|weather|president|capital of|recipe|homework|bitcoin|crypto|stock|lottery|girlfriend|boyfriend|marry|meaning of life|favorite|favourite|write (me )?(a|an|some)|poem|sing |sports? score|news today|who won|exam|test)/.test(low)) return { t: pick(OFF.other), chips: CHIPS };

    return { t: "I don't know that—I only answer questions about stream. Ask me about films, live channels, downloads, privacy or playback.", chips: CHIPS };
  }

  // ---------- Interface ----------
  function h(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; }
  function richText(box, s) {
    var re = /\[([^\]]+)\]\(([^)]+)\)/g, last = 0, m;
    while ((m = re.exec(s))) {
      if (m.index > last) box.appendChild(document.createTextNode(s.slice(last, m.index)));
      var a = h("a", "", m[1]); a.href = new URL(m[2], ROOT).href; box.appendChild(a);
      last = re.lastIndex;
    }
    if (last < s.length) box.appendChild(document.createTextNode(s.slice(last)));
  }

  var fab = h("button", "helper-fab glass"); fab.type = "button"; fab.setAttribute("aria-label", "Open help assistant"); fab.textContent = "💬 Help";
  var panel = h("div", "hp glass"); panel.hidden = true; panel.setAttribute("role", "dialog"); panel.setAttribute("aria-label", "Astra, help assistant");
  var head = h("div", "hp-head"), ttl = h("div", ""), close = h("button", "hp-x", "✕");
  ttl.appendChild(h("strong", "", "Astra")); ttl.appendChild(h("small", "", "stream's help assistant. Automated, and nothing you type is sent anywhere."));
  close.type = "button"; close.setAttribute("aria-label", "Close");
  head.appendChild(ttl); head.appendChild(close);
  var msgs = h("div", "hp-msgs"); msgs.setAttribute("aria-live", "polite");
  var chips = h("div", "hp-chips");
  var form = h("form", "hp-form"), input = h("input"), send = h("button", "", "Send");
  input.type = "text"; input.placeholder = "Ask a question…"; input.setAttribute("aria-label", "Your question"); input.autocomplete = "off"; input.maxLength = 200;
  send.type = "submit"; form.appendChild(input); form.appendChild(send);
  panel.appendChild(head); panel.appendChild(msgs); panel.appendChild(chips); panel.appendChild(form);

  function addMsg(text, who) {
    var b = h("div", "hp-m " + who); if (who === "bot") richText(b, text); else b.textContent = text;
    msgs.appendChild(b); msgs.scrollTop = msgs.scrollHeight; return b;
  }
  function setChips(list) {
    chips.innerHTML = "";
    (list || []).forEach(function (c) { var b = h("button", "", c); b.type = "button"; b.onclick = function () { ask(c); }; chips.appendChild(b); });
  }
  function ask(text) {
    text = text.trim(); if (!text) return;
    addMsg(text, "user"); setChips([]);
    var typing = addMsg("…", "bot");
    setTimeout(function () {
      var r = reply(text);
      msgs.removeChild(typing); addMsg(r.t, "bot"); setChips(r.chips || CHIPS);
    }, 350);
  }
  var started = false;
  function open() {
    panel.hidden = false; fab.hidden = true;
    if (!started) { started = true; addMsg("Hi! I'm Astra, stream's help assistant 👋 Ask me anything about stream—I don't cover outside topics.", "bot"); setChips(CHIPS); }
    setTimeout(function () { input.focus(); }, 50);
  }
  function shut() { panel.hidden = true; fab.hidden = false; }
  fab.onclick = open; close.onclick = shut;
  form.addEventListener("submit", function (e) { e.preventDefault(); var v = input.value; input.value = ""; ask(v); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !panel.hidden) shut(); });
  // No floating button: Astra opens from the Profile page and the Help page.
  document.addEventListener("DOMContentLoaded", function () { document.body.appendChild(panel); });
  if (document.body) document.body.appendChild(panel);
  window.StreamHelper = { open: open, reply: reply };
})();