/* SeekerAI Zero-Dependency 3D Canvas, Tilt, Coverflow Deck & Conversational Chat */
(function () {
  "use strict";
  if (window.__skr3d) return;
  window.__skr3d = 1;

  function init() {
    var root = document.querySelector(".bbeauty[data-template]");
    if (!root) return;

    var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var cfg = {};
    try {
      var el = document.getElementById("skr-cfg");
      if (el && el.textContent) cfg = JSON.parse(el.textContent);
    } catch (e) { cfg = {}; }

    /* ---------- 0. Scroll Reveal Failsafe ---------- */
    setTimeout(function () {
      var revs = root.querySelectorAll(".bb-rev:not(.is-in)");
      for (var i = 0; i < revs.length; i++) {
        var r = revs[i].getBoundingClientRect();
        if (r.top < window.innerHeight + 120) revs[i].classList.add("is-in");
      }
    }, 350);

    /* ---------- 1. Real-Time 3D Canvas Scene (#skr-3d-stage) ---------- */
    var canvas = document.getElementById("skr-3d-stage");
    if (canvas && canvas.getContext) {
      var ctx = canvas.getContext("2d");
      var mode = canvas.getAttribute("data-scene") || "helix";
      var cs = getComputedStyle(root);
      var accent = cs.getPropertyValue("--bb-accent").trim() || "#e0a73b";
      var accent2 = cs.getPropertyValue("--bb-accent-2").trim() || "#f4cf7a";
      var textCol = cs.getPropertyValue("--bb-text").trim() || "#ffffff";

      var W = 1, H = 1, DPR = Math.min(window.devicePixelRatio || 1, 2);
      var resize = function () {
        var box = canvas.getBoundingClientRect();
        W = Math.max(300, box.width || window.innerWidth);
        H = Math.max(300, box.height || window.innerHeight * 0.85);
        canvas.width = Math.round(W * DPR);
        canvas.height = Math.round(H * DPR);
        ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      };
      resize();
      window.addEventListener("resize", resize);

      var rotX = 0.28, rotY = 0.4, velX = 0, velY = 0.0045;
      var mx = 0, my = 0, dragging = false, lx = 0, ly = 0;

      canvas.addEventListener("pointerdown", function (e) {
        dragging = true; lx = e.clientX; ly = e.clientY;
      });
      window.addEventListener("pointerup", function () { dragging = false; });
      window.addEventListener("pointermove", function (e) {
        mx = (e.clientX / window.innerWidth - 0.5) * 2;
        my = (e.clientY / window.innerHeight - 0.5) * 2;
        if (dragging) {
          var dx = e.clientX - lx, dy = e.clientY - ly;
          velY = dx * 0.0045;
          velX = dy * 0.0045;
          rotY += dx * 0.009;
          rotX += dy * 0.009;
          lx = e.clientX; ly = e.clientY;
        }
      }, { passive: true });

      var particles = [];
      for (var p = 0; p < 48; p++) {
        particles.push({
          x: (Math.random() - 0.5) * 420,
          y: (Math.random() - 0.5) * 320,
          z: (Math.random() - 0.5) * 320,
          r: 1 + Math.random() * 2.2,
          sp: 0.2 + Math.random() * 0.6,
        });
      }

      var project = function (x, y, z, cx, cy, fov) {
        var ca = Math.cos(rotY), sa = Math.sin(rotY);
        var cb = Math.cos(rotX), sb = Math.sin(rotX);
        var x1 = x * ca - z * sa;
        var z1 = x * sa + z * ca;
        var y2 = y * cb - z1 * sb;
        var z2 = y * sb + z1 * cb;
        var d = fov / (fov + z2 + 260);
        return { x: cx + x1 * d, y: cy + y2 * d, z: z2, s: d };
      };

      // Octahedron / Prism faces
      var drawPoly = function (pts, cx, cy, fov, stroke, fillAlpha) {
        var proj = pts.map(function (pt) { return project(pt[0], pt[1], pt[2], cx, cy, fov); });
        var ax = proj[1].x - proj[0].x, ay = proj[1].y - proj[0].y;
        var bx = proj[2].x - proj[0].x, by = proj[2].y - proj[0].y;
        var cross = ax * by - ay * bx;
        ctx.beginPath();
        ctx.moveTo(proj[0].x, proj[0].y);
        for (var i = 1; i < proj.length; i++) ctx.lineTo(proj[i].x, proj[i].y);
        ctx.closePath();
        ctx.globalAlpha = cross > 0 ? fillAlpha : fillAlpha * 0.35;
        ctx.fillStyle = accent;
        ctx.fill();
        ctx.globalAlpha = cross > 0 ? 0.72 : 0.22;
        ctx.strokeStyle = stroke;
        ctx.lineWidth = 1.25;
        ctx.stroke();
      };

      var t = 0;
      var tick = function () {
        if (!reduced) {
          t += 0.016;
          if (!dragging) {
            rotY += velY + mx * 0.0028;
            rotX += velX + (my * 0.28 - rotX) * 0.03;
            velX *= 0.94;
            velY = velY * 0.96 + 0.0045 * 0.04;
          }
        }

        ctx.clearRect(0, 0, W, H);
        var cx = W > 860 ? W * 0.54 : W * 0.5;
        var cy = H * 0.5;
        var fov = Math.min(W, H) * 0.78;

        // Ambient glow behind 3D subject
        var grd = ctx.createRadialGradient(cx, cy, 10, cx, cy, Math.min(W, H) * 0.5);
        grd.addColorStop(0, accent);
        grd.addColorStop(1, "transparent");
        ctx.save();
        ctx.globalAlpha = 0.22;
        ctx.fillStyle = grd;
        ctx.fillRect(0, 0, W, H);
        ctx.restore();

        // Floating 3D Bokeh Particles
        for (var pi = 0; pi < particles.length; pi++) {
          var pt = particles[pi];
          pt.y -= pt.sp * 0.28;
          if (pt.y < -180) pt.y = 180;
          var pr = project(pt.x, pt.y, pt.z, cx, cy, fov);
          if (pr.s > 0.1) {
            ctx.globalAlpha = Math.max(0.08, Math.min(0.65, pr.s * 0.55));
            ctx.fillStyle = pi % 2 === 0 ? accent2 : textCol;
            ctx.beginPath();
            ctx.arc(pr.x, pr.y, Math.max(0.8, pt.r * pr.s * 1.4), 0, Math.PI * 2);
            ctx.fill();
          }
        }

        ctx.lineCap = "round";
        if (mode === "helix" || mode === "ribbon") {
          var steps = mode === "helix" ? 44 : 72;
          for (var s = 0; s < 2; s++) {
            ctx.beginPath();
            for (var i = 0; i <= steps; i++) {
              var u = (i / steps) * Math.PI * 2;
              var px, py, pz;
              if (mode === "helix") {
                var a = u * 2.1 + t * 0.9 + s * Math.PI;
                px = Math.cos(a) * 86;
                pz = Math.sin(a) * 86;
                py = (i / steps - 0.5) * 230;
              } else {
                var q = u + t * 0.45 + s * Math.PI * 0.5;
                px = (92 + 34 * Math.cos(3 * q)) * Math.cos(2 * q);
                py = (92 + 34 * Math.cos(3 * q)) * Math.sin(2 * q);
                pz = 48 * Math.sin(3 * q);
              }
              var p2 = project(px, py, pz, cx, cy, fov);
              if (i === 0) ctx.moveTo(p2.x, p2.y);
              else ctx.lineTo(p2.x, p2.y);
            }
            ctx.globalAlpha = s === 0 ? 0.85 : 0.48;
            ctx.strokeStyle = s === 0 ? accent2 : accent;
            ctx.lineWidth = s === 0 ? 2.4 : 1.5;
            ctx.stroke();
          }
          // Orbiting metallic ring
          ctx.beginPath();
          for (var r = 0; r <= 48; r++) {
            var ra = (r / 48) * Math.PI * 2;
            var rp = project(Math.cos(ra) * 140, Math.sin(ra) * 38, Math.sin(ra) * 110, cx, cy, fov);
            if (r === 0) ctx.moveTo(rp.x, rp.y);
            else ctx.lineTo(rp.x, rp.y);
          }
          ctx.globalAlpha = 0.35;
          ctx.strokeStyle = accent;
          ctx.lineWidth = 1.1;
          ctx.stroke();
        } else if (mode === "terrain") {
          // 3D Neon Wave Mesh
          var rows = 9, cols = 12, span = 30;
          var gridPts = [];
          for (var gy = 0; gy < rows; gy++) {
            gridPts[gy] = [];
            for (var gx = 0; gx < cols; gx++) {
              var wx = (gx - cols / 2) * span;
              var wz = (gy - rows / 2) * span;
              var wy = 75 + Math.sin(gx * 0.55 + t * 1.6) * 20 + Math.cos(gy * 0.65 - t * 1.2) * 18;
              gridPts[gy][gx] = project(wx, wy, wz, cx, cy, fov);
            }
          }
          ctx.lineWidth = 1.35;
          ctx.strokeStyle = accent2;
          ctx.globalAlpha = 0.68;
          for (var y1 = 0; y1 < rows; y1++) {
            ctx.beginPath();
            for (var x1 = 0; x1 < cols; x1++) {
              var gp = gridPts[y1][x1];
              if (x1 === 0) ctx.moveTo(gp.x, gp.y); else ctx.lineTo(gp.x, gp.y);
            }
            ctx.stroke();
          }
          ctx.strokeStyle = accent;
          ctx.globalAlpha = 0.45;
          for (var x2 = 0; x2 < cols; x2++) {
            ctx.beginPath();
            for (var y2 = 0; y2 < rows; y2++) {
              var gp2 = gridPts[y2][x2];
              if (y2 === 0) ctx.moveTo(gp2.x, gp2.y); else ctx.lineTo(gp2.x, gp2.y);
            }
            ctx.stroke();
          }
          // Hovering wireframe diamond core
          var sz = 68;
          var top = [0, -sz - 28, 0], bot = [0, sz - 28, 0];
          var mid = [[sz, -28, 0], [0, -28, sz], [-sz, -28, 0], [0, -28, -sz]];
          for (var f = 0; f < 4; f++) {
            var n = (f + 1) % 4;
            drawPoly([top, mid[f], mid[n]], cx, cy, fov, accent2, 0.14);
            drawPoly([bot, mid[n], mid[f]], cx, cy, fov, accent, 0.1);
          }
        } else if (mode === "prism") {
          var rad = 96;
          var tp = [0, -rad * 1.15, 0], bp = [0, rad * 1.15, 0];
          var ring = [];
          for (var k = 0; k < 6; k++) {
            var ka = (k / 6) * Math.PI * 2 + t * 0.25;
            ring.push([Math.cos(ka) * rad, Math.sin(t + k) * 6, Math.sin(ka) * rad]);
          }
          for (var f2 = 0; f2 < 6; f2++) {
            var nx = (f2 + 1) % 6;
            drawPoly([tp, ring[f2], ring[nx]], cx, cy, fov, accent2, 0.18);
            drawPoly([bp, ring[nx], ring[f2]], cx, cy, fov, accent, 0.12);
          }
        } else {
          // aroma / lattice — Concentric 3D Gyroscopic Rings & Nodes
          var rings = mode === "aroma" ? 3 : 4;
          var nodes = [];
          for (var r2 = 0; r2 < rings; r2++) {
            var radius = 66 + r2 * 26;
            var tilt = (r2 * 0.72) + t * (r2 % 2 === 0 ? 0.35 : -0.25);
            ctx.beginPath();
            for (var s2 = 0; s2 <= 40; s2++) {
              var a2 = (s2 / 40) * Math.PI * 2;
              var rx = Math.cos(a2) * radius;
              var ry = Math.sin(a2) * radius * Math.cos(tilt);
              var rz = Math.sin(a2) * radius * Math.sin(tilt);
              var pr2 = project(rx, ry, rz, cx, cy, fov);
              if (s2 % 10 === 0) nodes.push(pr2);
              if (s2 === 0) ctx.moveTo(pr2.x, pr2.y); else ctx.lineTo(pr2.x, pr2.y);
            }
            ctx.globalAlpha = 0.45 - r2 * 0.06;
            ctx.strokeStyle = r2 % 2 === 0 ? accent : accent2;
            ctx.lineWidth = 1.6;
            ctx.stroke();
          }
          for (var ni = 0; ni < nodes.length; ni++) {
            ctx.globalAlpha = 0.7;
            ctx.fillStyle = ni % 2 === 0 ? accent2 : accent;
            ctx.beginPath();
            ctx.arc(nodes[ni].x, nodes[ni].y, Math.max(2, 3.2 * nodes[ni].s), 0, Math.PI * 2);
            ctx.fill();
          }
        }

        ctx.globalAlpha = 1;
        if (!reduced) requestAnimationFrame(tick);
      };
      tick();
    }

    /* ---------- 2. Pointer 3D Tilt Cards ---------- */
    if (!reduced) {
      var tilts = root.querySelectorAll(".s3d-tilt");
      for (var ti = 0; ti < tilts.length; ti++) {
        (function (card) {
          card.addEventListener("pointermove", function (e) {
            if (e.pointerType === "touch") return;
            var b = card.getBoundingClientRect();
            var px = (e.clientX - b.left) / Math.max(1, b.width);
            var py = (e.clientY - b.top) / Math.max(1, b.height);
            var ry = ((px - 0.5) * 14).toFixed(2) + "deg";
            var rx = ((0.5 - py) * 12).toFixed(2) + "deg";
            card.style.setProperty("--rx", rx);
            card.style.setProperty("--ry", ry);
            card.style.setProperty("--sc", "1.02");
            card.style.setProperty("--gx", (px * 100).toFixed(1) + "%");
            card.style.setProperty("--gy", (py * 100).toFixed(1) + "%");
            card.style.setProperty("--go", "1");
          });
          card.addEventListener("pointerleave", function () {
            card.style.setProperty("--rx", "0deg");
            card.style.setProperty("--ry", "0deg");
            card.style.setProperty("--sc", "1");
            card.style.setProperty("--go", "0");
          });
        })(tilts[ti]);
      }
    }

    /* ---------- 3. Interactive 3D Coverflow Showcase Deck ---------- */
    var deck = document.getElementById("skr-3d-deck");
    if (deck) {
      var cards = Array.prototype.slice.call(deck.querySelectorAll(".s3d-deck-card"));
      var cur = 0;
      var layoutDeck = function () {
        var total = cards.length;
        if (!total) return;
        for (var i = 0; i < total; i++) {
          var diff = i - cur;
          if (diff > total / 2) diff -= total;
          if (diff < -total / 2) diff += total;
          var abs = Math.abs(diff);
          var c = cards[i];
          c.classList.toggle("is-active", diff === 0);
          if (abs > 2) {
            c.style.opacity = "0";
            c.style.pointerEvents = "none";
            c.style.transform = "translate3d(" + (diff * 160) + "px, 0, -280px) scale(0.65)";
            c.style.zIndex = "1";
          } else {
            var tx = diff * (window.innerWidth < 640 ? 135 : 220);
            var tz = -abs * 115;
            var ry = -diff * 22;
            var sc = diff === 0 ? 1 : 0.86 - abs * 0.06;
            c.style.opacity = diff === 0 ? "1" : String(Math.max(0.45, 0.88 - abs * 0.22));
            c.style.pointerEvents = "auto";
            c.style.zIndex = String(10 - abs);
            c.style.transform = "translate3d(" + tx + "px, 0, " + tz + "px) rotateY(" + ry + "deg) scale(" + sc + ")";
          }
        }
      };

      for (var ci = 0; ci < cards.length; ci++) {
        (function (idx) {
          cards[idx].addEventListener("click", function (e) {
            if (idx !== cur) {
              e.preventDefault();
              e.stopPropagation();
              cur = idx;
              layoutDeck();
            }
          });
        })(ci);
      }

      var prevBtn = root.querySelector("[data-deck-prev]");
      var nextBtn = root.querySelector("[data-deck-next]");
      if (prevBtn) prevBtn.addEventListener("click", function () { cur = (cur - 1 + cards.length) % cards.length; layoutDeck(); });
      if (nextBtn) nextBtn.addEventListener("click", function () { cur = (cur + 1) % cards.length; layoutDeck(); });

      var touchX = null;
      deck.addEventListener("touchstart", function (e) { touchX = e.touches[0].clientX; }, { passive: true });
      deck.addEventListener("touchend", function (e) {
        if (touchX === null) return;
        var dx = e.changedTouches[0].clientX - touchX;
        if (Math.abs(dx) > 40) {
          cur = dx < 0 ? (cur + 1) % cards.length : (cur - 1 + cards.length) % cards.length;
          layoutDeck();
        }
        touchX = null;
      }, { passive: true });

      window.addEventListener("resize", layoutDeck);
      layoutDeck();
    }

    /* ---------- 4. Interactive Conversational Chat Widget (Zero Phone Calls) ---------- */
    var chatBox = root.querySelector("[data-s3d-chat]");
    if (chatBox) {
      var thread = chatBox.querySelector(".s3d-chat-bubbles");
      var input = chatBox.querySelector("input[type='text']");
      var sendBtn = chatBox.querySelector("[data-chat-send]");
      var chips = chatBox.querySelectorAll(".s3d-chat-chip");
      var selectedPrompt = "";
      var waDigits = (cfg && cfg.wa) || "";
      var brandName = (cfg && cfg.nome) || "equipe";

      var appendBubble = function (text, role) {
        if (!thread) return;
        var b = document.createElement("div");
        b.className = "s3d-bubble " + role;
        b.textContent = text;
        thread.appendChild(b);
        thread.scrollTop = thread.scrollHeight;
      };

      var openConversation = function (customMsg) {
        var finalMsg = (customMsg || (input ? input.value.trim() : "") || selectedPrompt || ("Olá! Vi o site de " + brandName + " e quero conversar para agendar um atendimento."));
        appendBubble(finalMsg, "user");
        if (waDigits) {
          setTimeout(function () {
            appendBubble("Abrindo sua conversa direto no WhatsApp com a equipe (sem precisar ligar)...", "bot");
            window.open("https://wa.me/" + waDigits + "?text=" + encodeURIComponent(finalMsg), "_blank", "noopener,noreferrer");
          }, 220);
        } else {
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(finalMsg).catch(function () {});
          }
          appendBubble("Mensagem pronta e copiada! Envie pelo botão de contato ou Instagram acima.", "bot");
        }
        if (input) input.value = "";
      };

      for (var k = 0; k < chips.length; k++) {
        (function (btn) {
          btn.addEventListener("click", function () {
            for (var j = 0; j < chips.length; j++) chips[j].classList.remove("on");
            btn.classList.add("on");
            selectedPrompt = btn.getAttribute("data-prompt") || btn.textContent || "";
            if (input) input.value = selectedPrompt;
          });
        })(chips[k]);
      }

      if (sendBtn) sendBtn.addEventListener("click", function () { openConversation(); });
      if (input) {
        input.addEventListener("keydown", function (e) {
          if (e.key === "Enter") { e.preventDefault(); openConversation(); }
        });
      }
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
