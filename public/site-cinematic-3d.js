/* SeekerAI · Editorial 3D runtime
   Three.js PBR (modelos procedurais detalhados) ancorados no layout +
   Lenis (rolagem suave) + GSAP ScrollTrigger (coreografia estilo landonorris.com).
   O canvas fica fixo entre o fundo das "zonas 3D" e o conteúdo; seções opacas
   (z-index 2) passam por cima dele. O modelo segue o elemento [data-3d-anchor]
   mais visível, então nunca cobre o texto. */
(function () {
  "use strict";
  if (window.__skrCine3d) return;
  window.__skrCine3d = 1;

  /* ------------------------------------------------------------------ utils */
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function easeInOut(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function cssVar(el, name, fb) {
    var v = getComputedStyle(el).getPropertyValue(name).trim();
    return v || fb;
  }
  function qsa(root, sel) { return Array.prototype.slice.call(root.querySelectorAll(sel)); }

  /* ------------------------------------------------- topografia (marching squares) */
  function buildTopo(svg) {
    var seed = parseInt(svg.getAttribute("data-topo"), 10) || 1;
    var rnd = mulberry32(seed * 7919 + 13);
    var W = 1600, H = 1000, COLS = 64, ROWS = 40;
    var cw = W / COLS, ch = H / ROWS;
    var bumps = [];
    var nb = 4 + Math.floor(rnd() * 3);
    for (var b = 0; b < nb; b++) {
      bumps.push({ x: rnd() * W, y: rnd() * H, s: 160 + rnd() * 260, a: (rnd() > 0.3 ? 1 : -0.7) * (0.6 + rnd() * 0.6) });
    }
    var p1 = rnd() * 6, p2 = rnd() * 6;
    var field = new Float32Array((COLS + 1) * (ROWS + 1));
    var mn = Infinity, mx = -Infinity;
    for (var j = 0; j <= ROWS; j++) {
      for (var i = 0; i <= COLS; i++) {
        var x = i * cw, y = j * ch, v = 0;
        for (var k = 0; k < nb; k++) {
          var dx = x - bumps[k].x, dy = y - bumps[k].y;
          v += bumps[k].a * Math.exp(-(dx * dx + dy * dy) / (2 * bumps[k].s * bumps[k].s));
        }
        v += 0.12 * Math.sin(x * 0.0042 + p1) * Math.cos(y * 0.0051 + p2);
        field[j * (COLS + 1) + i] = v;
        if (v < mn) mn = v;
        if (v > mx) mx = v;
      }
    }
    var LEVELS = 11;
    var out = [];
    function val(i, j) { return field[j * (COLS + 1) + i]; }
    for (var l = 1; l <= LEVELS; l++) {
      var iso = mn + ((mx - mn) * l) / (LEVELS + 1);
      var segs = [];
      var edgePt = function (i1, j1, i2, j2) {
        // ordem canônica => pontos idênticos entre células vizinhas
        if (j2 < j1 || (j2 === j1 && i2 < i1)) { var ti = i1, tj = j1; i1 = i2; j1 = j2; i2 = ti; j2 = tj; }
        var a = val(i1, j1), c = val(i2, j2);
        var t = (iso - a) / (c - a || 1e-6);
        return [(i1 + (i2 - i1) * t) * cw, (j1 + (j2 - j1) * t) * ch];
      };
      for (var jj = 0; jj < ROWS; jj++) {
        for (var ii = 0; ii < COLS; ii++) {
          var c0 = val(ii, jj) > iso ? 1 : 0, c1 = val(ii + 1, jj) > iso ? 1 : 0;
          var c2 = val(ii + 1, jj + 1) > iso ? 1 : 0, c3 = val(ii, jj + 1) > iso ? 1 : 0;
          var idx = c0 * 8 + c1 * 4 + c2 * 2 + c3;
          if (idx === 0 || idx === 15) continue;
          var T = function () { return edgePt(ii, jj, ii + 1, jj); };
          var R = function () { return edgePt(ii + 1, jj, ii + 1, jj + 1); };
          var B = function () { return edgePt(ii, jj + 1, ii + 1, jj + 1); };
          var L = function () { return edgePt(ii, jj, ii, jj + 1); };
          switch (idx) {
            case 1: case 14: segs.push([L(), B()]); break;
            case 2: case 13: segs.push([B(), R()]); break;
            case 3: case 12: segs.push([L(), R()]); break;
            case 4: case 11: segs.push([T(), R()]); break;
            case 6: case 9: segs.push([T(), B()]); break;
            case 7: case 8: segs.push([L(), T()]); break;
            case 5: segs.push([L(), T()]); segs.push([B(), R()]); break;
            case 10: segs.push([T(), R()]); segs.push([L(), B()]); break;
          }
        }
      }
      // encadeia segmentos em polilinhas
      var key = function (p) { return Math.round(p[0] * 10) + "_" + Math.round(p[1] * 10); };
      var map = {};
      segs.forEach(function (s, si) {
        [0, 1].forEach(function (e) {
          var k2 = key(s[e]);
          (map[k2] = map[k2] || []).push(si);
        });
      });
      var used = new Uint8Array(segs.length);
      for (var s0 = 0; s0 < segs.length; s0++) {
        if (used[s0]) continue;
        used[s0] = 1;
        var line = [segs[s0][0], segs[s0][1]];
        var grow = function (atEnd) {
          for (;;) {
            var tip = atEnd ? line[line.length - 1] : line[0];
            var cand = map[key(tip)] || [];
            var found = -1;
            for (var q = 0; q < cand.length; q++) if (!used[cand[q]]) { found = cand[q]; break; }
            if (found < 0) return;
            used[found] = 1;
            var sg = segs[found];
            var nxt = key(sg[0]) === key(tip) ? sg[1] : sg[0];
            if (atEnd) line.push(nxt); else line.unshift(nxt);
          }
        };
        grow(true);
        grow(false);
        if (line.length > 3) out.push(smoothPath(line));
      }
    }
    svg.innerHTML = out.map(function (d) { return '<path d="' + d + '"/>'; }).join("");
  }
  function smoothPath(p) {
    var n = p.length;
    var d = "M" + p[0][0].toFixed(1) + "," + p[0][1].toFixed(1);
    for (var i = 0; i < n - 1; i++) {
      var p0 = p[Math.max(0, i - 1)], p1 = p[i], p2 = p[i + 1], p3 = p[Math.min(n - 1, i + 2)];
      d += "C" + (p1[0] + (p2[0] - p0[0]) / 6).toFixed(1) + "," + (p1[1] + (p2[1] - p0[1]) / 6).toFixed(1) + " " +
        (p2[0] - (p3[0] - p1[0]) / 6).toFixed(1) + "," + (p2[1] - (p3[1] - p1[1]) / 6).toFixed(1) + " " +
        p2[0].toFixed(1) + "," + p2[1].toFixed(1);
    }
    return d;
  }

  /* Os modelos 3D ficam em lib/site-3d-models.js (fonte única, também usada pela vitrine do app)
     e chegam aqui via bundle do vendor como window.SKR_MODELS. */

  /* -------------------------------------------------------------- boot */
  function boot() {
    var root = document.querySelector(".skr-exp[data-template]");
    if (!root) return;
    var THREE = window.THREE;
    var gsap = window.gsap;
    var ScrollTrigger = window.ScrollTrigger;
    var LenisCtor = window.Lenis;
    var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var coarse = window.matchMedia && window.matchMedia("(pointer: coarse)").matches;
    if (gsap && ScrollTrigger && gsap.registerPlugin) { try { gsap.registerPlugin(ScrollTrigger); } catch (e) {} }

    var cfg = {};
    try { cfg = JSON.parse((document.getElementById("skr-cfg") || {}).textContent || "{}"); } catch (e) { cfg = {}; }

    var P = {
      accent: cssVar(root, "--accent", "#d2ff00"),
      accentDeep: cssVar(root, "--accent-deep", "#5f7300"),
      accentInk: cssVar(root, "--accent-ink", "#111"),
      dark: cssVar(root, "--dark", "#111"),
      paper: cssVar(root, "--paper", "#f4f4ed"),
      serifFont: cssVar(root, "--f-serif", "Georgia, serif"),
      initials: cfg.initials || "SK",
      name: cfg.nome || "",
      segment: cfg.segment || "",
    };

    /* ---------- topografia ---------- */
    qsa(root, "svg[data-topo]").forEach(function (svg) { try { buildTopo(svg); } catch (e) {} });

    /* ---------- rolagem suave (Lenis) ---------- */
    var lenis = null;
    if (LenisCtor && !reduced) {
      try {
        lenis = new LenisCtor({ lerp: 0.09, smoothWheel: true, wheelMultiplier: 1 });
        if (gsap) {
          if (ScrollTrigger) lenis.on("scroll", ScrollTrigger.update);
          gsap.ticker.add(function (time) { lenis.raf(time * 1000); });
          gsap.ticker.lagSmoothing(0);
        } else {
          var lr = function (time) { lenis.raf(time); requestAnimationFrame(lr); };
          requestAnimationFrame(lr);
        }
        window.__skrLenis = lenis;
      } catch (e) { lenis = null; }
    }
    function scrollToTarget(target) {
      if (!target) return;
      if (lenis) lenis.scrollTo(target, { duration: 1.4, offset: 0 });
      else target.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
    }
    root.addEventListener("click", function (e) {
      var a = e.target && e.target.closest && e.target.closest('a[href^="#"]');
      if (!a) return;
      var id = a.getAttribute("href");
      if (!id || id.length < 2) return;
      var target = document.getElementById(id.slice(1));
      if (!target) return;
      e.preventDefault();
      scrollToTarget(target);
    });

    /* ---------- texto gigante do hero ajustado à largura ---------- */
    function fitGiant() {
      qsa(root, "[data-fit-group]").forEach(function (grp) {
        var spans = qsa(grp, "[data-fit]");
        var cw = grp.clientWidth * 0.96;
        var mobile = window.innerWidth <= 760;
        var maxFs = mobile ? window.innerHeight * 0.11 : window.innerHeight * 0.23;
        spans.forEach(function (sp) {
          sp.style.fontSize = "100px";
          var w = sp.offsetWidth || 1;
          sp.style.fontSize = Math.max(34, Math.min(maxFs, (100 * cw) / w)).toFixed(1) + "px";
        });
      });
    }
    fitGiant();

    /* ---------- split de palavras ---------- */
    function splitWords(el, cls) {
      var walker = [];
      (function collect(node) {
        for (var c = node.firstChild; c; c = c.nextSibling) {
          if (c.nodeType === 3) walker.push(c);
          else if (c.nodeType === 1 && c.tagName !== "BR" && c.tagName !== "svg") collect(c);
        }
      })(el);
      var words = [];
      walker.forEach(function (tn) {
        var parts = tn.textContent.split(/(\s+)/);
        var frag = document.createDocumentFragment();
        parts.forEach(function (pt) {
          if (!pt) return;
          if (/^\s+$/.test(pt)) { frag.appendChild(document.createTextNode(" ")); return; }
          if (cls === "skr-sw") {
            var outer = document.createElement("span");
            outer.className = "skr-sw";
            var inner = document.createElement("span");
            inner.textContent = pt;
            outer.appendChild(inner);
            frag.appendChild(outer);
            words.push(inner);
          } else {
            var w = document.createElement("span");
            w.className = cls;
            w.textContent = pt;
            frag.appendChild(w);
            words.push(w);
          }
        });
        tn.parentNode.replaceChild(frag, tn);
      });
      return words;
    }

    /* ---------- loader ---------- */
    var loader = root.querySelector("[data-loader]");
    var loaderCount = root.querySelector("[data-loader-count]");
    var loaderBar = root.querySelector("[data-loader-bar]");
    var introPlayed = false;
    var heroSplit = [];
    function playIntro() {
      if (introPlayed) return;
      introPlayed = true;
      if (gsap && !reduced) {
        if (heroSplit.length) gsap.fromTo(heroSplit, { yPercent: 115 }, { yPercent: 0, duration: 1.1, stagger: 0.06, ease: "expo.out", delay: 0.15 });
        gsap.fromTo(root.querySelectorAll(".skr-hero-giant span"), { yPercent: 40, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 1.4, stagger: 0.1, ease: "expo.out" });
        gsap.fromTo(root.querySelectorAll(".skr-hero-ui .skr-hero-desc, .skr-hero-ui .skr-hero-ctas, .skr-hero-eyebrow, .skr-hero-right > *, .skr-scroll-cue, .skr-nav > *"), { y: 24, opacity: 0 }, { y: 0, opacity: 1, duration: 1, stagger: 0.05, ease: "expo.out", delay: 0.25, clearProps: "transform,opacity" });
      }
      stage3d.intro = 1;
      if (stage3d.onIntro) stage3d.onIntro();
    }
    var stage3d = { intro: 0, k: 0, onIntro: null };
    if (loader) {
      if (reduced) {
        loader.style.display = "none";
        playIntro();
      } else {
        var t0 = performance.now(), minDur = 1300, maxDur = 2800, ready = false;
        var markReady = function () { ready = true; };
        Promise.all([
          document.fonts && document.fonts.ready ? document.fonts.ready.catch(function () {}) : Promise.resolve(),
          new Promise(function (res) { if (document.readyState === "complete") res(); else window.addEventListener("load", res, { once: true }); }),
        ]).then(markReady, markReady);
        var tickLoader = function () {
          var el = performance.now() - t0;
          var target = ready ? 1 : Math.min(0.9, el / maxDur);
          var p = Math.min(target, el / minDur);
          if (el > maxDur) p = 1;
          if (loaderCount) loaderCount.textContent = String(Math.round(p * 100));
          if (loaderBar) loaderBar.style.setProperty("--p", p.toFixed(3));
          if (p >= 1) {
            loader.classList.add("is-done");
            setTimeout(playIntro, 380);
            setTimeout(function () { loader.style.display = "none"; }, 1000);
            return;
          }
          requestAnimationFrame(tickLoader);
        };
        requestAnimationFrame(tickLoader);
        setTimeout(function () {
          if (!loader.classList.contains("is-done")) {
            loader.classList.add("is-done");
            playIntro();
            setTimeout(function () { loader.style.display = "none"; }, 1000);
          }
        }, maxDur + 600);
      }
    } else {
      playIntro();
    }

    /* ---------- palco WebGL ---------- */
    var canvas = document.getElementById("skr-webgl-stage");
    var anchors = qsa(root, "[data-3d-anchor]").map(function (el) {
      var zoneEl = el.closest("[data-nav-theme]");
      var zoneTheme = el.closest(".skr-dark") ? "dark" : "paper";
      return { el: el, name: el.getAttribute("data-3d-anchor"), theme: zoneTheme, zoneEl: zoneEl };
    });
    var S = { mx: 0, my: 0, tmx: 0, tmy: 0, dragX: 0, dragY: 0, dragging: false, lx: 0, ly: 0, pulse: 0, stageP: 0 };
    var stageSection = root.querySelector("[data-stage]");
    var heroSection = document.getElementById("ch-hero");

    window.addEventListener("pointermove", function (e) {
      S.tmx = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
      S.tmy = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2;
      if (S.dragging) {
        S.dragY += (e.clientX - S.lx) * 0.01;
        S.dragX += (e.clientY - S.ly) * 0.006;
        S.lx = e.clientX;
        S.ly = e.clientY;
      }
    }, { passive: true });
    qsa(root, "[data-3d-drag]").forEach(function (el) {
      el.addEventListener("pointerdown", function (e) {
        if (e.target.closest("button, a")) return;
        S.dragging = true;
        S.lx = e.clientX;
        S.ly = e.clientY;
        S.pulse = Math.max(S.pulse, 0.4);
      });
    });
    window.addEventListener("pointerup", function () { S.dragging = false; });
    window.addEventListener("pointercancel", function () { S.dragging = false; });
    window.__skrPulse3D = function () { S.pulse = 1; };

    var webglOk = false;
    if (!reduced && canvas && THREE && anchors.length) {
      try {
        var renderer = new THREE.WebGLRenderer({ canvas: canvas, alpha: true, antialias: true, powerPreference: "high-performance" });
        var maxDpr = coarse ? 1.5 : 2;
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
        renderer.setClearColor(0x000000, 0);
        renderer.toneMapping = THREE.NeutralToneMapping || THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.05;
        renderer.outputColorSpace = THREE.SRGBColorSpace;

        var scene = new THREE.Scene();
        var pmrem = new THREE.PMREMGenerator(renderer);
        scene.environment = pmrem.fromScene(new THREE.RoomEnvironment(), 0.035).texture;
        scene.environmentIntensity = 0.9;

        var camera = new THREE.PerspectiveCamera(30, window.innerWidth / window.innerHeight, 0.1, 100);
        var CAM_Z = 12;
        camera.position.set(0, 0, CAM_Z);

        scene.add(new THREE.HemisphereLight(0xffffff, 0x222222, 0.6));
        var key = new THREE.DirectionalLight(0xffffff, 2.2);
        key.position.set(4, 6, 6);
        scene.add(key);
        var rim = new THREE.PointLight(new THREE.Color(P.accent), 40, 30, 1.6);
        rim.position.set(-5, 2, -3);
        scene.add(rim);
        var fill = new THREE.PointLight(new THREE.Color(P.accent), 14, 30, 1.6);
        fill.position.set(4, -3, 4);
        scene.add(fill);

        var MODELS = window.SKR_MODELS;
        if (!MODELS || !MODELS.createModelRig) throw new Error("SKR_MODELS ausente");
        var chromaUrl = root.getAttribute("data-chroma-video") || "";
        var modelOpts = {
          mode: root.getAttribute("data-scene") || "helmet",
          accent: P.accent,
          accentDeep: P.accentDeep,
          initials: P.initials,
          name: P.name,
          segment: P.segment,
          serifFont: P.serifFont,
        };
        var rig = (chromaUrl && MODELS.createChromaCutoutRig)
          ? MODELS.createChromaCutoutRig(THREE, Object.assign({ chromaUrl: chromaUrl }, modelOpts))
          : MODELS.createModelRig(THREE, modelOpts);
        var inner = rig.inner, norm = rig.norm, pivot = rig.pivot;
        scene.add(pivot);
        var setGlass = rig.setGlass;

        // Fallback automático caso o vídeo chroma esteja offline (ex.: arquivo HTML baixado sem servidor)
        if (rig.isChroma && rig.video) {
          rig.video.addEventListener("error", function () {
            if (!rig.isChroma) return;
            scene.remove(pivot);
            if (dust && dust.points) pivot.remove(dust.points);
            rig.dispose();
            rig = MODELS.createModelRig(THREE, modelOpts);
            inner = rig.inner; norm = rig.norm; pivot = rig.pivot;
            setGlass = rig.setGlass;
            if (dust && dust.points) pivot.add(dust.points);
            scene.add(pivot);
          }, { once: true });
        }

        // poeira luminosa na GPU (skill particle-system) presa ao modelo
        var dust = MODELS.createParticleField ? MODELS.createParticleField(THREE, P, coarse ? 260 : 620) : null;
        if (dust) pivot.add(dust.points);
        // fundo GLSL "aurora líquida" (skill shader-glsl), desenhado só dentro da zona 3D
        var aurora = MODELS.createAuroraLayer ? MODELS.createAuroraLayer(THREE, P) : null;
        if (aurora) root.classList.add("has-aurora");
        // camada GLSL Awwwards Video-Texture Shader (Meraia / Ethiack / False Saint / Lando)
        var heroVideoEl = root.querySelector("[data-hero-video]");
        var heroPosterEl = root.querySelector("[data-hero-poster]");
        if (heroVideoEl && heroVideoEl.play) heroVideoEl.play().catch(function () {});
        root.querySelectorAll("video").forEach(function (v) { if (v.play) v.play().catch(function () {}); });
        var shaderMode = root.getAttribute("data-shader-mode") || "lando";
        var videoShader = MODELS.createVideoShaderLayer && (heroVideoEl || heroPosterEl)
          ? MODELS.createVideoShaderLayer(THREE, {
              videoEl: heroVideoEl,
              fallbackImgEl: heroPosterEl,
              accent: P.accent,
              bgColor: root.getAttribute("data-hero-theme") === "dark" ? P.dark : P.paper,
              shaderMode: shaderMode,
              isDark: root.getAttribute("data-hero-theme") === "dark",
              alpha: 0.88,
            })
          : null;
        if (videoShader) root.classList.add("has-video-gl");
        anchors.forEach(function (a) { a.box = a.el.closest(".skr-hero, .skr-stage-sticky, .skr-footer-card") || a.el; });
        renderer.autoClear = false;

        var dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
        var resize = function () {
          var w = window.innerWidth, h = window.innerHeight;
          renderer.setPixelRatio(dpr);
          renderer.setSize(w, h, false);
          camera.aspect = w / h;
          camera.updateProjectionMatrix();
          if (dust) dust.uniforms.uPixelRatio.value = dpr;
        };
        resize();
        window.addEventListener("resize", resize);

        // qualidade adaptativa (skill threejs-animation): se o FPS cair, reduz DPR, depois aurora, depois partículas
        var perf = { ema: 16, slowFor: 0, level: 0 };
        function degrade() {
          perf.level++;
          if (perf.level === 1 && dpr > 1) { dpr = Math.max(1, dpr - 0.5); resize(); }
          else if (perf.level <= 2 && aurora) { aurora.enabled = false; root.classList.remove("has-aurora"); }
          else if (dust) dust.setDensity(0.4);
        }

        var active = null, prevState = null, blendT = 0, blendStart = 0, shown = false;
        var cur = { x: 0, y: 0, s: 1 };
        var rot = { x: 0, y: rig.baseRotY };
        var previousFrame = performance.now(), elapsed = 0, lastScrollY = window.scrollY || 0, scrollVel = 0;
        var spin = 0, zoneTheme = "";
        // amortecimento independente do FPS: 1 - exp(-lambda * dt)
        function damp(lambda, dt) { return 1 - Math.exp(-lambda * dt); }

        var renderFrame = function () {
          if (document.hidden) return;
          var now = performance.now();
          var dt = Math.min(0.05, (now - previousFrame) / 1000);
          previousFrame = now;
          elapsed += dt;
          var curSY = window.scrollY || 0;
          scrollVel += (((curSY - lastScrollY) / Math.max(1, window.innerHeight)) * 3.5 - scrollVel) * (1 - Math.exp(-8 * dt));
          lastScrollY = curSY;
          var t = reduced ? 0 : elapsed;
          var vw = window.innerWidth, vh = window.innerHeight;

          // âncora mais visível
          var best = null, bestVis = 0;
          for (var i = 0; i < anchors.length; i++) {
            var a = anchors[i];
            var r = a.el.getBoundingClientRect();
            a.rect = r;
            if (r.width < 4 || r.height < 4) continue;
            var visH = Math.min(r.bottom, vh) - Math.max(r.top, 0);
            var visW = Math.min(r.right, vw) - Math.max(r.left, 0);
            var vis = visH > 0 && visW > 0 ? (visH * visW) / (r.width * r.height) : 0;
            if (vis > bestVis) { bestVis = vis; best = a; }
          }
          if (!best || bestVis < 0.015) {
            if (shown) { shown = false; renderer.setScissorTest(false); renderer.clear(); canvas.style.opacity = "0"; }
            active = null;
            return;
          }
          if (!shown) { shown = true; canvas.style.opacity = "1"; }

          // monitor de desempenho (ignora os 3 primeiros segundos)
          perf.ema += (dt * 1000 - perf.ema) * 0.05;
          if (t > 3 && perf.ema > 26) { perf.slowFor += dt; if (perf.slowFor > 1.5 && perf.level < 3) { perf.slowFor = 0; degrade(); } }
          else perf.slowFor = 0;

          var fov = (camera.fov * Math.PI) / 180;
          var worldH = 2 * Math.tan(fov / 2) * CAM_Z, worldW = worldH * camera.aspect;
          var R = best.rect;
          var target = {
            x: ((R.left + R.width / 2) / vw - 0.5) * worldW,
            y: -((R.top + R.height / 2) / vh - 0.5) * worldH,
            s: (Math.min(R.width, R.height) / vh) * worldH * 0.5 * (best.name === "footer" ? 1.0 : 1.02) * rig.fit,
          };
          var nowMs = performance.now();
          if (best !== active) {
            prevState = active ? { x: cur.x, y: cur.y, s: cur.s } : null;
            active = best;
            blendStart = nowMs;
          }
          if (best.theme !== zoneTheme) {
            zoneTheme = best.theme;
            setGlass(zoneTheme);
            if (dust) dust.setTheme(zoneTheme);
            if (aurora) aurora.setTheme(zoneTheme);
            if (videoShader) videoShader.setTheme(zoneTheme === "dark", zoneTheme === "dark" ? P.dark : P.paper);
          }
          blendT = Math.min(1, (nowMs - blendStart) / 900);
          var e = easeInOut(blendT);
          if (prevState) {
            cur.x = lerp(prevState.x, target.x, e);
            cur.y = lerp(prevState.y, target.y, e);
            cur.s = lerp(prevState.s, target.s, e);
          } else {
            cur.x = target.x;
            cur.y = target.y;
            cur.s = target.s * (0.82 + 0.18 * e);
          }

          // progresso da zona
          var zp = 0;
          if (best.name === "hero" && heroSection) {
            var hr = heroSection.getBoundingClientRect();
            zp = clamp(-hr.top / Math.max(1, hr.height), 0, 1);
          } else if (best.name === "stage" && stageSection) {
            var sr = stageSection.getBoundingClientRect();
            zp = clamp(-sr.top / Math.max(1, sr.height - vh), 0, 1);
            S.stageP = zp;
          } else if (best.name === "footer") {
            zp = clamp(1 - R.top / vh, 0, 1);
          }

          var km = damp(3.5, dt);
          S.mx += (S.tmx - S.mx) * km;
          S.my += (S.tmy - S.my) * km;
          if (!S.dragging) { S.dragX *= Math.exp(-3.5 * dt); S.dragY *= Math.exp(-0.9 * dt); }
          S.pulse *= Math.exp(-3 * dt);
          spin += dt * (reduced ? 0 : best.name === "footer" ? 0.35 : 0.12);

          var baseY = rig.baseRotY, baseX = rig.baseRotX;
          var ty, tx;
          if (best.name === "stage") {
            ty = baseY + zp * Math.PI * 2 + S.mx * 0.25 + S.dragY;
            tx = baseX + Math.sin(zp * Math.PI * 2) * 0.22 + S.my * 0.12 + S.dragX;
          } else if (best.name === "hero") {
            ty = baseY + Math.sin(spin) * 0.35 + S.mx * 0.5 + zp * 1.4 + S.dragY;
            tx = baseX + S.my * 0.22 + zp * 0.35 + S.dragX;
          } else {
            ty = baseY + spin + S.mx * 0.4 + S.dragY;
            tx = baseX + S.my * 0.18 + S.dragX;
          }
          var kr = damp(5, dt);
          rot.y += (ty - rot.y) * kr;
          rot.x += (tx - rot.x) * kr;

          var bob = reduced ? 0 : Math.sin(t * 1.1) * 0.035 * cur.s;
          var introS = Math.max(0.001, stage3d.k);
          pivot.position.set(cur.x, cur.y + bob - (1 - introS) * cur.s * 0.6, 0);
          pivot.scale.setScalar(Math.max(0.0001, cur.s * (1 + S.pulse * 0.06) * (0.6 + 0.4 * introS)));
          pivot.visible = stage3d.k > 0.002;
          if (rig.isChroma) {
            norm.rotation.set(
              Math.max(-0.26, Math.min(0.26, rot.x * 0.45)),
              Math.sin(rot.y * 0.65) * 0.30 - (1 - introS) * 0.45,
              0
            );
          } else {
            norm.rotation.set(rot.x, rot.y - (1 - introS) * 2.4, 0);
          }

          rig.tick(t, { zone: best.name, p: zp, pulse: S.pulse });
          if (dust) {
            dust.uniforms.uTime.value = reduced ? 0 : t;
            dust.uniforms.uSwirl.value = 1 + S.pulse * 3 + (best.name === "stage" ? 0.6 : 0);
            dust.uniforms.uOpacity.value = (zoneTheme === "dark" ? 0.95 : 0.55) * introS;
          }

          // luz de recorte acompanha o mouse
          rim.position.x = -5 + S.mx * 2;
          rim.intensity = best.theme === "dark" ? 46 : 22;
          fill.intensity = best.theme === "dark" ? 16 : 8;

          // 1) limpa; 2) video GLSL shader (Hero/Stage); 3) aurora só dentro da zona; 4) modelo + partículas recortados na zona
          renderer.setScissorTest(false);
          renderer.setViewport(0, 0, vw, vh);
          renderer.clear();
          var zr = best.box.getBoundingClientRect();
          if (videoShader && (best.name === "hero" || best.name === "stage")) {
            videoShader.uniforms.uTime.value = reduced ? 0 : t;
            videoShader.uniforms.uZoom.value = best.name === "stage" ? 1.08 + zp * 0.14 : 1.03 + zp * 0.1;
            videoShader.uniforms.uAlpha.value = best.name === "stage" ? 0.30 : zoneTheme === "dark" ? 0.36 : 0.16;
            videoShader.render(renderer, zr, vw, vh, (S.mx * 0.5 + 0.5) * vw, (S.my * 0.5 + 0.5) * vh, dt, scrollVel);
          }
          if (aurora) {
            aurora.uniforms.uTime.value = reduced ? 0 : t;
            aurora.uniforms.uProgress.value = zp;
            if (videoShader && (best.name === "hero" || best.name === "stage")) {
              aurora.uniforms.uAlpha.value = best.theme === "dark" ? 0.50 : 0.72;
            }
            // no palco o texto fica por baixo do canvas: a aurora ocupa só a faixa do modelo
            var ar = zr;
            if (best.name === "stage" && vw > 980) {
              var al = Math.max(zr.left, R.left - R.width * 0.12);
              ar = { left: al, right: zr.right, top: zr.top, bottom: zr.bottom, width: zr.right - al, height: zr.height };
            }
            aurora.render(renderer, ar, vw, vh, (S.mx * 0.5 + 0.5) * vw, (S.my * 0.5 + 0.5) * vh, R);
          }
          var sx0 = Math.max(0, zr.left), sx1 = Math.min(vw, zr.right), sy0 = Math.max(0, zr.top), sy1 = Math.min(vh, zr.bottom);
          renderer.setViewport(0, 0, vw, vh);
          if (sx1 - sx0 > 1 && sy1 - sy0 > 1) {
            renderer.setScissor(sx0, vh - sy1, sx1 - sx0, sy1 - sy0);
            renderer.setScissorTest(true);
            renderer.render(scene, camera);
          }
          renderer.setScissorTest(false);
        };
        // entrada do modelo após o loader
        stage3d.onIntro = function () {
          if (gsap && !reduced) gsap.to(stage3d, { k: 1, duration: 1.8, ease: "expo.out", delay: 0.1 });
          else stage3d.k = 1;
        };
        if (stage3d.intro) stage3d.onIntro();
        // setAnimationLoop: um único loop, pausado pelo navegador quando a aba some
        renderer.setAnimationLoop(renderFrame);
        webglOk = true;
      } catch (err) {
        webglOk = false;
        if (canvas) canvas.style.display = "none";
      }
    }
    if (!webglOk) {
      root.classList.add("no-webgl");
      var fallbackPoster = JSON.parse((document.getElementById("skr-commerce") || {}).textContent || "{}").poster;
      var firstImg = root.querySelector(".skr-collage-fig img, .skr-slide-photo img, .skr-track-card img");
      anchors.forEach(function (a) {
        if ((!fallbackPoster && !firstImg) || a.name !== "hero") return;
        var im = document.createElement("img");
        im.src = fallbackPoster || firstImg.getAttribute("src");
        im.alt = "";
        im.setAttribute("referrerpolicy", "no-referrer");
        im.style.cssText = "width:100%;height:100%;object-fit:contain";
        a.el.appendChild(im);
      });
    }

    /* ---------- etapas do palco ---------- */
    var steps = qsa(root, "[data-step]");
    var stageNum = root.querySelector("[data-stage-num]");
    var stageBar = root.querySelector("[data-stage-bar]");
    var lastStep = -1;
    function updateStage() {
      if (!stageSection) return;
      var sr = stageSection.getBoundingClientRect();
      var vh = window.innerHeight;
      var p = clamp(-sr.top / Math.max(1, sr.height - vh), 0, 1);
      if (stageBar) stageBar.style.setProperty("--p", p.toFixed(3));
      var idx = Math.min(steps.length - 1, Math.floor(p * steps.length * 0.999));
      if (idx !== lastStep && steps.length) {
        lastStep = idx;
        steps.forEach(function (s, i) { s.classList.toggle("is-active", i === idx); });
        if (stageNum) stageNum.textContent = "0" + (idx + 1);
        S.pulse = Math.max(S.pulse, 0.5);
      }
    }

    /* ---------- tema da navegação ---------- */
    var nav = root.querySelector("[data-nav]");
    var themed = qsa(root, "[data-nav-theme]");
    var navDark = null;
    function updateNav() {
      if (!nav) return;
      var y = 40, theme = "paper";
      for (var i = 0; i < themed.length; i++) {
        var r = themed[i].getBoundingClientRect();
        if (r.top <= y && r.bottom > y) theme = themed[i].getAttribute("data-nav-theme");
      }
      var dark = theme === "dark";
      if (dark !== navDark) { navDark = dark; nav.classList.toggle("is-dark", dark); }
    }

    /* ---------- trilha horizontal ---------- */
    var track = root.querySelector("[data-track]");
    var trackRow = root.querySelector("[data-track-row]");
    function layoutTrack() {
      if (!track || !trackRow) return;
      if (window.innerWidth <= 760) { track.style.height = ""; trackRow.style.transform = ""; return; }
      var dist = Math.max(0, trackRow.scrollWidth - window.innerWidth);
      track.style.height = (window.innerHeight + dist) + "px";
      track.dataset.dist = String(dist);
    }
    function updateTrack() {
      if (!track || !trackRow || window.innerWidth <= 760) return;
      var r = track.getBoundingClientRect();
      var dist = Number(track.dataset.dist || 0);
      var p = clamp(-r.top / Math.max(1, r.height - window.innerHeight), 0, 1);
      trackRow.style.transform = "translate3d(" + (-p * dist).toFixed(1) + "px,0,0)";
    }
    layoutTrack();

    /* ---------- leque da equipe ---------- */
    var fan = root.querySelector("[data-fan]");
    function updateFan() {
      if (!fan || window.innerWidth <= 760) return;
      var r = fan.getBoundingClientRect();
      var vh = window.innerHeight;
      var p = clamp((vh - r.top) / (vh * 0.75), 0, 1);
      fan.style.setProperty("--spread", (0.12 + easeInOut(p) * 0.88).toFixed(3));
    }

    /* loop leve de UI (sincronizado com o scroll suave) */
    var uiLoop = function () {
      updateStage();
      updateNav();
      updateTrack();
      updateFan();
      requestAnimationFrame(uiLoop);
    };
    requestAnimationFrame(uiLoop);

    /* ---------- coreografia GSAP ---------- */
    qsa(root, "[data-split]").forEach(function (el) {
      var words = splitWords(el, "skr-sw");
      if (el.closest("#ch-hero")) { heroSplit = heroSplit.concat(words); return; }
      if (!gsap || !ScrollTrigger || reduced) return;
      gsap.set(words, { yPercent: 115 });
      ScrollTrigger.create({
        trigger: el,
        start: "top 88%",
        once: true,
        onEnter: function () { gsap.to(words, { yPercent: 0, duration: 1.05, stagger: 0.05, ease: "expo.out" }); },
      });
    });
    if (introPlayed && heroSplit.length && gsap && !reduced) {
      gsap.fromTo(heroSplit, { yPercent: 115 }, { yPercent: 0, duration: 1.1, stagger: 0.06, ease: "expo.out" });
    } else if (heroSplit.length && gsap && !reduced) {
      gsap.set(heroSplit, { yPercent: 115 });
    }

    if (gsap && ScrollTrigger && !reduced) {
      qsa(root, "[data-words]").forEach(function (el) {
        var ws = splitWords(el, "skr-ww");
        ws.forEach(function (w) { w.style.opacity = "0.16"; });
        ScrollTrigger.create({
          trigger: el,
          start: "top 82%",
          end: "bottom 42%",
          scrub: true,
          onUpdate: function (self) {
            var n = ws.length, lit = self.progress * n;
            for (var i = 0; i < n; i++) ws[i].style.opacity = String(clamp(0.16 + (lit - i) * 0.84, 0.16, 1));
          },
        });
      });

      qsa(root, "[data-reveal]").forEach(function (el) {
        gsap.fromTo(el, { y: 40, opacity: 0 }, {
          y: 0, opacity: 1, duration: 1, ease: "expo.out", clearProps: "transform,opacity",
          scrollTrigger: { trigger: el, start: "top 90%", once: true },
        });
      });

      qsa(root, "[data-slide]").forEach(function (el) {
        var dir = Number(el.getAttribute("data-slide") || "1");
        gsap.fromTo(el, { xPercent: -12 * dir - 10 }, {
          xPercent: 12 * dir - 10, ease: "none",
          scrollTrigger: { trigger: el.closest("section") || el, start: "top bottom", end: "bottom top", scrub: true },
        });
      });

      qsa(root, "[data-cam-img]").forEach(function (img) {
        gsap.fromTo(img, { scale: 1.22, yPercent: -4 }, {
          scale: 1.02, yPercent: 4, ease: "none",
          scrollTrigger: { trigger: img.closest("section, figure") || img, start: "top bottom", end: "bottom top", scrub: true },
        });
      });

      qsa(root, "[data-signature]").forEach(function (sig) {
        var txt = sig.querySelector("text"), path = sig.querySelector("path");
        var tl = gsap.timeline({ scrollTrigger: { trigger: sig.closest("section") || sig, start: "top 65%", end: "top 5%", scrub: 0.6 } });
        if (txt) tl.fromTo(sig, { clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0% 0 0)", ease: "none", duration: 1 }, 0);
        if (path) tl.fromTo(path, { strokeDasharray: 1, strokeDashoffset: 1 }, { strokeDashoffset: 0, ease: "none", duration: 0.5 }, 0.55);
      });

      if (window.innerWidth > 760) {
        qsa(root, ".skr-collage [data-speed]").forEach(function (el) {
          var sp = Number(el.getAttribute("data-speed") || "1");
          var amt = (sp - 1) * 260;
          gsap.fromTo(el, { y: -amt }, {
            y: amt, ease: "none",
            scrollTrigger: { trigger: el.closest("section") || el, start: "top bottom", end: "bottom top", scrub: true },
          });
        });
      }

      qsa(root, ".skr-split-img").forEach(function (fig, i) {
        gsap.fromTo(fig, { clipPath: i % 2 ? "inset(0 0 0 100% round 28px 0 0 28px)" : "inset(0 100% 0 0 round 0 28px 28px 0)" }, {
          clipPath: i % 2 ? "inset(0 0 0 0% round 28px 0 0 28px)" : "inset(0 0% 0 0 round 0 28px 28px 0)", ease: "power2.out",
          scrollTrigger: { trigger: fig, start: "top 85%", end: "top 25%", scrub: 0.6 },
        });
      });

      qsa(root, "svg[data-topo]").forEach(function (svg) {
        gsap.fromTo(svg, { yPercent: -3 }, {
          yPercent: 3, ease: "none",
          scrollTrigger: { trigger: svg.parentElement, start: "top bottom", end: "bottom top", scrub: true },
        });
      });

      qsa(root, "[data-count-to]").forEach(function (el) {
        var to = parseFloat(el.getAttribute("data-count-to") || "5");
        var o = { v: 0 };
        ScrollTrigger.create({
          trigger: el, start: "top 85%", once: true,
          onEnter: function () { gsap.to(o, { v: to, duration: 1.6, ease: "expo.out", onUpdate: function () { el.textContent = o.v.toFixed(1); } }); },
        });
      });
    }

    // recalcula após fontes / imagens
    var refreshAll = function () {
      fitGiant();
      layoutTrack();
      if (ScrollTrigger) ScrollTrigger.refresh();
    };
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(refreshAll).catch(function () {});
    window.addEventListener("load", refreshAll);
    var rzT = 0;
    window.addEventListener("resize", function () { clearTimeout(rzT); rzT = setTimeout(refreshAll, 160); });

    /* ---------- lista de serviços com foto flutuante ---------- */
    var follower = root.querySelector("[data-hover-follower]");
    if (follower && window.matchMedia("(hover: hover)").matches) {
      var fImg = follower.querySelector("img");
      var fx = 0, fy = 0, cx = 0, cy = 0, on = false;
      qsa(root, "[data-hover-img]").forEach(function (row) {
        row.addEventListener("mouseenter", function () {
          var src = row.getAttribute("data-hover-img");
          if (src && fImg.getAttribute("src") !== src) fImg.setAttribute("src", src);
          follower.classList.add("is-on");
          on = true;
        });
        row.addEventListener("mouseleave", function () { follower.classList.remove("is-on"); on = false; });
      });
      window.addEventListener("pointermove", function (e) { fx = e.clientX; fy = e.clientY; }, { passive: true });
      var follow = function () {
        cx += (fx - cx) * 0.14;
        cy += (fy - cy) * 0.14;
        if (on) follower.style.transform = "translate3d(" + (cx + 28).toFixed(1) + "px," + (cy - 120).toFixed(1) + "px,0) rotate(" + ((fx - cx) * 0.04).toFixed(2) + "deg)";
        requestAnimationFrame(follow);
      };
      requestAnimationFrame(follow);
    }

    /* ---------- próximo horário + horário de hoje ---------- */
    (function () {
      var hrs = cfg.hrs || {};
      var dn = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
      var now = new Date();
      var dow = now.getDay();
      var mins = now.getHours() * 60 + now.getMinutes();
      var toMin = function (s) { var p = String(s).split(":"); return Number(p[0]) * 60 + Number(p[1] || 0); };
      var title = "Agenda aberta", sub = "Escolha o horário na conversa →", open = false;
      var today = hrs[String(dow)];
      if (today && today.length) {
        for (var i = 0; i < today.length; i++) {
          if (mins >= toMin(today[i][0]) && mins < toMin(today[i][1])) {
            open = true;
            title = "Aberto agora";
            sub = "Até " + today[i][1] + " · agende na conversa →";
          }
        }
        if (!open && mins < toMin(today[0][0])) { title = "Abre hoje às " + today[0][0]; sub = "Garanta seu horário pelo chat →"; }
      }
      if (!open && title === "Agenda aberta") {
        for (var d = 1; d <= 7; d++) {
          var di = (dow + d) % 7, h = hrs[String(di)];
          if (h && h.length) {
            title = (d === 1 ? "Amanhã" : dn[di].charAt(0).toUpperCase() + dn[di].slice(1)) + " às " + h[0][0];
            sub = "Reserve agora pelo chat →";
            break;
          }
        }
      }
      var tEl = root.querySelector("[data-next-title]"), sEl = root.querySelector("[data-next-sub]"), dot = root.querySelector("[data-next-dot]");
      if (tEl) tEl.textContent = title;
      if (sEl) sEl.textContent = sub;
      if (dot && !open) dot.classList.add("is-closed");
      var full = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"][dow];
      qsa(root, "[data-day-label]").forEach(function (row) {
        var lbl = (row.getAttribute("data-day-label") || "").toLowerCase();
        if (lbl.indexOf(full.slice(0, 3)) === 0) row.classList.add("is-today");
      });
    })();

    /* ---------- cursor magnético Awwwards ---------- */
    var cursor = root.querySelector("[data-cursor]");
    if (cursor && !coarse && !reduced && window.matchMedia("(hover: hover)").matches) {
      var cursorLbl = cursor.querySelector("span");
      var cxT = -100, cyT = -100, cxC = -100, cyC = -100;
      window.addEventListener("pointermove", function (e) {
        cxT = e.clientX;
        cyT = e.clientY;
        cursor.style.opacity = "1";
      }, { passive: true });
      root.addEventListener("pointerover", function (e) {
        var el = e.target && e.target.closest && e.target.closest("[data-3d-drag], [data-lightbox-img], [data-bk-open], .skr-pill, .skr-svc-btn, .skr-track-card");
        if (!el) {
          cursor.classList.remove("is-hot");
          if (cursorLbl) cursorLbl.textContent = "";
          return;
        }
        cursor.classList.add("is-hot");
        if (cursorLbl) {
          cursorLbl.textContent = el.hasAttribute("data-3d-drag")
            ? "3D ↻"
            : el.hasAttribute("data-lightbox-img")
              ? "VER"
              : el.hasAttribute("data-bk-open") || el.classList.contains("skr-pill")
                ? "CHAT"
                : "↗";
        }
      });
      var tickCursor = function () {
        cxC += (cxT - cxC) * 0.18;
        cyC += (cyT - cyC) * 0.18;
        cursor.style.transform = "translate3d(" + (cxC - 9).toFixed(1) + "px," + (cyC - 9).toFixed(1) + "px,0)";
        requestAnimationFrame(tickCursor);
      };
      requestAnimationFrame(tickCursor);
    }

    /* ---------- menu ---------- */
    var menu = document.getElementById("skr-menu-overlay");
    var menuOpen = root.querySelector("[data-menu-open]");
    if (menu && menuOpen) {
      var setMenu = function (open) {
        menu.classList.toggle("is-open", open);
        menu.setAttribute("aria-hidden", open ? "false" : "true");
        menuOpen.setAttribute("aria-expanded", open ? "true" : "false");
        if (lenis) { if (open) lenis.stop(); else lenis.start(); }
        if (open && gsap && !reduced) {
          gsap.fromTo(menu.querySelectorAll(".skr-menu-link"), { yPercent: 60, opacity: 0 }, { yPercent: 0, opacity: 1, stagger: 0.05, duration: 0.9, ease: "expo.out", delay: 0.2 });
        }
      };
      menuOpen.addEventListener("click", function () { setMenu(true); });
      qsa(menu, "[data-menu-close], a, button[data-bk-open]").forEach(function (b) {
        b.addEventListener("click", function () { setMenu(false); });
      });
      document.addEventListener("keydown", function (e) { if (e.key === "Escape") setMenu(false); });
    }

    /* ---------- FAQ ---------- */
    qsa(root, ".skr-faq-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var item = btn.closest(".skr-faq-item");
        var isOpen = item && item.classList.contains("is-open");
        qsa(root, ".skr-faq-item").forEach(function (it) {
          it.classList.remove("is-open");
          var b = it.querySelector(".skr-faq-btn");
          if (b) b.setAttribute("aria-expanded", "false");
        });
        if (item && !isOpen) { item.classList.add("is-open"); btn.setAttribute("aria-expanded", "true"); }
      });
    });

    /* ---------- lightbox ---------- */
    var lb = null;
    qsa(root, "[data-lightbox-img]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        if (lb) lb.remove();
        lb = document.createElement("div");
        lb.className = "skr-lightbox";
        var img = document.createElement("img");
        img.src = btn.getAttribute("data-lightbox-img") || "";
        img.alt = "";
        img.setAttribute("referrerpolicy", "no-referrer");
        var cap = document.createElement("p");
        cap.textContent = btn.getAttribute("data-lightbox-cap") || "";
        var close = document.createElement("button");
        close.type = "button";
        close.className = "skr-lightbox-close";
        close.setAttribute("aria-label", "Fechar");
        close.textContent = "×";
        lb.appendChild(close);
        lb.appendChild(img);
        lb.appendChild(cap);
        lb.addEventListener("click", function () { if (lb) { lb.remove(); lb = null; } });
        document.body.appendChild(lb);
      });
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
