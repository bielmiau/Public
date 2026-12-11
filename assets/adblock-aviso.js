/* ============================================================
   Pronto PDF — Aviso de bloqueador de anúncios (adblock)
   ------------------------------------------------------------
   Detecta, sem forçar nada, se o visitante está com um
   bloqueador de anúncios ativo:
     1) elemento-isca com classes típicas de anúncio (os
        bloqueadores escondem/removem esse elemento);
     2) teste de carregamento do script do Google AdSense
        (bloqueadores impedem o carregamento).
   Só considera "bloqueado" quando os DOIS sinais confirmam e
   nenhum anúncio real está sendo exibido na página — assim,
   quem não usa bloqueador nunca vê o aviso, mesmo que o
   AdSense esteja sem anúncio para mostrar no momento.

   Se detectar, mostra UM aviso educado e dispensável, no
   máximo uma vez por sessão (sessionStorage). O aviso NÃO
   bloqueia o uso das ferramentas e NÃO tenta exibir anúncios
   por cima do bloqueador — apenas pede, com educação, que a
   pessoa desative o bloqueador para o site.
   ============================================================ */
(function () {
  "use strict";

  var SESSION_KEY = "pp_adblock_aviso_v1";
  var ADSENSE_SRC = "https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-8490650242575358";

  function sessionGet() {
    try { return window.sessionStorage.getItem(SESSION_KEY); } catch (e) { return null; }
  }
  function sessionSet(v) {
    try { window.sessionStorage.setItem(SESSION_KEY, v); } catch (e) {}
  }

  /* ---------- Textos nos 6 idiomas do site ---------- */
  var TEXTS = {
    pt: {
      title: "Você está usando um bloqueador de anúncios?",
      body: "O Pronto PDF é 100% gratuito e continua no ar graças aos anúncios. Se puder, desative o bloqueador para o prontopdf.com.br: leva só alguns segundos e ajuda a manter todas as ferramentas grátis, sem cadastro e sem limite. Se preferir, pode continuar usando o site normalmente.",
      recheck: "Já desativei",
      checking: "Verificando…",
      dismiss: "Continuar mesmo assim",
      still: "Ainda detectamos o bloqueador ativo. Confira se ele foi pausado/desativado para este site e tente de novo — ou continue usando o site normalmente.",
      label: "Aviso sobre bloqueador de anúncios"
    },
    en: {
      title: "Are you using an ad blocker?",
      body: "Pronto PDF is 100% free and stays online thanks to ads. If you can, please turn off your ad blocker for prontopdf.com.br: it takes just a few seconds and helps keep every tool free, with no sign-up and no limits. If you prefer, you can keep using the site as usual.",
      recheck: "I turned it off",
      checking: "Checking…",
      dismiss: "Continue anyway",
      still: "We still detect an active ad blocker. Check that it is paused/disabled for this site and try again — or just keep using the site as usual.",
      label: "Ad blocker notice"
    },
    es: {
      title: "¿Estás usando un bloqueador de anuncios?",
      body: "Pronto PDF es 100% gratuito y se mantiene en línea gracias a los anuncios. Si puedes, desactiva el bloqueador para prontopdf.com.br: toma solo unos segundos y ayuda a mantener todas las herramientas gratis, sin registro y sin límites. Si lo prefieres, puedes seguir usando el sitio normalmente.",
      recheck: "Ya lo desactivé",
      checking: "Comprobando…",
      dismiss: "Continuar de todos modos",
      still: "Todavía detectamos el bloqueador activo. Comprueba que esté en pausa/desactivado para este sitio e inténtalo de nuevo, o sigue usando el sitio normalmente.",
      label: "Aviso sobre bloqueador de anuncios"
    },
    fr: {
      title: "Vous utilisez un bloqueur de publicités ?",
      body: "Pronto PDF est 100 % gratuit et reste en ligne grâce aux publicités. Si vous le pouvez, désactivez votre bloqueur pour prontopdf.com.br : cela ne prend que quelques secondes et aide à garder tous les outils gratuits, sans inscription ni limite. Si vous préférez, vous pouvez continuer à utiliser le site normalement.",
      recheck: "Je l'ai désactivé",
      checking: "Vérification…",
      dismiss: "Continuer quand même",
      still: "Nous détectons toujours un bloqueur actif. Vérifiez qu'il est en pause/désactivé pour ce site et réessayez — ou continuez simplement à utiliser le site.",
      label: "Avis sur le bloqueur de publicités"
    },
    de: {
      title: "Verwenden Sie einen Werbeblocker?",
      body: "Pronto PDF ist 100 % kostenlos und bleibt dank Werbung online. Wenn möglich, deaktivieren Sie Ihren Werbeblocker für prontopdf.com.br: Es dauert nur wenige Sekunden und hilft, alle Tools kostenlos, ohne Registrierung und ohne Limit zu halten. Wenn Sie möchten, können Sie die Website auch einfach weiter nutzen.",
      recheck: "Ich habe ihn deaktiviert",
      checking: "Wird geprüft…",
      dismiss: "Trotzdem fortfahren",
      still: "Wir erkennen weiterhin einen aktiven Werbeblocker. Prüfen Sie, ob er für diese Website pausiert/deaktiviert ist, und versuchen Sie es erneut — oder nutzen Sie die Website einfach weiter.",
      label: "Hinweis zum Werbeblocker"
    },
    it: {
      title: "Stai usando un blocco pubblicità?",
      body: "Pronto PDF è gratuito al 100% e resta online grazie agli annunci. Se puoi, disattiva il blocco pubblicità per prontopdf.com.br: bastano pochi secondi e aiuti a mantenere tutti gli strumenti gratuiti, senza registrazione e senza limiti. Se preferisci, puoi continuare a usare il sito normalmente.",
      recheck: "L'ho disattivato",
      checking: "Verifica in corso…",
      dismiss: "Continua comunque",
      still: "Rileviamo ancora un blocco pubblicità attivo. Controlla che sia in pausa/disattivato per questo sito e riprova — oppure continua a usare il sito normalmente.",
      label: "Avviso sul blocco pubblicità"
    }
  };

  function pageLang() {
    try {
      var sel = document.getElementById("lang-select") || document.getElementById("lang-select-guide");
      if (sel && sel.value && TEXTS[sel.value]) return sel.value;
      if (typeof window.currentLang === "string" && TEXTS[window.currentLang]) return window.currentLang;
      var saved = null;
      try { saved = window.localStorage.getItem("prontopdf_lang"); } catch (e2) {}
      if (saved && TEXTS[saved]) return saved;
    } catch (e) {}
    return "pt";
  }

  /* ---------- Detecção ---------- */
  function detectAdblock(callback) {
    var baitHidden = false;
    var scriptBlocked = false;
    var adsWorking = false;
    var baitDone = false;
    var scriptDone = false;
    var finished = false;

    /* Se algum anúncio real já está exibido, não há bloqueio. */
    try {
      var slots = document.querySelectorAll("ins.adsbygoogle");
      for (var i = 0; i < slots.length; i++) {
        if (slots[i].getAttribute("data-ad-status") === "filled") adsWorking = true;
        var fr = slots[i].querySelector("iframe");
        if (fr && slots[i].offsetHeight > 10) adsWorking = true;
      }
    } catch (e) {}

    /* Sinal 1: elemento-isca com classes típicas de anúncio. */
    var bait = document.createElement("div");
    bait.className = "pub_300x250 pub_300x250m pub_728x90 text-ad textAd text_ad text_ads text-ads text-ad-links ad-banner adsbox";
    bait.setAttribute("aria-hidden", "true");
    bait.style.cssText = "position:absolute!important;left:-9999px!important;top:-9999px!important;width:120px!important;height:20px!important;pointer-events:none!important;";
    bait.innerHTML = "&nbsp;";
    document.body.appendChild(bait);

    setTimeout(function () {
      try {
        if (!bait.parentNode) {
          baitHidden = true; /* o bloqueador removeu a isca */
        } else {
          var cs = window.getComputedStyle(bait);
          if (!cs || cs.display === "none" || cs.visibility === "hidden" || bait.offsetHeight === 0 || bait.offsetParent === null) {
            baitHidden = true;
          }
          if (bait.parentNode) bait.parentNode.removeChild(bait);
        }
      } catch (e) {}
      baitDone = true;
      maybeFinish();
    }, 250);

    /* Sinal 2: o script do AdSense consegue carregar? */
    var test = document.createElement("script");
    test.async = true;
    test.src = ADSENSE_SRC;
    var timer = setTimeout(function () {
      /* Sem resposta em 5s: inconclusivo — não incomoda o visitante. */
      scriptDone = true;
      maybeFinish();
    }, 5000);
    test.onload = function () {
      adsWorking = true;
      clearTimeout(timer);
      scriptDone = true;
      maybeFinish();
    };
    test.onerror = function () {
      scriptBlocked = true;
      clearTimeout(timer);
      scriptDone = true;
      maybeFinish();
    };
    document.head.appendChild(test);

    function maybeFinish() {
      if (finished || !baitDone || !scriptDone) return;
      finished = true;
      /* Bloqueado só com os dois sinais confirmados e nenhum anúncio real na página. */
      callback(!adsWorking && baitHidden && scriptBlocked);
    }
  }

  /* ---------- Aviso ---------- */
  var CSS = [
    ".pp-ab{position:fixed;left:14px;right:14px;bottom:calc(14px + env(safe-area-inset-bottom,0px));z-index:85;max-width:680px;margin:0 auto;background:var(--surface,#fff);color:var(--ink,#101613);border:2px solid var(--ink,#101613);border-radius:6px;box-shadow:var(--shadow,6px 6px 0 rgba(16,22,19,.9));padding:18px;display:none}",
    ".pp-ab.show{display:block}",
    ".pp-ab h2{margin:0 0 8px;font-size:1.05rem;line-height:1.3}",
    ".pp-ab p{margin:0 0 12px;font-size:.9rem;line-height:1.5;color:var(--ink-2,#45514A)}",
    ".pp-ab .pp-ab-still{display:none;margin:0 0 12px;padding:10px 12px;font-size:.86rem;line-height:1.45;background:var(--brand-soft,#FDECE3);border:1.5px solid var(--brand,#E8490F);border-radius:4px;color:var(--ink,#101613)}",
    ".pp-ab .pp-ab-still.show{display:block}",
    ".pp-ab .pp-ab-row{display:flex;gap:10px;flex-wrap:wrap}",
    ".pp-ab button{min-height:44px;padding:9px 18px;font-size:.88rem;font-weight:700;border-radius:4px;border:2px solid var(--ink,#101613);cursor:pointer;font-family:inherit}",
    ".pp-ab .pp-ab-yes{background:var(--brand,#E8490F);color:#fff;border-color:var(--ink,#101613)}",
    ".pp-ab .pp-ab-no{background:transparent;color:var(--ink,#101613)}",
    ".pp-ab button:disabled{opacity:.6;cursor:wait}",
    "@media (max-width:560px){.pp-ab{left:10px;right:10px;padding:14px}.pp-ab .pp-ab-row button{flex:1 1 auto}}",
    "@media (prefers-reduced-motion:no-preference){.pp-ab.show{animation:ppAbIn .25s ease-out}@keyframes ppAbIn{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}}"
  ].join("\n");

  function showNotice() {
    var t = TEXTS[pageLang()];

    var style = document.createElement("style");
    style.textContent = CSS;
    document.head.appendChild(style);

    var box = document.createElement("div");
    box.className = "pp-ab";
    box.setAttribute("role", "region");
    box.setAttribute("aria-label", t.label);

    var h = document.createElement("h2");
    h.textContent = t.title;
    var p = document.createElement("p");
    p.textContent = t.body;
    var still = document.createElement("p");
    still.className = "pp-ab-still";
    still.textContent = t.still;

    var row = document.createElement("div");
    row.className = "pp-ab-row";
    var btnYes = document.createElement("button");
    btnYes.type = "button";
    btnYes.className = "pp-ab-yes";
    btnYes.textContent = t.recheck;
    var btnNo = document.createElement("button");
    btnNo.type = "button";
    btnNo.className = "pp-ab-no";
    btnNo.textContent = t.dismiss;
    row.appendChild(btnYes);
    row.appendChild(btnNo);

    box.appendChild(h);
    box.appendChild(p);
    box.appendChild(still);
    box.appendChild(row);
    document.body.appendChild(box);

    /* Se o banner de cookies estiver visível, o aviso fica acima dele. */
    try {
      var cookie = document.getElementById("cookie-banner");
      if (cookie && (cookie.classList.contains("show") || cookie.offsetParent !== null) && cookie.offsetHeight > 0) {
        box.style.bottom = (cookie.offsetHeight + 28) + "px";
      }
    } catch (e) {}

    box.classList.add("show");
    sessionSet("shown"); /* no máximo uma vez por sessão */

    btnNo.addEventListener("click", function () {
      box.classList.remove("show");
      sessionSet("dismissed");
      if (box.parentNode) box.parentNode.removeChild(box);
    });

    btnYes.addEventListener("click", function () {
      btnYes.disabled = true;
      btnYes.textContent = t.checking;
      detectAdblock(function (blocked) {
        if (!blocked) {
          sessionSet("resolved");
          box.classList.remove("show");
          if (box.parentNode) box.parentNode.removeChild(box);
        } else {
          btnYes.disabled = false;
          btnYes.textContent = t.recheck;
          still.classList.add("show");
        }
      });
    });
  }

  /* ---------- Início ---------- */
  function start() {
    if (sessionGet()) return; /* já tratado nesta sessão */
    if (!document.body) return;
    setTimeout(function () {
      if (sessionGet()) return;
      detectAdblock(function (blocked) {
        if (blocked && !sessionGet()) showNotice();
      });
    }, 1800);
  }

  if (document.readyState === "complete" || document.readyState === "interactive") {
    if (document.body) start();
    else document.addEventListener("DOMContentLoaded", start);
  } else {
    document.addEventListener("DOMContentLoaded", start);
  }
})();
