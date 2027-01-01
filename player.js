// Flagship custom HTML5 & HLS video player for WatchStream (movies & live TV).
(function () {
  var HLS_CDN = "https://cdn.jsdelivr.net/npm/hls.js@1.5.17/dist/hls.min.js";
  var hlsLoading = null;

  function loadHls() {
    if (window.Hls) return Promise.resolve(window.Hls);
    if (hlsLoading) return hlsLoading;
    hlsLoading = new Promise(function (resolve, reject) {
      var s = document.createElement("script");
      s.src = HLS_CDN;
      s.async = true;
      s.onload = function () { resolve(window.Hls); };
      s.onerror = function () { reject(new Error("Could not load HLS playback engine")); };
      document.head.appendChild(s);
    });
    return hlsLoading;
  }

  function fmtTime(sec) {
    if (!isFinite(sec) || sec < 0) return "0:00";
    var total = Math.floor(sec);
    var h = Math.floor(total / 3600);
    var m = Math.floor((total % 3600) / 60);
    var s = total % 60;
    var ss = s < 10 ? "0" + s : "" + s;
    if (h > 0) return h + ":" + (m < 10 ? "0" + m : m) + ":" + ss;
    return m + ":" + ss;
  }

  function isHlsUrl(url) {
    return /\.m3u8(\?|#|$)/i.test(url || "");
  }

  function normalizeSources(list) {
    var arr = Array.isArray(list) ? list : [list];
    return arr
      .map(function (item, idx) {
        if (!item) return null;
        if (typeof item === "string") return { url: item, label: "Source " + (idx + 1) };
        if (item.url) return { url: item.url, label: item.label || ("Source " + (idx + 1)) };
        return null;
      })
      .filter(Boolean);
  }

  var ICONS = {
    play: '<svg viewBox="0 0 24 24" class="fill"><path d="M7 4.8v14.4L19 12z"/></svg>',
    pause: '<svg viewBox="0 0 24 24" class="fill"><rect x="6" y="4.8" width="4.2" height="14.4" rx="1.2"/><rect x="13.8" y="4.8" width="4.2" height="14.4" rx="1.2"/></svg>',
    back10: '<svg viewBox="0 0 24 24"><path d="M12 5a7 7 0 1 1-6.2 3.8M12 5l-3-3M12 5l-3 3"/><text x="12" y="15.5" text-anchor="middle" fill="currentColor" stroke="none" font-size="7.5" font-weight="700">10</text></svg>',
    fwd10: '<svg viewBox="0 0 24 24"><path d="M12 5a7 7 0 1 0 6.2 3.8M12 5l3-3M12 5l3 3"/><text x="12" y="15.5" text-anchor="middle" fill="currentColor" stroke="none" font-size="7.5" font-weight="700">10</text></svg>',
    vol: '<svg viewBox="0 0 24 24"><path d="M11 5L6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/></svg>',
    volLow: '<svg viewBox="0 0 24 24"><path d="M11 5L6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/></svg>',
    mute: '<svg viewBox="0 0 24 24"><path d="M11 5L6 9H3v6h3l5 4z"/><path d="M22 9l-6 6M16 9l6 6"/></svg>',
    pip: '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2"/><rect x="12" y="11" width="7" height="5" rx="1" fill="currentColor" stroke="none"/></svg>',
    theater: '<svg viewBox="0 0 24 24"><rect x="3" y="6" width="18" height="12" rx="2"/></svg>',
    fs: '<svg viewBox="0 0 24 24"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>',
    fsExit: '<svg viewBox="0 0 24 24"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/></svg>',
    reload: '<svg viewBox="0 0 24 24"><path d="M21 12a9 9 0 1 1-2.6-6.4L21 8M21 3v5h-5"/></svg>'
  };

  function create(container, opts) {
    opts = opts || {};
    var live = !!opts.live;
    var hls = null;
    var hideTimer = null;
    var pulseTimer = null;
    var sources = [];
    var sourceIndex = 0;
    var destroyed = false;
    var resumedOnce = false;
    var startAt = opts.startAt || 0;
    var embedEl = null;
    var lastTap = { time: 0, side: "" };

    container.classList.add("wp-root", "wp-paused", "wp-show");
    container.innerHTML =
      '<video class="wp-video" playsinline preload="metadata"></video>' +
      '<div class="wp-scrim-top"></div>' +
      '<div class="wp-scrim-bot"></div>' +
      '<div class="wp-top">' +
        '<div class="wp-top-meta">' +
          '<span class="wp-title"></span>' +
          (live ? '<span class="wp-live-tag">LIVE</span>' : "") +
        '</div>' +
        '<span class="wp-source-note">' + (live ? "HLS Broadcast" : "Public Domain · Internet Archive") + '</span>' +
      '</div>' +
      '<div class="wp-center">' +
        '<div class="wp-status" hidden><div class="wp-spinner"></div><span class="wp-status-text">Loading stream…</span></div>' +
        '<button type="button" class="wp-bigplay start" aria-label="Play">' + ICONS.play + '</button>' +
      '</div>' +
      '<div class="wp-pulse left" aria-hidden="true">−10s</div>' +
      '<div class="wp-pulse right" aria-hidden="true">+10s</div>' +
      '<div class="wp-controls">' +
        (live ? "" :
          '<div class="wp-seek-wrap">' +
            '<div class="wp-seek-track"><div class="wp-seek-buf"></div><div class="wp-seek-fill"></div><div class="wp-seek-knob"></div></div>' +
            '<input class="wp-seek" type="range" min="0" max="1000" value="0" step="1" aria-label="Seek timeline">' +
            '<div class="wp-seek-tip">0:00</div>' +
          '</div>') +
        '<div class="wp-row">' +
          '<div class="wp-group">' +
            '<button type="button" class="wp-btn" data-act="play" aria-label="Play">' + ICONS.play + '</button>' +
            (live
              ? '<button type="button" class="wp-btn" data-act="reload" aria-label="Reload live stream">' + ICONS.reload + '</button>'
              : '<button type="button" class="wp-btn" data-act="back10" aria-label="Back 10 seconds">' + ICONS.back10 + '</button>' +
                '<button type="button" class="wp-btn" data-act="fwd10" aria-label="Forward 10 seconds">' + ICONS.fwd10 + '</button>') +
            '<div class="wp-vol-wrap">' +
              '<button type="button" class="wp-btn" data-act="mute" aria-label="Mute">' + ICONS.vol + '</button>' +
              '<input class="wp-vol" type="range" min="0" max="1" step="0.05" value="1" aria-label="Volume">' +
            '</div>' +
            '<span class="wp-time">' + (live ? "Live broadcast" : "0:00 / 0:00") + '</span>' +
          '</div>' +
          '<div class="wp-group">' +
            (live ? "" : '<select class="wp-select wp-quality" aria-label="Video stream quality" hidden></select>') +
            (live ? "" :
              '<select class="wp-select wp-speed" aria-label="Playback speed">' +
                '<option value="0.75">0.75×</option>' +
                '<option value="1" selected>1×</option>' +
                '<option value="1.25">1.25×</option>' +
                '<option value="1.5">1.5×</option>' +
                '<option value="2">2×</option>' +
              '</select>') +
            (document.pictureInPictureEnabled ? '<button type="button" class="wp-btn" data-act="pip" aria-label="Picture in picture">' + ICONS.pip + '</button>' : "") +
            (opts.onTheater ? '<button type="button" class="wp-btn wp-theater-btn" data-act="theater" aria-label="Theater view">' + ICONS.theater + '</button>' : "") +
            '<button type="button" class="wp-btn" data-act="fs" aria-label="Fullscreen">' + ICONS.fs + '</button>' +
          '</div>' +
        '</div>' +
      '</div>' +
      '<div class="wp-error" hidden>' +
        '<h3>Unable to play this stream</h3>' +
        '<p class="wp-error-msg">The stream did not respond. Try again or use an alternate player.</p>' +
        '<div class="wp-error-actions"></div>' +
      '</div>';

    var video = container.querySelector(".wp-video");
    var titleEl = container.querySelector(".wp-title");
    var statusWrap = container.querySelector(".wp-status");
    var statusText = container.querySelector(".wp-status-text");
    var bigPlay = container.querySelector(".wp-bigplay");
    var pulseL = container.querySelector(".wp-pulse.left");
    var pulseR = container.querySelector(".wp-pulse.right");
    var playBtn = container.querySelector('[data-act="play"]');
    var muteBtn = container.querySelector('[data-act="mute"]');
    var volSlider = container.querySelector(".wp-vol");
    var timeEl = container.querySelector(".wp-time");
    var seekEl = container.querySelector(".wp-seek");
    var seekFill = container.querySelector(".wp-seek-fill");
    var seekKnob = container.querySelector(".wp-seek-knob");
    var seekBuf = container.querySelector(".wp-seek-buf");
    var seekTip = container.querySelector(".wp-seek-tip");
    var speedEl = container.querySelector(".wp-speed");
    var qualityEl = container.querySelector(".wp-quality");
    var theaterBtn = container.querySelector('[data-act="theater"]');
    var fsBtn = container.querySelector('[data-act="fs"]');
    var errEl = container.querySelector(".wp-error");
    var errMsg = container.querySelector(".wp-error-msg");
    var errActions = container.querySelector(".wp-error-actions");

    titleEl.textContent = opts.title || "";
    if (opts.poster) video.poster = opts.poster;

    function setLoading(show, msg) {
      statusWrap.hidden = !show;
      if (msg) statusText.textContent = msg;
      if (show) bigPlay.hidden = true;
    }

    function flashPulse(side) {
      var el = side === "left" ? pulseL : pulseR;
      el.classList.add("show");
      clearTimeout(pulseTimer);
      pulseTimer = setTimeout(function () {
        pulseL.classList.remove("show");
        pulseR.classList.remove("show");
      }, 480);
    }

    function destroyHls() {
      if (hls) {
        try { hls.destroy(); } catch (e) {}
        hls = null;
      }
    }

    function clearEmbed() {
      if (embedEl && embedEl.parentNode) embedEl.parentNode.removeChild(embedEl);
      embedEl = null;
    }

    function showControls() {
      container.classList.add("wp-show");
      container.classList.remove("wp-idle");
      clearTimeout(hideTimer);
      if (!video.paused) {
        hideTimer = setTimeout(function () {
          container.classList.remove("wp-show");
          container.classList.add("wp-idle");
        }, 2800);
      }
    }

    function syncQualityMenu() {
      if (!qualityEl) return;
      if (sources.length <= 1) {
        qualityEl.hidden = true;
        return;
      }
      qualityEl.innerHTML = "";
      sources.forEach(function (src, i) {
        var opt = document.createElement("option");
        opt.value = String(i);
        opt.textContent = src.label;
        if (i === sourceIndex) opt.selected = true;
        qualityEl.appendChild(opt);
      });
      qualityEl.hidden = false;
    }

    function showError(message, extraButtons) {
      setLoading(false);
      bigPlay.hidden = true;
      errMsg.textContent = message || "The stream failed to load.";
      errActions.innerHTML = "";

      var retryBtn = document.createElement("button");
      retryBtn.type = "button";
      retryBtn.className = "btn sm";
      retryBtn.textContent = "Retry";
      retryBtn.onclick = function () {
        errEl.hidden = true;
        if (sources.length) loadSourceAt(sourceIndex, true);
      };
      errActions.appendChild(retryBtn);

      if (extraButtons && extraButtons.length) {
        extraButtons.forEach(function (b) { errActions.appendChild(b); });
      }

      if (opts.embedUrl) {
        var embBtn = document.createElement("button");
        embBtn.type = "button";
        embBtn.className = "btn sm ghost";
        embBtn.textContent = "Use fallback player";
        embBtn.onclick = function () { openEmbed(opts.embedUrl); };
        errActions.appendChild(embBtn);
      }

      if (opts.onErrorActions) {
        opts.onErrorActions(errActions, {
          openEmbed: openEmbed,
          hideError: function () { errEl.hidden = true; }
        });
      }
      errEl.hidden = false;
    }

    function openEmbed(url) {
      destroyHls();
      clearEmbed();
      errEl.hidden = true;
      setLoading(false);
      bigPlay.hidden = true;
      try { video.pause(); } catch (e) {}
      embedEl = document.createElement("iframe");
      embedEl.className = "wp-embed";
      embedEl.src = url;
      embedEl.allow = "autoplay; fullscreen; picture-in-picture";
      embedEl.allowFullscreen = true;
      embedEl.title = opts.title || "WatchStream player";
      container.appendChild(embedEl);
    }

    function syncPlayState() {
      var playing = !video.paused && !video.ended;
      container.classList.toggle("wp-paused", !playing);
      playBtn.innerHTML = playing ? ICONS.pause : ICONS.play;
      playBtn.setAttribute("aria-label", playing ? "Pause" : "Play");
      bigPlay.hidden = playing || !errEl.hidden || !statusWrap.hidden;
      if (playing) showControls();
      else {
        clearTimeout(hideTimer);
        container.classList.add("wp-show");
        container.classList.remove("wp-idle");
      }
    }

    function syncMute() {
      var muted = video.muted || video.volume === 0;
      muteBtn.innerHTML = muted ? ICONS.mute : (video.volume < 0.5 ? ICONS.volLow : ICONS.vol);
      muteBtn.setAttribute("aria-label", muted ? "Unmute" : "Mute");
      volSlider.value = video.muted ? 0 : video.volume;
    }

    function togglePlay() {
      if (video.paused || video.ended) {
        var pr = video.play();
        if (pr && pr.catch) {
          pr.catch(function () { bigPlay.hidden = false; });
        }
      } else {
        video.pause();
      }
    }

    function seekBy(delta) {
      if (live) return;
      var d = isFinite(video.duration) && video.duration > 0 ? video.duration : video.currentTime + Math.max(0, delta);
      video.currentTime = Math.max(0, Math.min(d, video.currentTime + delta));
      flashPulse(delta < 0 ? "left" : "right");
      showControls();
    }

    function loadSourceAt(idx, autoplay, preserveTime) {
      if (destroyed) return;
      clearEmbed();
      destroyHls();
      errEl.hidden = true;
      sourceIndex = idx;
      syncQualityMenu();
      var item = sources[idx];
      var url = item && item.url;
      if (!url) {
        showError("No playable stream source was found.");
        return;
      }
      if (preserveTime && !live && isFinite(preserveTime) && preserveTime > 1) {
        startAt = preserveTime;
        resumedOnce = false;
      }
      setLoading(true, idx > 0 ? "Switching to backup stream…" : (live ? "Connecting to live broadcast…" : "Loading film…"));

      if (isHlsUrl(url)) {
        if (video.canPlayType("application/vnd.apple.mpegurl")) {
          video.src = url;
          video.load();
          if (autoplay) video.play().catch(function () { setLoading(false); bigPlay.hidden = false; });
        } else {
          loadHls().then(function (HlsLib) {
            if (destroyed) return;
            if (!HlsLib || !HlsLib.isSupported()) {
              showError("Your browser does not support HLS live streams.");
              return;
            }
            var netRecover = 0;
            var mediaRecover = 0;
            hls = new HlsLib({ enableWorker: true, lowLatencyMode: true, maxBufferLength: 30 });
            hls.loadSource(url);
            hls.attachMedia(video);
            hls.on(HlsLib.Events.MANIFEST_PARSED, function () {
              setLoading(false);
              if (autoplay) video.play().catch(function () { bigPlay.hidden = false; });
              else syncPlayState();
            });
            hls.on(HlsLib.Events.ERROR, function (_ev, data) {
              if (!data || !data.fatal) return;
              if (data.type === HlsLib.ErrorTypes.NETWORK_ERROR && netRecover < 2) {
                netRecover++;
                setLoading(true, "Reconnecting live stream…");
                hls.startLoad();
              } else if (data.type === HlsLib.ErrorTypes.MEDIA_ERROR && mediaRecover < 2) {
                mediaRecover++;
                hls.recoverMediaError();
              } else {
                tryNextOrFail("This live channel is temporarily unavailable or restricted in your region.");
              }
            });
          }).catch(function () {
            tryNextOrFail("Could not initialize the live stream player.");
          });
        }
      } else {
        video.src = url;
        video.load();
        if (autoplay) {
          video.play().catch(function () {
            setLoading(false);
            bigPlay.hidden = false;
          });
        }
      }
    }

    function tryNextOrFail(msg) {
      if (sourceIndex + 1 < sources.length) {
        loadSourceAt(sourceIndex + 1, true);
      } else {
        showError(msg);
      }
    }

    // Event bindings
    container.addEventListener("mousemove", showControls);
    container.addEventListener("touchstart", showControls, { passive: true });
    container.addEventListener("mouseleave", function () {
      if (!video.paused) {
        clearTimeout(hideTimer);
        container.classList.remove("wp-show");
      }
    });

    video.addEventListener("click", function (e) {
      if (!errEl.hidden) return;
      var rect = video.getBoundingClientRect();
      var side = e.clientX < rect.left + rect.width * 0.45 ? "left" : (e.clientX > rect.left + rect.width * 0.55 ? "right" : "mid");
      var now = Date.now();
      if (!live && side !== "mid" && lastTap.side === side && now - lastTap.time < 300) {
        lastTap = { time: 0, side: "" };
        seekBy(side === "left" ? -10 : 10);
        return;
      }
      lastTap = { time: now, side: side };
      togglePlay();
      showControls();
    });

    bigPlay.addEventListener("click", function (e) {
      e.stopPropagation();
      togglePlay();
    });
    playBtn.addEventListener("click", togglePlay);

    var reloadBtn = container.querySelector('[data-act="reload"]');
    if (reloadBtn) reloadBtn.addEventListener("click", function () { loadSourceAt(sourceIndex, true); });

    var backBtn = container.querySelector('[data-act="back10"]');
    if (backBtn) backBtn.addEventListener("click", function () { seekBy(-10); });

    var fwdBtn = container.querySelector('[data-act="fwd10"]');
    if (fwdBtn) fwdBtn.addEventListener("click", function () { seekBy(10); });

    muteBtn.addEventListener("click", function () {
      video.muted = !video.muted;
      if (!video.muted && video.volume === 0) video.volume = 0.8;
      syncMute();
    });
    volSlider.addEventListener("input", function () {
      video.volume = parseFloat(volSlider.value);
      video.muted = video.volume === 0;
      syncMute();
    });

    if (speedEl) {
      speedEl.addEventListener("change", function () {
        video.playbackRate = parseFloat(speedEl.value) || 1;
      });
    }

    if (qualityEl) {
      qualityEl.addEventListener("change", function () {
        var idx = parseInt(qualityEl.value, 10);
        if (!isNaN(idx) && sources[idx]) {
          var keepPlay = !video.paused;
          var keepTime = video.currentTime || 0;
          loadSourceAt(idx, keepPlay, keepTime);
        }
      });
    }

    if (theaterBtn && opts.onTheater) {
      theaterBtn.addEventListener("click", function () {
        var on = container.classList.toggle("wp-theater");
        opts.onTheater(on);
      });
    }

    var pipBtn = container.querySelector('[data-act="pip"]');
    if (pipBtn) {
      pipBtn.addEventListener("click", function () {
        if (document.pictureInPictureElement) document.exitPictureInPicture().catch(function () {});
        else if (video.requestPictureInPicture) video.requestPictureInPicture().catch(function () {});
      });
    }

    function toggleFs() {
      if (document.fullscreenElement) document.exitFullscreen().catch(function () {});
      else if (container.requestFullscreen) container.requestFullscreen().catch(function () {});
      else if (video.webkitEnterFullscreen) try { video.webkitEnterFullscreen(); } catch (e) {}
    }
    fsBtn.addEventListener("click", toggleFs);
    document.addEventListener("fullscreenchange", function () {
      fsBtn.innerHTML = document.fullscreenElement === container ? ICONS.fsExit : ICONS.fs;
    });

    if (seekEl) {
      seekEl.addEventListener("input", function () {
        if (!isFinite(video.duration) || !video.duration) return;
        var pct = parseFloat(seekEl.value) / 1000;
        video.currentTime = pct * video.duration;
        seekFill.style.width = (pct * 100) + "%";
        if (seekKnob) seekKnob.style.left = (pct * 100) + "%";
      });
      var seekWrap = container.querySelector(".wp-seek-wrap");
      seekWrap.addEventListener("mousemove", function (e) {
        if (!isFinite(video.duration) || !video.duration) return;
        var rect = seekWrap.getBoundingClientRect();
        var ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
        seekTip.textContent = fmtTime(ratio * video.duration);
        seekTip.style.left = (ratio * 100) + "%";
        seekTip.style.opacity = "1";
      });
      seekWrap.addEventListener("mouseleave", function () {
        seekTip.style.opacity = "0";
      });
    }

    video.addEventListener("loadedmetadata", function () {
      setLoading(false);
      if (!live && !resumedOnce && startAt > 5 && isFinite(video.duration) && startAt < video.duration - 20) {
        resumedOnce = true;
        try { video.currentTime = startAt; } catch (e) {}
      }
      if (!live) timeEl.textContent = fmtTime(video.currentTime) + " / " + fmtTime(video.duration);
      syncPlayState();
    });

    video.addEventListener("waiting", function () { setLoading(true, live ? "Buffering live stream…" : "Buffering…"); });
    video.addEventListener("canplay", function () { setLoading(false); syncPlayState(); });
    video.addEventListener("playing", function () { setLoading(false); errEl.hidden = true; syncPlayState(); });
    video.addEventListener("play", syncPlayState);
    video.addEventListener("pause", syncPlayState);
    video.addEventListener("ended", syncPlayState);
    video.addEventListener("volumechange", syncMute);

    video.addEventListener("timeupdate", function () {
      if (live) return;
      var d = video.duration || 0;
      var t = video.currentTime || 0;
      timeEl.textContent = fmtTime(t) + " / " + fmtTime(d);
      if (d > 0 && seekEl) {
        var pct = (t / d) * 100;
        seekFill.style.width = pct + "%";
        if (seekKnob) seekKnob.style.left = pct + "%";
        seekEl.value = Math.round(pct * 10);
      }
      if (opts.onProgress && d > 10) opts.onProgress(t, d);
    });

    video.addEventListener("progress", function () {
      if (live || !seekBuf || !video.duration || !video.buffered.length) return;
      try {
        var end = video.buffered.end(video.buffered.length - 1);
        seekBuf.style.width = Math.min(100, (end / video.duration) * 100) + "%";
      } catch (e) {}
    });

    video.addEventListener("error", function () {
      if (embedEl) return;
      tryNextOrFail(live
        ? "This live channel failed to load. It may be offline or blocked by your network."
        : "This video file could not be played directly. Try the fallback player below.");
    });

    function onKey(e) {
      if (destroyed) return;
      var tag = (e.target && e.target.tagName) || "";
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.key === " " || e.key.toLowerCase() === "k") { e.preventDefault(); togglePlay(); }
      else if (e.key.toLowerCase() === "m") { video.muted = !video.muted; syncMute(); showControls(); }
      else if (e.key.toLowerCase() === "f") { toggleFs(); }
      else if (e.key === "ArrowUp") { e.preventDefault(); video.muted = false; video.volume = Math.min(1, video.volume + 0.1); syncMute(); showControls(); }
      else if (e.key === "ArrowDown") { e.preventDefault(); video.volume = Math.max(0, video.volume - 0.1); syncMute(); showControls(); }
      else if (!live && e.key === "ArrowLeft") { e.preventDefault(); seekBy(-10); }
      else if (!live && e.key === "ArrowRight") { e.preventDefault(); seekBy(10); }
    }
    document.addEventListener("keydown", onKey);

    syncMute();
    syncPlayState();

    var api = {
      video: video,
      play: function () { return video.play(); },
      pause: function () { video.pause(); },
      openEmbed: openEmbed,
      setTitle: function (t) { titleEl.textContent = t || ""; },
      load: function (list, loadOpts) {
        loadOpts = loadOpts || {};
        sources = normalizeSources(list);
        resumedOnce = false;
        if (loadOpts.startAt != null) startAt = loadOpts.startAt;
        if (loadOpts.title != null) titleEl.textContent = loadOpts.title;
        if (loadOpts.poster != null) video.poster = loadOpts.poster;
        if (loadOpts.embedUrl !== undefined) opts.embedUrl = loadOpts.embedUrl;
        loadSourceAt(0, !!loadOpts.autoplay);
      },
      destroy: function () {
        destroyed = true;
        clearTimeout(hideTimer);
        clearTimeout(pulseTimer);
        document.removeEventListener("keydown", onKey);
        destroyHls();
        clearEmbed();
        try { video.pause(); video.removeAttribute("src"); video.load(); } catch (e) {}
      }
    };

    if (opts.src) api.load(opts.src, { autoplay: !!opts.autoplay });
    return api;
  }

  window.WatchStreamPlayer = { create: create, formatTime: fmtTime };
})();
