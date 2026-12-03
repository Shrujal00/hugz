(function () {
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var fine = window.matchMedia("(pointer: fine)").matches;

  var colors = { coral: "#ff5e57", sun: "#ffc53d", mint: "#2ee6a6", sky: "#3da9ff", grape: "#9b7bff", pink: "#ff6fcf", orange: "#ff8a3d" };
  var shapes = {
    circle: '<circle cx="50" cy="52" r="38"/>',
    squircle: '<rect x="13" y="15" width="74" height="74" rx="28"/>',
    arch: '<path d="M14 90V54a36 36 0 0 1 72 0v36z"/>',
    pill: '<rect x="6" y="26" width="88" height="58" rx="29"/>',
    egg: '<path d="M50 12c21 0 38 17 38 40 0 23-17 38-38 38S12 75 12 52c0-23 17-40 38-40z"/>',
    tilt: '<rect x="15" y="17" width="70" height="70" rx="20" transform="rotate(-9 50 52)"/>',
    drop: '<path d="M50 8C58 20 86 40 86 62a36 36 0 0 1-72 0C14 40 42 20 50 8z"/>',
    blob: '<path d="M52 16c22 0 36 16 36 38 0 20-14 34-38 34S12 76 12 56c0-22 18-40 40-40z"/>',
    clover: '<circle cx="36" cy="38" r="22"/><circle cx="64" cy="38" r="22"/><circle cx="36" cy="66" r="22"/><circle cx="64" cy="66" r="22"/>'
  };
  function eye(x, y, w, h) { return '<rect class="eye" x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="' + w / 2 + '" fill="#0a0a0a"/>'; }
  document.querySelectorAll("[data-hug]").forEach(function (el) {
    var p = el.getAttribute("data-hug").split(" ");
    el.innerHTML = '<svg viewBox="0 0 100 100" width="100%" height="100%" aria-hidden="true"><g fill="' + colors[p[0]] + '">' + shapes[p[1]] + "</g>" + eye(35.5, 38, 8.5, 15) + eye(56, 38, 8.5, 15) + "</svg>";
  });
  document.querySelectorAll("[data-face]").forEach(function (el) {
    el.innerHTML = '<svg viewBox="0 0 100 100" width="100%" height="100%" aria-hidden="true"><circle cx="50" cy="50" r="40" fill="#f6f5f8"/>' + eye(31, 40, 9, 16) + eye(60, 40, 9, 16) + "</svg>";
  });

  var pointer = null;
  var lastMove = 0;
  addEventListener("pointermove", function (e) { pointer = { x: e.clientX, y: e.clientY }; lastMove = performance.now(); }, { passive: true });
  document.addEventListener("pointerleave", function () { pointer = null; });
  if (!reduce) (function () {
    var items = [], win = document.getElementById("window"), winBox = null;
    document.querySelectorAll("[data-hug] svg, [data-face] svg").forEach(function (svg) {
      var eyes = Array.prototype.slice.call(svg.querySelectorAll(".eye"));
      eyes.forEach(function (r) { r.style.transformBox = "fill-box"; r.style.transformOrigin = "center"; });
      var it = { svg: svg, eyes: eyes, cx: 0, cy: 0, w: 0, visible: false, x: 0, y: 0, ax: 99, ay: 99, as: 99, next: performance.now() + 1200 + Math.random() * 4000, blink: 0 };
      svg.__hug = it; items.push(it);
    });
    function measure() {
      var sx = scrollX, sy = scrollY;
      for (var i = 0; i < items.length; i++) {
        var it = items[i], r = it.svg.getBoundingClientRect();
        it.cx = r.left + sx + r.width / 2; it.cy = r.top + sy + r.height * 0.45; it.w = r.width;
      }
      if (win) { var wr = win.getBoundingClientRect(); winBox = { cx: wr.left + sx + wr.width / 2, cy: wr.top + sy + wr.height / 2, hw: wr.width / 2, hh: wr.height / 2 }; }
    }
    var queued = 0;
    function queueMeasure() { clearTimeout(queued); queued = setTimeout(measure, 150); }
    addEventListener("resize", queueMeasure);
    addEventListener("load", measure);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);
    setInterval(function () { requestAnimationFrame(measure); }, 2000);
    measure();
    var io = new IntersectionObserver(function (es) { es.forEach(function (e) { e.target.__hug.visible = e.isIntersecting; }); }, { rootMargin: "120px" });
    items.forEach(function (it) { io.observe(it.svg); });

    var tilt = { x: 0, y: 0 }, tiltShown = { x: 99, y: 99 }, last = 0;
    function tick(now) {
      var dt = Math.min(0.05, (now - (last || now)) / 1000); last = now;
      var k = 1 - Math.pow(0.1, dt / 0.16), sx = scrollX, sy = scrollY;
      var px = pointer ? pointer.x + sx : 0, py = pointer ? pointer.y + sy : 0;
      for (var i = 0; i < items.length; i++) {
        var it = items[i];
        if (!it.visible) continue;
        var tx = 0, ty = 0, idle = !pointer || now - lastMove > 2200;
        if (!idle) {
          var dx = px - it.cx, dy = py - it.cy, d = Math.sqrt(dx * dx + dy * dy) || 1;
          var reach = Math.min(1, d / Math.max(140, it.w * 2));
          tx = dx / d * 7 * reach; ty = dy / d * 5.6 * reach;
        } else {
          if (now >= (it.wn || 0)) {
            var ang = Math.random() * Math.PI * 2, mag = Math.random() < 0.25 ? 0 : 0.55 + Math.random() * 0.45;
            it.wx = Math.cos(ang) * 7 * mag; it.wy = Math.sin(ang) * 5.6 * mag;
            it.wn = now + 700 + Math.random() * 2300;
          }
          tx = it.wx || 0; ty = it.wy || 0;
        }
        var kk = idle ? 1 - Math.pow(0.1, dt / 0.32) : k;
        it.x += (tx - it.x) * kk; it.y += (ty - it.y) * kk;
        var s = 1;
        if (now >= it.next && !it.blink) it.blink = now;
        if (it.blink) {
          var t = (now - it.blink) / 160;
          s = t >= 1 ? 1 : Math.max(0.08, Math.abs(1 - 2 * t));
          if (t >= 1) { it.blink = 0; it.next = Math.random() < 0.2 ? now + 180 : now + 2200 + Math.random() * 4200; }
        }
        if (Math.abs(it.x - it.ax) < 0.02 && Math.abs(it.y - it.ay) < 0.02 && s === it.as) continue;
        it.ax = it.x; it.ay = it.y; it.as = s;
        var tf = "translate(" + it.x.toFixed(2) + "px," + it.y.toFixed(2) + "px) scaleY(" + s.toFixed(3) + ")";
        for (var j = 0; j < it.eyes.length; j++) it.eyes[j].style.transform = tf;
      }
      if (win && fine && winBox) {
        var gx = 0, gy = 0;
        if (pointer && Math.abs(py - winBox.cy) < innerHeight) {
          gx = Math.max(-1, Math.min(1, (px - winBox.cx) / winBox.hw));
          gy = Math.max(-1, Math.min(1, (py - winBox.cy) / winBox.hh));
        }
        var k2 = 1 - Math.pow(0.1, dt / 0.4);
        tilt.x += (gx - tilt.x) * k2; tilt.y += (gy - tilt.y) * k2;
        if (Math.abs(tilt.x - tiltShown.x) > 0.002 || Math.abs(tilt.y - tiltShown.y) > 0.002) {
          tiltShown.x = tilt.x; tiltShown.y = tilt.y;
          win.style.transform = "rotateY(" + (tilt.x * 2).toFixed(3) + "deg) rotateX(" + (-tilt.y * 2).toFixed(3) + "deg)";
        }
      }
      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  })();

  function buildMarquee(track) {
    var originals = track.__orig || (track.__orig = Array.prototype.slice.call(track.children));
    track.innerHTML = "";
    originals.forEach(function (n) { track.appendChild(n); });
    var setWidth = track.scrollWidth || 1, need = track.parentElement.clientWidth + 200, copies = Math.max(1, Math.ceil(need / setWidth));
    for (var c = 1; c < copies; c++) originals.forEach(function (n) { var k = n.cloneNode(true); k.setAttribute("aria-hidden", "true"); track.appendChild(k); });
    Array.prototype.slice.call(track.children).forEach(function (n) { var k = n.cloneNode(true); k.setAttribute("aria-hidden", "true"); track.appendChild(k); });
    track.style.animationDuration = (setWidth * copies / 55).toFixed(1) + "s";
  }
  var marquees = document.querySelectorAll(".marquee .track");
  marquees.forEach(buildMarquee);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { marquees.forEach(buildMarquee); });
  var mqTimer = 0;
  addEventListener("resize", function () { clearTimeout(mqTimer); mqTimer = setTimeout(function () { marquees.forEach(buildMarquee); }, 200); });

  var reel = document.getElementById("reel"), sound = document.getElementById("sound");
  if (reel) {
    var inView = false;
    function inFocus() {
      return inView && document.visibilityState === "visible" && document.hasFocus();
    }
    function sync() {
      if (inFocus()) { var p = reel.play(); if (p && p.catch) p.catch(function () {}); }
      else if (!reel.paused) reel.pause();
    }
    if (reduce) { reel.controls = true; }
    else {
      new IntersectionObserver(function (es) {
        es.forEach(function (e) { inView = e.isIntersecting && e.intersectionRatio >= 0.6; });
        sync();
      }, { threshold: [0, 0.6, 1] }).observe(reel);
      document.addEventListener("visibilitychange", sync);
      addEventListener("focus", sync);
      addEventListener("blur", sync);
    }
    sound.addEventListener("click", function () {
      reel.muted = !reel.muted;
      if (!reel.muted && reel.paused && (reduce || inFocus())) reel.play().catch(function () {});
      sound.setAttribute("aria-pressed", String(!reel.muted));
      sound.querySelector("span").textContent = reel.muted ? "Sound off" : "Sound on";
      sound.querySelector(".on").style.display = reel.muted ? "none" : "";
      sound.querySelector(".off").style.display = reel.muted ? "" : "none";
    });
  }

  var demo = document.getElementById("demoVideo"), demoPlay = document.getElementById("demoPlay");
  if (demo && demoPlay) {
    demoPlay.addEventListener("click", function () {
      var src = demo.getAttribute("data-src");
      document.getElementById("demoBox").classList.add("on");
      demo.controls = true;
      if (reel && !reel.paused) reel.pause();
      function go() { var p = demo.play(); if (p && p.catch) p.catch(function () {}); }
      if (demo.canPlayType("application/vnd.apple.mpegurl")) { demo.src = src; go(); return; }
      var s = document.createElement("script");
      s.src = "https://cdn.jsdelivr.net/npm/hls.js@1.7.4/dist/hls.min.js";
      s.onload = function () {
        if (window.Hls && window.Hls.isSupported()) {
          var h = new window.Hls({ capLevelToPlayerSize: true });
          h.loadSource(src);
          h.attachMedia(demo);
          h.on(window.Hls.Events.MANIFEST_PARSED, go);
        } else { demo.src = src; go(); }
      };
      document.head.appendChild(s);
    });
  }

  var board = document.getElementById("board"), chores = board ? Array.prototype.slice.call(board.querySelectorAll(".chore")) : [];
  var messy = [[0.02, 0.02, -9], [0.42, 0.10, 7], [0.10, 0.36, 5], [0.46, 0.46, -6], [0.04, 0.68, -3]];
  function boardGeom() {
    var W = board.clientWidth, H = board.clientHeight, cw = chores[0].offsetWidth, ch = chores[0].offsetHeight;
    return {
      messy: messy.map(function (m) { return [m[0] * (W - cw) / 0.5 * 0.5 + 18, m[1] * (H - ch) / 0.75 * 0.75, m[2]]; }),
      neat: chores.map(function (_, i) { return [W - cw - 6, 6 + i * (ch + 12), 0]; })
    };
  }
  function place(el, x, y, r) { el.style.transform = "translate(" + x + "px," + y + "px) rotate(" + r + "deg)"; }
  if (board && chores.length) {
    var g0 = boardGeom();
    chores.forEach(function (c, i) { place(c, g0.neat[i][0], g0.neat[i][1], 0); var st = c.querySelector(".st"); st.textContent = "Done"; st.className = "st done"; });
    board.querySelector(".all-done").style.opacity = 1;
  }

  (function () {
    var wrap = document.getElementById("navlinks"); if (!wrap) return;
    var pill = wrap.querySelector(".nav-pill"), links = Array.prototype.slice.call(wrap.querySelectorAll("a")), active = null;
    function moveTo(a) {
      links.forEach(function (l) { l.classList.toggle("on", l === a); });
      if (!a) { pill.style.opacity = 0; return; }
      pill.style.opacity = 1;
      pill.style.width = a.offsetWidth + "px";
      pill.style.transform = "translateX(" + a.offsetLeft + "px)";
      pill.style.setProperty("--pc", getComputedStyle(a).getPropertyValue("--c"));
    }
    links.forEach(function (a) {
      a.addEventListener("pointerenter", function () { moveTo(a); });
      a.addEventListener("focus", function () { moveTo(a); });
    });
    wrap.addEventListener("pointerleave", function () { moveTo(active); });
    var targets = links.map(function (a) { return document.querySelector(a.getAttribute("href")); });
    var spy = new IntersectionObserver(function () {
      var mid = innerHeight * 0.45, found = null;
      targets.forEach(function (t, i) { if (t) { var r = t.getBoundingClientRect(); if (r.top < mid && r.bottom > mid) found = links[i]; } });
      if (found !== active) { active = found; if (!wrap.matches(":hover")) moveTo(active); }
    }, { threshold: [0, 0.25, 0.5, 0.75, 1] });
    targets.forEach(function (t) { if (t) spy.observe(t); });
  })();

  var nav = document.getElementById("nav"), progress = document.getElementById("progress");
  function onScroll() {
    nav.classList.toggle("scrolled", scrollY > 30);
    var max = document.documentElement.scrollHeight - innerHeight;
    progress.style.transform = "scaleX(" + (max > 0 ? scrollY / max : 0) + ")";
  }
  addEventListener("scroll", onScroll, { passive: true }); onScroll();

  document.querySelectorAll(".card").forEach(function (c) {
    c.addEventListener("pointermove", function (e) {
      var r = c.getBoundingClientRect();
      c.style.setProperty("--mx", e.clientX - r.left + "px");
      c.style.setProperty("--my", e.clientY - r.top + "px");
    });
    c.addEventListener("pointerleave", function () { c.style.setProperty("--mx", "-400px"); c.style.setProperty("--my", "-400px"); });
  });

  var form = document.getElementById("join"), note = document.getElementById("note");
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var email = document.getElementById("email").value.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { note.textContent = "That email doesn't look right. Check it and try again."; note.style.color = "var(--coral)"; return; }
    var button = form.querySelector("button[type=submit]");
    button.disabled = true;
    note.className = "note"; note.style.color = ""; note.textContent = "Adding you…";
    fetch("/api/waitlist", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: email, company: form.querySelector(".hp").value, source: "website" })
    })
      .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, d: d }; }); })
      .then(function (res) {
        if (!res.ok) throw new Error(res.d && res.d.error);
        form.classList.add("done");
        note.className = "note ok";
        note.textContent = res.d.message || "You're on the list.";
        document.querySelectorAll(".crew span").forEach(function (el, i) {
          el.classList.remove("hop"); void el.offsetWidth;
          el.style.animationDelay = i * 70 + "ms"; el.classList.add("hop");
        });
      })
      .catch(function (err) {
        button.disabled = false;
        note.textContent = (err && err.message) || "Couldn't add you just now. Try again in a minute.";
        note.style.color = "var(--coral)";
      });
  });

  document.querySelectorAll("[data-type]").forEach(function (b) { b.textContent = b.dataset.type; });
  document.querySelectorAll(".note-text").forEach(function (b) { b.textContent = b.dataset.text; });
  document.querySelectorAll(".track3 .amt").forEach(function (a) { a.textContent = "$120"; });

  if (reduce || typeof window.anime !== "function") return;
  var A = window.anime;

  if (fine) document.querySelectorAll(".magnetic").forEach(function (b) {
    b.addEventListener("pointermove", function (e) {
      var r = b.getBoundingClientRect();
      A.remove(b);
      A({ targets: b, translateX: (e.clientX - r.left - r.width / 2) * 0.25, translateY: (e.clientY - r.top - r.height / 2) * 0.35, duration: 400, easing: "easeOutQuad" });
    });
    b.addEventListener("pointerleave", function () { A.remove(b); A({ targets: b, translateX: 0, translateY: 0, duration: 900, easing: "easeOutElastic(1, .4)" }); });
  });

  A.set(".reveal-up, .hero h1, #window", { opacity: 0 });
  A.timeline({ easing: "easeOutExpo" })
    .add({ targets: ".hero .pill", opacity: [0, 1], translateY: [20, 0], duration: 800 })
    .add({ targets: ".hero h1", opacity: [0, 1], translateY: [40, 0], duration: 1200 }, "-=500")
    .add({ targets: ".hero .lede, .hero .ctas, .hero .hero-meta, .hero .plat-wrap, .hero .powered", opacity: [0, 1], translateY: [24, 0], duration: 1000, delay: A.stagger(120) }, "-=900")
    .add({ targets: "#window", opacity: [0, 1], translateY: [120, 0], scale: [0.92, 1], duration: 1600 }, "-=800")
    .add({ targets: ".big-face", opacity: [0, 1], translateY: [60, 0], scale: [0.3, 1], duration: 1400, easing: "easeOutElastic(1, .55)" }, "-=1200")
    .add({ targets: ".float", opacity: [0, 1], scale: [0, 1], duration: 1000, delay: A.stagger(120), easing: "easeOutBack" }, "-=1000");
  A({ targets: ".float", translateY: function (_, i) { return [0, i % 2 ? 14 : -14]; }, rotate: function (_, i) { return [0, i % 2 ? -8 : 8]; }, duration: function () { return A.random(2600, 3600); }, direction: "alternate", loop: true, easing: "easeInOutSine", delay: 2200 });
  A({ targets: ".big-face > span", translateY: [0, -14], duration: 2400, direction: "alternate", loop: true, easing: "easeInOutSine", delay: 2400 });
  document.querySelectorAll(".aurora i").forEach(function (b, i) {
    A({ targets: b, translateX: [0, A.random(-140, 140)], translateY: [0, A.random(-90, 90)], scale: [1, A.random(85, 125) / 100], duration: A.random(7000, 11000), direction: "alternate", loop: true, easing: "easeInOutSine", delay: i * 300 });
  });

  if (board && chores.length) (function () {
    var done = board.querySelector(".all-done");
    function setSt(c, text, cls) { var st = c.querySelector(".st"); st.textContent = text; st.className = "st" + (cls ? " " + cls : ""); }
    function run() {
      var g = boardGeom();
      chores.forEach(function (c, i) {
        c.style.transform = "";
        A.set(c, { translateX: g.messy[i][0], translateY: g.messy[i][1], rotate: g.messy[i][2], opacity: 1 });
        A.set(c.querySelector(".flyer"), { opacity: 0, translateX: -220, translateY: -160, rotate: -40, scale: 0.6 });
        setSt(c, "To do");
      });
      A.set(done, { opacity: 0, translateY: 20 });
      var tl = A.timeline({ easing: "easeOutExpo", complete: function () { setTimeout(run, 2600); } });
      tl.add({ targets: chores, opacity: [0, 1], scale: [0.85, 1], duration: 700, delay: A.stagger(80) });
      chores.forEach(function (c, i) {
        var f = c.querySelector(".flyer");
        tl.add({ targets: f, opacity: [0, 1], translateX: 0, translateY: 0, rotate: 0, scale: 1, duration: 900, easing: "easeOutElastic(1, .65)",
            begin: function () { setSt(c, "Working", "work"); } }, i === 0 ? "+=200" : "-=250")
          .add({ targets: c, translateX: g.neat[i][0], translateY: g.neat[i][1], rotate: 0, duration: 800, easing: "easeInOutExpo",
            begin: function () { setSt(c, "Done", "done"); } }, "+=350");
      });
      tl.add({ targets: done, opacity: [0, 1], translateY: [20, 0], duration: 800, easing: "easeOutBack" }, "+=100")
        .add({ targets: done.querySelector(".face-big"), scale: [1, 1.15, 1], duration: 600, easing: "easeInOutSine" }, "-=300")
        .add({ targets: chores, opacity: [1, 0], translateY: "+=20", duration: 500, delay: A.stagger(60), easing: "easeInQuad" }, "+=1600")
        .add({ targets: done, opacity: [1, 0], duration: 400, easing: "easeInQuad" }, "-=300");
    }
    run();
  })();

  var steps = document.querySelectorAll("#msgs [data-step]"), ticks = document.querySelectorAll("#msgs [data-tick]");
  function playChat() {
    A.set(steps, { opacity: 0, translateY: 14 });
    A.set(ticks, { opacity: 0, translateX: -10 });
    A.timeline({ easing: "easeOutExpo", complete: function () { setTimeout(playChat, 3200); } })
      .add({ targets: steps[0], opacity: 1, translateY: 0, duration: 600 }, 600)
      .add({ targets: steps[1], opacity: 1, translateY: 0, duration: 600 }, 1700)
      .add({ targets: steps[2], opacity: 1, translateY: 0, duration: 600 }, 2700)
      .add({ targets: ticks, opacity: 1, translateX: 0, duration: 500, delay: A.stagger(550) }, 2900)
      .add({ targets: steps[3], opacity: 1, translateY: 0, duration: 600 }, 4800)
      .add({ targets: "#msgs .calling", scale: [1, 1.05, 1, 1.05, 1], duration: 1400, easing: "easeInOutSine" }, 5400);
  }
  if (steps.length) playChat();

  function once(selector, play, threshold) {
    document.querySelectorAll(selector).forEach(function (el) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) { if (en.isIntersecting) { io.disconnect(); play(el); } });
      }, { threshold: threshold || 0.25 });
      io.observe(el);
    });
  }

  once(".lineup", function (el) {
    var items = el.children;
    A({ targets: items, opacity: [0, 1], translateY: [70, 0], rotate: function () { return [A.random(-30, 30), A.random(-7, 7)]; }, scale: [0.5, 1], duration: 1300, delay: A.stagger(70), easing: "easeOutElastic(1, .6)",
      complete: function () { A({ targets: items, translateY: function (_, i) { return i % 2 ? [0, -12] : [0, 10]; }, duration: function () { return A.random(1800, 2600); }, direction: "alternate", loop: true, easing: "easeInOutSine" }); } });
  }, 0.3);
  once(".intro-card", function (el) {
    A({ targets: el, opacity: [0, 1], translateY: [60, 0], scale: [0.96, 1], duration: 1300, easing: "easeOutExpo" });
    A({ targets: el.querySelectorAll(".mini"), scale: [0, 1], opacity: [0, 1], duration: 1200, delay: A.stagger(110, { start: 300 }), easing: "easeOutElastic(1, .55)",
      complete: function () { A({ targets: el.querySelectorAll(".mini"), translateY: function (_, i) { return [0, i % 2 ? 16 : -16]; }, rotate: function (_, i) { return [0, i % 2 ? -6 : 6]; }, duration: function () { return A.random(2400, 3400); }, direction: "alternate", loop: true, easing: "easeInOutSine" }); } });
  }, 0.25);

  var swap = document.getElementById("swap"), kids = Array.prototype.slice.call(swap.children), wi = 0, widths = [];
  function measureWords() {
    widths = kids.map(function (k) { var r = document.createRange(); r.selectNodeContents(k); return Math.ceil(r.getBoundingClientRect().width) + 2; });
    swap.style.width = widths[wi] + "px";
    alignSwap();
  }
  var swapShift = 0;
  function alignSwap() {
    var before = swap.previousSibling;
    if (!before || before.nodeType !== 3) return;
    var r1 = document.createRange(); r1.selectNodeContents(before);
    var r2 = document.createRange(); r2.selectNodeContents(kids[wi]);
    var a = r1.getBoundingClientRect(), b = r2.getBoundingClientRect();
    if (!a.height || !b.height) return;
    swapShift -= (b.bottom - a.bottom);
    swap.style.transform = "translateY(" + swapShift.toFixed(2) + "px)";
  }
  measureWords();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(measureWords);
  if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener("loadingdone", function () { requestAnimationFrame(measureWords); });
  addEventListener("load", function () { requestAnimationFrame(measureWords); });
  [300, 900, 1600, 3000].forEach(function (t) { setTimeout(function () { requestAnimationFrame(alignSwap); }, t); });
  addEventListener("resize", function () { swapShift = 0; swap.style.transform = ""; requestAnimationFrame(measureWords); });
  function nextWord() {
    if (document.hidden) { setTimeout(nextWord, 1000); return; }
    wi++;
    A.remove(kids); A.remove(swap);
    A({ targets: kids, translateY: (-wi * 100) + "%", duration: 800, easing: "easeInOutExpo" });
    A({ targets: swap, width: widths[wi], duration: 800, easing: "easeInOutExpo",
      complete: function () {
        if (wi === kids.length - 1) { wi = 0; A.set(kids, { translateY: "0%" }); }
        alignSwap();
        setTimeout(nextWord, 1000);
      } });
  }
  setTimeout(nextWord, 1800);
  once(".rotator h2", function (h) { A({ targets: h, opacity: [0, 1], scale: [0.9, 1], duration: 1200, easing: "easeOutExpo" }); }, 0.4);

  A.set(".head, .card, .step, .chip, .stat, .final-card, .toast, .phone, .lineup > span", { opacity: 0 });
  document.querySelectorAll(".head").forEach(function (h) {
    once("#" + (h.closest("section").id || "x") + " .head", function (el) {
      A({ targets: el, opacity: [0, 1], translateY: [40, 0], duration: 1100, easing: "easeOutExpo" });
    }, 0.4);
  });
  once(".bento", function (el) {
    A({ targets: el.querySelectorAll(".card"), opacity: [0, 1], translateY: [70, 0], scale: [0.96, 1], duration: 1200, delay: A.stagger(90), easing: "easeOutExpo" });
    A({ targets: el.querySelectorAll(".card .tag"), scale: [0, 1], rotate: [-30, 0], duration: 1300, delay: A.stagger(90, { start: 300 }), easing: "easeOutElastic(1, .55)" });
  }, 0.1);

  var demos = {
    mail: function (c) {
      var tags = c.querySelectorAll(".mail em"), rows = c.querySelectorAll(".mail");
      return A.timeline({ loop: true })
        .add({ targets: tags, opacity: [0, 0], duration: 10 })
        .add({ targets: rows, translateX: [-16, 0], opacity: [0.3, 1], duration: 500, delay: A.stagger(120), easing: "easeOutExpo" })
        .add({ targets: tags, opacity: [0, 1], scale: [0.6, 1], duration: 500, delay: A.stagger(500), easing: "easeOutBack" })
        .add({ targets: rows[2], opacity: [1, 0.35], duration: 600, easing: "linear" }, "-=300")
        .add({ duration: 2200 });
    },
    week: function (c) {
      return A.timeline({ loop: true })
        .add({ targets: c.querySelector(".slot"), translateY: [-60, 0], opacity: [0, 1], scale: [0.8, 1], duration: 900, easing: "easeOutElastic(1, .7)" })
        .add({ duration: 2400 })
        .add({ targets: c.querySelector(".slot"), opacity: [1, 0], duration: 400, easing: "linear" });
    },
    bill: function (c) {
      var pay = c.querySelector(".pay");
      return A.timeline({ loop: true })
        .add({ targets: pay, scale: [1, 1.08, 1], duration: 900, easing: "easeInOutSine", begin: function () { pay.textContent = "Approve"; pay.style.background = "var(--orange)"; } })
        .add({ targets: pay, scale: [1, 0.9, 1], duration: 400, easing: "easeOutQuad", complete: function () { pay.textContent = "Paid ✓"; pay.style.background = "var(--mint)"; } }, "+=500")
        .add({ duration: 2400 });
    },
    refund: function (c) {
      var o = { v: 0 }, amt = c.querySelector(".amt");
      return A.timeline({ loop: true })
        .add({ targets: c.querySelector(".bar i"), scaleX: [0, 1], duration: 2600, easing: "easeInOutQuart" })
        .add({ targets: o, v: [0, 120], round: 1, duration: 2600, easing: "easeInOutQuart", update: function () { amt.textContent = "$" + o.v; } }, 0)
        .add({ duration: 2000 });
    },
    times: function (c) {
      var spans = c.querySelectorAll(".times span"), i = 0;
      return A({ targets: {}, duration: 900, loop: true, loopComplete: function () {
        spans.forEach(function (s) { s.classList.remove("pick"); });
        var s = spans[i++ % spans.length]; s.classList.add("pick");
        A({ targets: s, scale: [0.85, 1], duration: 500, easing: "easeOutBack" });
      } });
    },
    form: function (c) {
      var fields = c.querySelectorAll("[data-type]"), cap = c.querySelector(".captcha");
      var tl = A.timeline({ loop: true });
      fields.forEach(function (b) {
        var text = b.dataset.type, o = { n: 0 };
        tl.add({ targets: o, n: [0, text.length], round: 1, duration: text.length * 70, easing: "linear",
          begin: function () { b.textContent = ""; }, update: function () { b.textContent = text.slice(0, o.n); } });
      });
      tl.add({ targets: cap, scale: [1, 1.04, 1], duration: 700, easing: "easeInOutSine" })
        .add({ targets: cap, scale: [1, 1.04, 1], duration: 700, easing: "easeInOutSine" })
        .add({ duration: 1600, complete: function () { fields.forEach(function (b) { b.textContent = ""; }); } });
      return tl;
    }
  };
  document.querySelectorAll("[data-demo]").forEach(function (card) {
    var anim = null;
    new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { if (!anim) anim = demos[card.dataset.demo](card); else anim.play(); }
        else if (anim) anim.pause();
      });
    }, { threshold: 0.3 }).observe(card);
  });

  var soonDemos = {
    meet: function (c) {
      var talk = c.querySelector(".hugz-tile"), txt = c.querySelector(".note-text"), full = txt.dataset.text, o = { n: 0 };
      return A.timeline({ loop: true })
        .add({ targets: c.querySelectorAll(".tile2"), scale: [0.9, 1], opacity: [0.4, 1], duration: 600, delay: A.stagger(120), easing: "easeOutExpo", begin: function () { txt.textContent = ""; talk.classList.remove("talk"); } })
        .add({ targets: talk, scale: [1, 1.04, 1], duration: 900, easing: "easeInOutSine", begin: function () { talk.classList.add("talk"); } })
        .add({ targets: o, n: [0, full.length], round: 1, duration: full.length * 35, easing: "linear", update: function () { txt.textContent = full.slice(0, o.n); } })
        .add({ duration: 2200 });
    },
    flow: function (c) {
      var dot = c.querySelector(".dot"), wires = ["#w1", "#w3", "#w2", "#w4"].map(function (id) { return c.querySelector(id); });
      var tl = A.timeline({ loop: true });
      tl.add({ targets: c.querySelectorAll(".wire"), strokeDashoffset: [A.setDashoffset, 0], duration: 900, delay: A.stagger(150), easing: "easeInOutQuart" });
      wires.forEach(function (w) {
        var path = A.path(w);
        tl.add({ targets: dot, translateX: path("x"), translateY: path("y"), duration: 700, easing: "easeInOutSine", begin: function () { dot.setAttribute("cx", 0); dot.setAttribute("cy", 0); } });
      });
      tl.add({ targets: c.querySelector(".node.hugz rect"), scale: [1, 1.06, 1], transformOrigin: ["50% 50%", "50% 50%"], duration: 600, easing: "easeInOutSine" }).add({ duration: 1200 });
      return tl;
    },
    spawn: function (c) {
      var kids = c.querySelectorAll(".kid"), spots = [[-110, -70], [110, -70], [-110, 70], [110, 70]];
      return A.timeline({ loop: true })
        .add({ targets: c.querySelector(".boss"), scale: [1, 1.12, 1], duration: 700, easing: "easeInOutSine" })
        .add({ targets: kids, translateX: function (_, i) { return [0, spots[i][0]]; }, translateY: function (_, i) { return [0, spots[i][1]]; }, scale: [0.2, 1], opacity: [0, 1], duration: 900, delay: A.stagger(220), easing: "easeOutElastic(1, .6)" })
        .add({ duration: 2000 })
        .add({ targets: kids, translateX: 0, translateY: 0, scale: 0.2, opacity: 0, duration: 500, easing: "easeInBack" });
    }
  };
  A.set(".soon-card", { opacity: 0 });
  A.set(".spawn .kid", { opacity: 0 });
  once(".soon-grid", function (el) {
    A({ targets: el.querySelectorAll(".soon-card"), opacity: [0, 1], translateY: [60, 0], duration: 1100, delay: A.stagger(120), easing: "easeOutExpo" });
  }, 0.15);
  document.querySelectorAll("[data-soon]").forEach(function (card) {
    var anim = null;
    new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { if (!anim) anim = soonDemos[card.dataset.soon](card); else anim.play(); }
        else if (anim) anim.pause();
      });
    }, { threshold: 0.3 }).observe(card);
  });

  A.set(".homingo, .tool", { opacity: 0 });
  once(".homingo", function (el) {
    A({ targets: el, opacity: [0, 1], translateY: [50, 0], scale: [0.97, 1], duration: 1200, easing: "easeOutExpo" });
    A({ targets: el.querySelectorAll(".hm-crew span"), translateY: [40, 0], scale: [0.4, 1], duration: 1200, delay: A.stagger(120, { start: 300 }), easing: "easeOutElastic(1, .6)" });
  }, 0.3);
  document.querySelectorAll(".tools").forEach(function (grid) {
    once("#built .tools" + (grid.classList.contains("partners") ? ".partners" : ":not(.partners)"), function (el) {
      A({ targets: el.querySelectorAll(".tool"), opacity: [0, 1], translateY: [30, 0], duration: 900, delay: A.stagger(50), easing: "easeOutExpo" });
    }, 0.15);
  });

  (function () {
    var bodies = Array.prototype.slice.call(document.querySelectorAll(".hero-crew > span, .crew span, .card .tag, .chip .hug, .step .hug, .hm-crew span, .spawn .boss"));
    setInterval(function () {
      if (document.hidden || performance.now() - lastMove < 2200) return;
      var onScreen = bodies.filter(function (el) { var r = el.getBoundingClientRect(); return r.width && r.bottom > 0 && r.top < innerHeight; });
      if (!onScreen.length) return;
      var el = onScreen[Math.floor(Math.random() * onScreen.length)];
      A({ targets: el, scaleX: [1, 1.14, 0.94, 1.03, 1], scaleY: [1, 0.84, 1.1, 0.98, 1], duration: 900, easing: "easeOutQuad" });
    }, 1300);
  })();

  once(".flow", function (el) {
    var path = document.getElementById("flowline");
    A({ targets: path, strokeDashoffset: [A.setDashoffset, 0], duration: 1600, easing: "easeInOutQuart" });
    A({ targets: el.querySelectorAll(".step"), opacity: [0, 1], translateY: [50, 0], duration: 1100, delay: A.stagger(350), easing: "easeOutExpo" });
    A({ targets: el.querySelectorAll(".step .hug"), scale: [0.2, 1], rotate: [-20, 0], duration: 1400, delay: A.stagger(350), easing: "easeOutElastic(1, .5)" });
  }, 0.3);

  once(".calls-stage", function (el) {
    A({ targets: el.querySelector(".phone"), opacity: [0, 1], translateY: [120, 0], rotate: [8, 0], duration: 1400, easing: "easeOutExpo" });
    A.timeline({ loop: true })
      .add({ targets: ".ring", scale: [0.9, 2], opacity: [0.8, 0], duration: 1800, delay: A.stagger(450), easing: "easeOutQuad" })
      .add({ targets: ".ringwrap .hug", rotate: [0, -9, 9, -6, 6, 0], duration: 700, easing: "easeInOutSine" }, 0)
      .add({ targets: ".phone .accept", scale: [1, 1.14, 1], duration: 700, easing: "easeInOutSine" }, 300);
    A.timeline({ loop: true, delay: 800 })
      .add({ targets: el.querySelectorAll(".toast"), opacity: [0, 1], translateY: [30, 0], scale: [0.8, 1], duration: 800, delay: A.stagger(700), easing: "easeOutBack" })
      .add({ duration: 2600 })
      .add({ targets: el.querySelectorAll(".toast"), opacity: [1, 0], translateY: [0, -20], duration: 500, delay: A.stagger(100), easing: "easeInQuad" });
  }, 0.25);

  once(".chips", function (el) {
    A({ targets: el.querySelectorAll(".chip"), opacity: [0, 1], translateY: [40, 0], duration: 900, delay: A.stagger(80, { grid: [3, 2], from: "center" }), easing: "easeOutExpo" });
    A({ targets: el.querySelectorAll(".chip .hug"), scale: [0, 1], duration: 1100, delay: A.stagger(80, { start: 200 }), easing: "easeOutElastic(1, .6)" });
  }, 0.2);
  once(".stats", function (el) {
    A({ targets: el.querySelectorAll(".stat"), opacity: [0, 1], translateY: [30, 0], duration: 900, delay: A.stagger(90), easing: "easeOutExpo" });
    el.querySelectorAll("[data-count]").forEach(function (b, i) {
      var end = +b.dataset.count, suffix = b.dataset.suffix || "", o = { v: end === 0 ? 9 : 0 };
      A({ targets: o, v: end, round: 1, duration: 1800, delay: 200 + i * 120, easing: "easeOutExpo", update: function () { b.textContent = o.v + suffix; } });
    });
  }, 0.4);
  once(".final-card", function (el) {
    A({ targets: el, opacity: [0, 1], scale: [0.94, 1], duration: 1300, easing: "easeOutExpo" });
    A({ targets: el.querySelectorAll(".crew span"), translateY: [60, 0], scale: [0.4, 1], duration: 1200, delay: A.stagger(80, { from: "center", start: 400 }), easing: "easeOutElastic(1, .6)",
      complete: function () { A({ targets: el.querySelectorAll(".crew span"), translateY: [0, -10], duration: 1400, delay: A.stagger(140), direction: "alternate", loop: true, easing: "easeInOutSine" }); } });
  }, 0.3);
})();
