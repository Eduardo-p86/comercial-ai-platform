/* SeekerAI Conversational Concierge (Escolha de serviço, Profissionais, Horários, Confirmação, Remarcar e Cancelar) */
(function () {
  "use strict";
  if (window.__skrConcierge) return;
  window.__skrConcierge = 1;

  function ready() {
    var cfgEl = document.getElementById("skr-cfg");
    var cfg = {};
    try {
      cfg = cfgEl && cfgEl.textContent ? JSON.parse(cfgEl.textContent) : {};
    } catch (e) {
      cfg = {};
    }

    var root = document.querySelector(".skr-exp");
    var drawer = document.getElementById("skr-chat-drawer");
    var trigger = document.getElementById("skr-concierge-trigger");
    var inlineBox = document.querySelector("[data-inline-chat]");
    if (!drawer && !inlineBox) return;

    var STORAGE_KEY = "skr_bookings_" + (cfg.slug || "local");
    var svList = Array.isArray(cfg.sv) ? cfg.sv : [];
    var prosList = Array.isArray(cfg.pros) ? cfg.pros : [];
    var dows = ["dom", "seg", "ter", "qua", "qui", "sex", "sab"];

    function esc(s) {
      return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
        return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
      });
    }

    function loadBookings() {
      try {
        var raw = localStorage.getItem(STORAGE_KEY);
        var arr = raw ? JSON.parse(raw) : [];
        return Array.isArray(arr) ? arr : [];
      } catch (e) {
        return [];
      }
    }

    function saveBookings(list) {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(list.slice(0, 12)));
      } catch (e) {}
    }

    function nextDays() {
      var list = [];
      var now = new Date();
      for (var i = 0; i < 14; i++) {
        var d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
        var w = cfg.hrs ? cfg.hrs[String(d.getDay())] : null;
        var aberto = cfg.hrs ? !!(w && w.length) : d.getDay() !== 0;
        list.push({
          iso: d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2),
          label: dows[d.getDay()] + ", " + ("0" + d.getDate()).slice(-2) + "/" + ("0" + (d.getMonth() + 1)).slice(-2),
          dayNum: d.getDate(),
          dow: dows[d.getDay()],
          dateObj: d,
          aberto: aberto,
        });
      }
      return list;
    }

    function toMin(hhmm) {
      var p = String(hhmm).split(":");
      return (+p[0] || 0) * 60 + (+p[1] || 0);
    }

    function fmtMin(m) {
      return ("0" + Math.floor(m / 60)).slice(-2) + ":" + ("0" + (m % 60)).slice(-2);
    }

    function getSlotsForDay(dayItem) {
      if (!dayItem || !dayItem.aberto) return [];
      var windows = (cfg.hrs && cfg.hrs[String(dayItem.dateObj.getDay())]) || [["09:00", "19:30"]];
      var now = new Date();
      var isToday = dayItem.dateObj.toDateString() === now.toDateString();
      var minNow = now.getHours() * 60 + now.getMinutes() + 30;
      var bookings = loadBookings().filter(function (b) {
        return b.status !== "cancelado" && b.dateIso === dayItem.iso;
      });
      var taken = {};
      bookings.forEach(function (b) { taken[b.time] = true; });

      var slots = [];
      windows.forEach(function (w) {
        var s = toMin(w[0]);
        var e = toMin(w[1]);
        for (var m = s; m + 30 <= e; m += 30) {
          if (isToday && m < minNow) continue;
          var hm = fmtMin(m);
          slots.push({ time: hm, occupied: !!taken[hm] });
        }
      });
      return slots;
    }

    function waOpenUrl(text) {
      if (!cfg.wa) return "";
      return "https://wa.me/" + cfg.wa + "?text=" + encodeURIComponent(text);
    }

    var state = {
      open: false,
      tab: "chat", // "chat" | "pros" | "agenda"
      step: "service", // "service" | "pro" | "date" | "time" | "name" | "confirmed"
      service: null,
      pro: null,
      day: null,
      time: null,
      clientName: "",
      clientWa: "",
      rescheduleId: null,
      messages: [],
    };

    var streamEl = drawer ? drawer.querySelector("[data-chat-stream]") : null;
    var inputEl = drawer ? drawer.querySelector("[data-chat-input]") : null;
    var sendBtn = drawer ? drawer.querySelector("[data-chat-send]") : null;
    var tabBtns = drawer ? drawer.querySelectorAll("[data-chat-tab]") : [];
    var closeBtn = drawer ? drawer.querySelector("[data-chat-close]") : null;

    function pushMsg(role, html) {
      state.messages.push({ role: role, html: html });
    }

    function setTab(t) {
      state.tab = t;
      for (var i = 0; i < tabBtns.length; i++) {
        tabBtns[i].classList.toggle("is-on", tabBtns[i].getAttribute("data-chat-tab") === t);
      }
      render();
    }

    function openDrawer(opts) {
      opts = opts || {};
      state.open = true;
      if (drawer) drawer.classList.add("is-open");
      if (trigger) trigger.setAttribute("aria-expanded", "true");
      if (root) root.classList.add("has-chat-open");

      if (opts.tab) {
        state.tab = opts.tab;
      } else {
        state.tab = "chat";
      }

      if (opts.serviceIdx != null && svList[opts.serviceIdx]) {
        state.service = svList[opts.serviceIdx];
        state.rescheduleId = null;
        state.step = "pro";
        pushMsg("user", "Quero saber sobre: <strong>" + esc(state.service.n) + "</strong>");
        pushMsg("bot", "Ótima escolha! Deseja escolher algum profissional específico ou ir com o primeiro disponível?");
      } else if (opts.proName) {
        state.pro = opts.proName;
        state.rescheduleId = null;
        state.step = state.service ? "date" : "service";
        pushMsg("user", "Quero atendimento com <strong>" + esc(opts.proName) + "</strong>");
        pushMsg("bot", state.service ? "Certo! Escolha o melhor dia:" : "Perfeito! Qual serviço ou atendimento deseja realizar?");
      } else if (opts.promptText) {
        handleUserText(opts.promptText);
        return;
      } else if (state.messages.length === 0) {
        pushMsg(
          "bot",
          esc(cfg.chatIntro || ("Olá! Bem-vindo(a) a " + (cfg.nome || "nossa equipe") + ". Aqui você escolhe serviço, conhece os profissionais, consulta horários, confirma e até remarca ou cancela direto na conversa — sem telefonema."))
        );
      }

      setTab(state.tab);
      setTimeout(function () {
        if (streamEl) streamEl.scrollTop = streamEl.scrollHeight;
      }, 40);
    }

    function closeDrawer() {
      state.open = false;
      if (drawer) drawer.classList.remove("is-open");
      if (trigger) trigger.setAttribute("aria-expanded", "false");
    }

    function buildWhatsAppText(booking, prefix) {
      var lines = [
        prefix || ("Olá, " + (cfg.nome || "equipe") + "! Novo agendamento confirmado no site:"),
        "• Código: " + booking.code,
        "• Serviço: " + booking.service,
        booking.pro ? "• Profissional: " + booking.pro : null,
        "• Data: " + booking.dateLabel,
        "• Horário: " + booking.time,
        "• Cliente: " + booking.clientName,
        booking.clientWa ? "• Contato: " + booking.clientWa : null,
      ].filter(Boolean);
      return lines.join("\n");
    }

    function downloadIcs(booking) {
      try {
        var dt = booking.dateIso.replace(/-/g, "") + "T" + booking.time.replace(":", "") + "00";
        var content = [
          "BEGIN:VCALENDAR",
          "VERSION:2.0",
          "BEGIN:VEVENT",
          "SUMMARY:" + (cfg.nome || "Agendamento") + " — " + booking.service,
          "DESCRIPTION:Código " + booking.code + " · Profissional: " + (booking.pro || "A definir"),
          "LOCATION:" + (cfg.end || ""),
          "DTSTART:" + dt,
          "END:VEVENT",
          "END:VCALENDAR",
        ].join("\r\n");
        var blob = new Blob([content], { type: "text/calendar;charset=utf-8" });
        var url = URL.createObjectURL(blob);
        var a = document.createElement("a");
        a.href = url;
        a.download = booking.code + ".ics";
        a.click();
        setTimeout(function () { URL.revokeObjectURL(url); }, 800);
      } catch (e) {}
    }

    function confirmCurrentBooking() {
      var nameVal = (state.clientName || "").trim();
      if (!nameVal) {
        pushMsg("bot", "Informe seu <strong>nome</strong> para emitir sua confirmação:");
        render();
        return;
      }

      var list = loadBookings();
      var code = state.rescheduleId
        ? state.rescheduleId
        : "#AGD-" + Math.floor(1000 + Math.random() * 9000);

      var entry = {
        code: code,
        service: state.service ? state.service.n : (svList[0] ? svList[0].n : "Atendimento Personalizado"),
        pro: state.pro || "Primeiro disponível",
        dateIso: state.day ? state.day.iso : nextDays()[0].iso,
        dateLabel: state.day ? state.day.label : nextDays()[0].label,
        time: state.time || "10:00",
        clientName: nameVal,
        clientWa: (state.clientWa || "").trim(),
        status: state.rescheduleId ? "remarcado" : "confirmado",
        createdAt: new Date().toISOString(),
      };

      if (state.rescheduleId) {
        list = list.map(function (b) { return b.code === state.rescheduleId ? entry : b; });
      } else {
        list.unshift(entry);
      }
      saveBookings(list);

      var waHref = waOpenUrl(
        buildWhatsAppText(
          entry,
          state.rescheduleId
            ? "Olá! Remarquei meu horário pelo chat do site:"
            : "Olá! Acabei de confirmar este agendamento pelo chat do site:"
        )
      );

      state.step = "confirmed";
      var badgeTitle = state.rescheduleId ? "REMARCAÇÃO CONFIRMADA" : "AGENDAMENTO CONFIRMADO";
      state.rescheduleId = null;

      pushMsg(
        "bot",
        '<div class="skr-confirm-ticket" data-ticket-code="' + esc(entry.code) + '">' +
          '<strong class="code">' + badgeTitle + " · " + esc(entry.code) + "</strong>" +
          '<div style="font-size:14px;font-weight:700">' + esc(entry.service) + "</div>" +
          '<div style="font-size:12.5px;color:var(--sk-muted)">' +
            "Profissional: <strong style='color:var(--sk-text)'>" + esc(entry.pro) + "</strong><br/>" +
            "Quando: <strong style='color:var(--sk-text)'>" + esc(entry.dateLabel) + " às " + esc(entry.time) + "</strong><br/>" +
            "Cliente: <strong style='color:var(--sk-text)'>" + esc(entry.clientName) + "</strong>" +
          "</div>" +
          '<div class="skr-chat-choices" style="margin-top:6px">' +
            (waHref
              ? '<a class="skr-choice-chip is-picked" href="' + esc(waHref) + '" target="_blank" rel="noopener noreferrer" style="text-decoration:none">Enviar no WhatsApp oficial ↗</a>'
              : "") +
            '<button type="button" class="skr-choice-chip" data-ics-code="' + esc(entry.code) + '">Salvar no Calendário</button>' +
            '<button type="button" class="skr-choice-chip" data-resched-code="' + esc(entry.code) + '">Remarcar</button>' +
            '<button type="button" class="skr-choice-chip" data-cancel-code="' + esc(entry.code) + '">Cancelar</button>' +
          "</div>" +
        "</div>"
      );
      render();
    }

    function cancelBooking(code) {
      var list = loadBookings();
      var found = null;
      list = list.map(function (b) {
        if (b.code === code) {
          found = Object.assign({}, b, { status: "cancelado" });
          return found;
        }
        return b;
      });
      saveBookings(list);
      if (found) {
        var waCancel = waOpenUrl("Olá! Preciso cancelar meu agendamento " + found.code + " (" + found.service + " em " + found.dateLabel + " às " + found.time + ").");
        pushMsg("user", "Cancelar agendamento " + esc(found.code));
        pushMsg(
          "bot",
          "Agendamento <strong>" + esc(found.code) + "</strong> cancelado e horário liberado na agenda. " +
          (waCancel ? '<br/><a href="' + esc(waCancel) + '" target="_blank" rel="noopener noreferrer" style="color:var(--sk-accent);font-weight:700">Avisar recepção no WhatsApp ↗</a>' : "") +
          '<div class="skr-chat-choices" style="margin-top:8px"><button type="button" class="skr-choice-chip" data-new-booking>Agendar outro horário</button></div>'
        );
      }
      setTab("chat");
    }

    function startReschedule(code) {
      var list = loadBookings();
      var target = list.find(function (b) { return b.code === code; });
      if (!target) return;
      state.rescheduleId = target.code;
      state.service = svList.find(function (s) { return s.n === target.service; }) || { n: target.service };
      state.pro = target.pro;
      state.clientName = target.clientName;
      state.clientWa = target.clientWa || "";
      state.day = null;
      state.time = null;
      state.step = "date";
      pushMsg("user", "Quero remarcar o código " + esc(target.code));
      pushMsg("bot", "Sem problemas! Escolha a <strong>nova data</strong> para <strong>" + esc(target.service) + "</strong>:");
      setTab("chat");
    }

    function handleUserText(raw) {
      var txt = (raw || "").trim();
      if (!txt) return;
      state.tab = "chat";
      pushMsg("user", esc(txt));

      var low = txt.toLowerCase();
      var activeBookings = loadBookings().filter(function (b) { return b.status !== "cancelado"; });

      if (/cancel/.test(low)) {
        if (activeBookings.length > 0) {
          pushMsg("bot", "Encontrei seu agendamento ativo. Clique em <strong>Cancelar</strong> no cartão ou acesse a aba <strong>Meus horários</strong>:");
          setTab("agenda");
          return;
        }
        pushMsg("bot", "Você ainda não possui reservas ativas neste navegador. Caso tenha combinado direto pelo WhatsApp, pode enviar o aviso por lá.");
      } else if (/remarc|alter|mudar|trocar/.test(low)) {
        if (activeBookings.length > 0) {
          startReschedule(activeBookings[0].code);
          return;
        }
        pushMsg("bot", "Não há reserva ativa neste dispositivo ainda — escolha abaixo o serviço e o novo horário desejado:");
        state.step = "service";
      } else if (/profiss|equipe|quem|barbeir|chef|stylist|m[eé]dic|espec/.test(low)) {
        setTab("pros");
        return;
      } else if (/hor[aá]r|agenda|vaga|dispon/.test(low)) {
        state.step = "date";
        pushMsg("bot", "Consultando os horários abertos! Escolha o dia desejado abaixo:");
      } else if (state.step === "name" && !/^(oi|ol[aá]|bom|boa)/.test(low)) {
        state.clientName = txt;
        confirmCurrentBooking();
        return;
      } else {
        // Match typed service keyword if possible
        var matchedSv = svList.find(function (s) {
          return low.indexOf(s.n.toLowerCase().split(" ")[0]) !== -1;
        });
        if (matchedSv) {
          state.service = matchedSv;
          state.step = "pro";
          pushMsg("bot", "Perfeito, selecionei <strong>" + esc(matchedSv.n) + "</strong>! Agora escolha o profissional ou avance para os horários:");
        } else {
          state.step = "service";
          pushMsg("bot", "Estou pronto para organizar tudo por aqui. Qual serviço deseja agendar ou consultar?");
        }
      }
      render();
    }

    function renderChatFlowControls() {
      var days = nextDays();
      var html = "";

      if (state.step === "service") {
        html += '<div class="skr-msg bot"><strong>1. Escolha o serviço:</strong><div class="skr-chat-choices">';
        svList.forEach(function (s, idx) {
          html += '<button type="button" class="skr-choice-chip" data-pick-sv="' + idx + '">' + esc(s.n) + (s.d ? "<small>~" + s.d + " min</small>" : "") + "</button>";
        });
        html += "</div></div>";
      } else if (state.step === "pro") {
        html += '<div class="skr-msg bot"><strong>2. Escolha quem atende você:</strong><div class="skr-chat-choices">';
        html += '<button type="button" class="skr-choice-chip is-picked" data-pick-pro="Sem preferência (primeiro disponível)">Sem preferência<small>Horário mais rápido</small></button>';
        prosList.forEach(function (p) {
          html += '<button type="button" class="skr-choice-chip" data-pick-pro="' + esc(p.name) + '">' + esc(p.name) + "<small>" + esc(p.role) + "</small></button>";
        });
        html += "</div></div>";
      } else if (state.step === "date") {
        html += '<div class="skr-msg bot"><strong>3. Consultar dias abertos:</strong><div class="skr-chat-choices">';
        days.filter(function (d) { return d.aberto; }).slice(0, 8).forEach(function (d) {
          html += '<button type="button" class="skr-choice-chip" data-pick-day="' + esc(d.iso) + '">' + esc(d.label) + "<small>" + getSlotsForDay(d).filter(function (s) { return !s.occupied; }).length + " horários</small></button>";
        });
        html += "</div></div>";
      } else if (state.step === "time") {
        var curDay = state.day || days.find(function (d) { return d.aberto; });
        var slots = getSlotsForDay(curDay);
        html += '<div class="skr-msg bot"><strong>4. Horários em ' + esc(curDay ? curDay.label : "") + ":</strong><div class=\"skr-chat-choices\">";
        slots.slice(0, 12).forEach(function (sl) {
          if (sl.occupied) {
            html += '<button type="button" class="skr-choice-chip" disabled style="opacity:.4;cursor:not-allowed">' + esc(sl.time) + "<small>Ocupado</small></button>";
          } else {
            html += '<button type="button" class="skr-choice-chip" data-pick-time="' + esc(sl.time) + '">' + esc(sl.time) + "</button>";
          }
        });
        html += '<button type="button" class="skr-choice-chip" data-back-date>← Trocar dia</button></div></div>';
      } else if (state.step === "name") {
        html +=
          '<div class="skr-msg bot">' +
            "<strong>5. Quase lá! Confirme seu nome no chat:</strong>" +
            '<div style="display:flex;flex-direction:column;gap:8px;margin-top:10px">' +
              '<input type="text" placeholder="Seu nome completo" value="' + esc(state.clientName) + '" data-input-cname style="padding:10px 12px;border-radius:10px;border:1px solid var(--sk-line);background:var(--sk-surface);color:var(--sk-text);font-size:13px"/>' +
              '<input type="tel" placeholder="Seu WhatsApp (opcional para retorno)" value="' + esc(state.clientWa) + '" data-input-cwa style="padding:10px 12px;border-radius:10px;border:1px solid var(--sk-line);background:var(--sk-surface);color:var(--sk-text);font-size:13px"/>' +
              '<button type="button" class="skr-svc-btn" style="background:var(--sk-accent);color:var(--sk-accent-ink);border-color:var(--sk-accent)" data-submit-booking>Confirmar agendamento agora ✓</button>' +
            "</div>" +
          "</div>";
      }

      return html;
    }

    function render() {
      if (!streamEl) return;
      var html = "";

      if (state.tab === "chat") {
        state.messages.forEach(function (m) {
          html += '<div class="skr-msg ' + m.role + '">' + m.html + "</div>";
        });
        html += renderChatFlowControls();
      } else if (state.tab === "pros") {
        html += '<div class="skr-msg bot"><strong>Nossa Equipe & Especialistas</strong><br/><span style="color:var(--sk-muted);font-size:12px">Toque em um profissional para consultar agenda e agendar direto com ele(a):</span></div>';
        prosList.forEach(function (p) {
          html +=
            '<div class="skr-pro-card" style="padding:16px">' +
              '<div class="skr-pro-head">' +
                '<div class="skr-pro-monogram">' + esc(p.name.slice(0, 2).toUpperCase()) + "</div>" +
                '<div><strong style="display:block;font-size:14px">' + esc(p.name) + '</strong><small style="color:var(--sk-accent);font-size:11.5px">' + esc(p.role) + "</small></div>" +
              "</div>" +
              '<p style="margin:0;font-size:12.5px;color:var(--sk-muted)">' + esc(p.specialty) + " · " + esc(p.bio) + "</p>" +
              '<button type="button" class="skr-svc-btn" data-select-pro-tab="' + esc(p.name) + '">Agendar com ' + esc(p.name.split("·")[0].trim()) + " →</button>" +
            "</div>";
        });
      } else if (state.tab === "agenda") {
        var bookings = loadBookings();
        if (bookings.length === 0) {
          html +=
            '<div class="skr-msg bot">Você ainda não possui reservas salvas neste navegador.<div class="skr-chat-choices" style="margin-top:8px"><button type="button" class="skr-choice-chip is-picked" data-new-booking>Fazer primeiro agendamento →</button></div></div>';
        } else {
          bookings.forEach(function (b) {
            var isCancel = b.status === "cancelado";
            html +=
              '<div class="skr-confirm-ticket" style="' + (isCancel ? "opacity:0.55;border-color:var(--sk-line)" : "") + '">' +
                '<strong class="code">' + esc(b.code) + " · " + esc(b.status.toUpperCase()) + "</strong>" +
                '<div style="font-weight:700;font-size:14px">' + esc(b.service) + "</div>" +
                '<div style="font-size:12.5px;color:var(--sk-muted)">' + esc(b.dateLabel) + " às " + esc(b.time) + " · " + esc(b.pro) + "</div>" +
                (!isCancel
                  ? '<div class="skr-chat-choices" style="margin-top:6px"><button type="button" class="skr-choice-chip" data-resched-code="' + esc(b.code) + '">Remarcar</button><button type="button" class="skr-choice-chip" data-cancel-code="' + esc(b.code) + '">Cancelar</button></div>'
                  : "") +
              "</div>";
          });
          html += '<button type="button" class="skr-choice-chip is-picked" data-new-booking>+ Novo agendamento</button>';
        }
      }

      streamEl.innerHTML = html;
      bindDynamicEvents();
      streamEl.scrollTop = streamEl.scrollHeight;
    }

    function bindDynamicEvents() {
      if (!streamEl) return;
      streamEl.querySelectorAll("[data-pick-sv]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var idx = Number(btn.getAttribute("data-pick-sv"));
          state.service = svList[idx];
          state.step = "pro";
          pushMsg("user", esc(state.service.n));
          pushMsg("bot", "Excelente! Qual profissional você prefere?");
          render();
        });
      });

      streamEl.querySelectorAll("[data-pick-pro]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          state.pro = btn.getAttribute("data-pick-pro");
          state.step = "date";
          pushMsg("user", esc(state.pro));
          pushMsg("bot", "Combinado! Agora veja os dias com agenda aberta:");
          render();
        });
      });

      streamEl.querySelectorAll("[data-pick-day]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var iso = btn.getAttribute("data-pick-day");
          state.day = nextDays().find(function (d) { return d.iso === iso; }) || null;
          state.step = "time";
          pushMsg("user", state.day ? esc(state.day.label) : esc(iso));
          pushMsg("bot", "Escolha o melhor horário abaixo:");
          render();
        });
      });

      streamEl.querySelectorAll("[data-pick-time]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          state.time = btn.getAttribute("data-pick-time");
          pushMsg("user", "Horário: " + esc(state.time));
          if (state.rescheduleId && state.clientName) {
            confirmCurrentBooking();
          } else {
            state.step = "name";
            pushMsg("bot", "Excelente! Só me confirme seu nome abaixo para gerar seu comprovante:");
            render();
          }
        });
      });

      var backDate = streamEl.querySelector("[data-back-date]");
      if (backDate) {
        backDate.addEventListener("click", function () {
          state.step = "date";
          render();
        });
      }

      var cNameEl = streamEl.querySelector("[data-input-cname]");
      if (cNameEl) cNameEl.addEventListener("input", function () { state.clientName = cNameEl.value; });
      var cWaEl = streamEl.querySelector("[data-input-cwa]");
      if (cWaEl) cWaEl.addEventListener("input", function () { state.clientWa = cWaEl.value; });

      var submitBk = streamEl.querySelector("[data-submit-booking]");
      if (submitBk) submitBk.addEventListener("click", confirmCurrentBooking);

      streamEl.querySelectorAll("[data-resched-code]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          startReschedule(btn.getAttribute("data-resched-code"));
        });
      });

      streamEl.querySelectorAll("[data-cancel-code]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          cancelBooking(btn.getAttribute("data-cancel-code"));
        });
      });

      streamEl.querySelectorAll("[data-ics-code]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var code = btn.getAttribute("data-ics-code");
          var b = loadBookings().find(function (x) { return x.code === code; });
          if (b) downloadIcs(b);
        });
      });

      streamEl.querySelectorAll("[data-new-booking]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          state.rescheduleId = null;
          state.step = "service";
          setTab("chat");
        });
      });

      streamEl.querySelectorAll("[data-select-pro-tab]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          openDrawer({ proName: btn.getAttribute("data-select-pro-tab") });
        });
      });
    }

    if (trigger) {
      trigger.addEventListener("click", function () {
        if (state.open) closeDrawer();
        else openDrawer();
      });
    }

    if (closeBtn) closeBtn.addEventListener("click", closeDrawer);

    for (var tb = 0; tb < tabBtns.length; tb++) {
      (function (btn) {
        btn.addEventListener("click", function () {
          setTab(btn.getAttribute("data-chat-tab") || "chat");
        });
      })(tabBtns[tb]);
    }

    if (sendBtn && inputEl) {
      sendBtn.addEventListener("click", function () {
        var v = inputEl.value;
        inputEl.value = "";
        handleUserText(v);
      });
      inputEl.addEventListener("keydown", function (e) {
        if (e.key === "Enter") {
          e.preventDefault();
          var v = inputEl.value;
          inputEl.value = "";
          handleUserText(v);
        }
      });
    }

    // Bind page-wide triggers seamlessly
    document.addEventListener("click", function (e) {
      var bkBtn = e.target && e.target.closest && e.target.closest("[data-bk-open]");
      if (bkBtn) {
        e.preventDefault();
        var rawIdx = bkBtn.getAttribute("data-bk-open");
        var idx = rawIdx && rawIdx !== "any" ? parseInt(rawIdx, 10) : null;
        openDrawer({ serviceIdx: !isNaN(idx) ? idx : null });
        return;
      }

      var proBtn = e.target && e.target.closest && e.target.closest("[data-pro-open]");
      if (proBtn) {
        e.preventDefault();
        openDrawer({ proName: proBtn.getAttribute("data-pro-open") });
        return;
      }

      var tabTrigger = e.target && e.target.closest && e.target.closest("[data-concierge-tab]");
      if (tabTrigger) {
        e.preventDefault();
        openDrawer({ tab: tabTrigger.getAttribute("data-concierge-tab") });
        return;
      }

      var inlineChip = e.target && e.target.closest && e.target.closest("[data-inline-prompt]");
      if (inlineChip) {
        e.preventDefault();
        openDrawer({ promptText: inlineChip.getAttribute("data-inline-prompt") });
      }
    });

    // Inline composer on the page jumps smoothly into the live drawer
    if (inlineBox) {
      var inInput = inlineBox.querySelector("[data-inline-input]");
      var inSend = inlineBox.querySelector("[data-inline-send]");
      if (inSend && inInput) {
        inSend.addEventListener("click", function () {
          var v = inInput.value.trim();
          inInput.value = "";
          openDrawer({ promptText: v || "Quero consultar horários disponíveis" });
        });
        inInput.addEventListener("keydown", function (e) {
          if (e.key === "Enter") {
            e.preventDefault();
            inSend.click();
          }
        });
      }
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", ready);
  } else {
    ready();
  }
})();
