/* Pronto PDF — cabeçalho responsivo + some ao descer e volta ao subir.
   Até 1100px a navegação recolhe num botão de menu (hambúrguer) e a
   barra fica numa linha só: marca, orçamento (quando cabe), idioma,
   tema e menu. O seletor de idioma mostra a sigla curta onde o nome
   completo não cabe e o nome completo onde cabe, sem truncar.
   O cabeçalho continua sticky e ocupando o mesmo espaço no fluxo; só o
   visual desliza para cima (classe .cabecalho-oculto em pronto-visual.css),
   então o conteúdo não pula e nenhum anúncio é afetado. Com o menu
   aberto, a barra não some no meio do uso.
   Sem este script, o cabeçalho fica visível e funcional como antes. */
(function () {
  "use strict";

  var header = document.querySelector("header.site") ||
               document.querySelector("body > header");
  if (!header) return;

  /* ---------- menu recolhível + idioma curto/completo ---------- */
  var TEXTOS = {
    pt: { abrir: "Abrir menu", fechar: "Fechar menu", orcamento: "Faça um orçamento" },
    en: { abrir: "Open menu", fechar: "Close menu", orcamento: "Create a quote" },
    es: { abrir: "Abrir menú", fechar: "Cerrar menú", orcamento: "Haz un presupuesto" },
    fr: { abrir: "Ouvrir le menu", fechar: "Fermer le menu", orcamento: "Faire un devis" },
    de: { abrir: "Menü öffnen", fechar: "Menü schließen", orcamento: "Angebot erstellen" },
    it: { abrir: "Apri menu", fechar: "Chiudi menu", orcamento: "Fai un preventivo" }
  };
  var NOMES_IDIOMA = {
    pt: "PT — Português", en: "EN — English", es: "ES — Español",
    fr: "FR — Français", de: "DE — Deutsch", it: "IT — Italiano"
  };
  var nav = header.querySelector("nav.main");
  var seletorIdioma = header.querySelector(".lang-select");
  var botaoMenu = null;
  var atalhoOrcamento = null;

  function idiomaAtual() {
    var lang = null;
    try { lang = window.localStorage.getItem("prontopdf_lang"); } catch (e) {}
    if (!lang && seletorIdioma) lang = seletorIdioma.value;
    return TEXTOS[lang] ? lang : "pt";
  }
  function menuAberto() {
    return header.classList.contains("pp-menu-aberto");
  }
  function rotularMenu() {
    if (!botaoMenu) return;
    var t = TEXTOS[idiomaAtual()];
    botaoMenu.setAttribute("aria-label", menuAberto() ? t.fechar : t.abrir);
    botaoMenu.setAttribute("aria-expanded", menuAberto() ? "true" : "false");
    if (atalhoOrcamento) atalhoOrcamento.textContent = t.orcamento;
  }
  function fecharMenu(devolverFoco) {
    if (!menuAberto()) return;
    header.classList.remove("pp-menu-aberto");
    rotularMenu();
    if (devolverFoco && botaoMenu) botaoMenu.focus();
  }

  if (nav) {
    if (!nav.id) nav.id = "pp-nav-principal";
    botaoMenu = document.createElement("button");
    botaoMenu.type = "button";
    botaoMenu.className = "pp-menu-btn";
    botaoMenu.setAttribute("aria-controls", nav.id);
    botaoMenu.setAttribute("aria-expanded", "false");
    botaoMenu.innerHTML =
      '<span class="pp-bar" aria-hidden="true"></span>' +
      '<span class="pp-bar" aria-hidden="true"></span>' +
      '<span class="pp-bar" aria-hidden="true"></span>';
    var botaoTema = header.querySelector(".theme-btn");
    if (botaoTema && botaoTema.parentNode) {
      botaoTema.parentNode.insertBefore(botaoMenu, botaoTema.nextSibling);
    } else {
      header.appendChild(botaoMenu);
    }
    botaoMenu.addEventListener("click", function () {
      var abrir = !menuAberto();
      header.classList.toggle("pp-menu-aberto", abrir);
      if (abrir) header.classList.remove("cabecalho-oculto");
      rotularMenu();
    });
    nav.addEventListener("click", function (evento) {
      if (evento.target.closest && evento.target.closest("a")) fecharMenu(false);
    });
    document.addEventListener("pointerdown", function (evento) {
      if (menuAberto() && !header.contains(evento.target)) fecharMenu(false);
    });
    document.addEventListener("keydown", function (evento) {
      if (evento.key === "Escape" && menuAberto()) fecharMenu(true);
    });

    /* atalho "Faça um orçamento" na barra (visível só quando cabe;
       o link original continua no menu para as telas menores) */
    var linkOrcamento = nav.querySelector("a.nav-orcamento");
    var marca = header.querySelector(".brand") || header.querySelector("a");
    if (linkOrcamento && marca && marca.parentNode) {
      atalhoOrcamento = document.createElement("a");
      atalhoOrcamento.className = "pp-orc-cta";
      atalhoOrcamento.href = linkOrcamento.getAttribute("href");
      atalhoOrcamento.textContent = TEXTOS[idiomaAtual()].orcamento;
      marca.parentNode.insertBefore(atalhoOrcamento, marca.nextSibling);
    }
    document.documentElement.classList.add("pp-nav-js");
    rotularMenu();
  }

  /* sigla curta onde o nome completo apertaria a barra:
     celular (<720px) e faixa estreita do menu completo (1101–1279px) */
  function ajustarIdioma() {
    var w = window.innerWidth || document.documentElement.clientWidth || 0;
    var curto = w < 720 || (w > 1100 && w < 1280);
    document.documentElement.classList.toggle("pp-lang-curto", curto);
    if (!seletorIdioma) return;
    Array.prototype.forEach.call(seletorIdioma.options, function (opcao) {
      var codigo = (opcao.value || "").toLowerCase();
      if (NOMES_IDIOMA[codigo]) {
        opcao.textContent = curto ? codigo.toUpperCase() : NOMES_IDIOMA[codigo];
      }
    });
  }
  ajustarIdioma();
  if (seletorIdioma) {
    seletorIdioma.addEventListener("change", function () {
      /* a tradução da interface roda no mesmo evento; rotula depois dela */
      setTimeout(rotularMenu, 0);
    });
  }
  window.addEventListener("resize", function () {
    ajustarIdioma();
    if ((window.innerWidth || 0) > 1100) fecharMenu(false);
  }, { passive: true });

  var CLASSE = "cabecalho-oculto";
  /* presente só enquanto o foco dentro do cabeçalho veio do teclado;
     é o que mantém a barra visível para quem navega por Tab (inclusive
     no seletor de idioma, onde :focus-visible pode casar até no clique) */
  var CLASSE_FOCO_TECLADO = "cabecalho-foco-teclado";
  /* folga (histerese): só troca de estado depois de acumular estes pixels
     na mesma direção, para tremidas de rolagem não fazerem a barra piscar */
  var FOLGA_DESCER = 8;
  var FOLGA_SUBIR = 8;

  var ultimoY = Math.max(0, window.scrollY || 0);
  var acumulado = 0; /* pixels acumulados na direção atual (+ desce, - sobe) */
  var altura = header.offsetHeight || 0;
  var agendado = false;
  var usandoTeclado = false;

  function mostrar() {
    if (header.classList.contains(CLASSE)) header.classList.remove(CLASSE);
  }
  function esconder() {
    if (!header.classList.contains(CLASSE)) header.classList.add(CLASSE);
  }

  /* Não esconder no meio de uma interação: arrastando cartões (rolagem
     automática nas bordas), menu aberto, ou foco de teclado dentro do
     cabeçalho (senão o foco ficaria invisível). Foco vindo do mouse/toque
     (ex.: tema ou seletor de idioma recém-clicados) não trava a barra:
     ele não ganha a classe CLASSE_FOCO_TECLADO. */
  function emUso() {
    if (document.documentElement.classList.contains("pp-dragging")) return true;
    if (header.querySelector('[aria-expanded="true"]')) return true;
    if (header.classList.contains(CLASSE_FOCO_TECLADO)) return true;
    return false;
  }

  function avaliar() {
    agendado = false;
    var y = Math.max(0, window.scrollY || 0);
    var delta = y - ultimoY;
    ultimoY = y;
    if (delta === 0) return;

    /* acumula na direção atual; mudou de direção, recomeça a contagem */
    if ((delta > 0) !== (acumulado > 0)) acumulado = delta;
    else acumulado += delta;

    /* no topo (ou perto dele), a barra fica sempre visível */
    var limiteTopo = Math.max(80, altura);
    if (y <= limiteTopo) {
      acumulado = 0;
      mostrar();
      return;
    }

    if (delta > 0 && acumulado >= FOLGA_DESCER) {
      if (!emUso()) esconder();
    } else if (delta < 0 && acumulado <= -FOLGA_SUBIR) {
      mostrar();
    }
  }

  function aoRolar() {
    if (!agendado) {
      agendado = true;
      window.requestAnimationFrame(avaliar);
    }
  }

  window.addEventListener("scroll", aoRolar, { passive: true });
  window.addEventListener("resize", function () {
    altura = header.offsetHeight || altura;
    ultimoY = Math.max(0, window.scrollY || 0);
    acumulado = 0;
    if (ultimoY <= Math.max(80, altura)) mostrar();
  }, { passive: true });

  /* Se algum elemento do cabeçalho receber foco, a barra reaparece.
     A marca de foco de teclado só entra quando o foco veio do teclado
     (Tab); clique/toque no tema ou no idioma não marca, então descer a
     tela em seguida esconde a barra normalmente. */
  header.addEventListener("focusin", function () {
    acumulado = 0;
    mostrar();
    header.classList.toggle(CLASSE_FOCO_TECLADO, usandoTeclado);
  });
  header.addEventListener("focusout", function (evento) {
    if (!header.contains(evento.relatedTarget)) {
      header.classList.remove(CLASSE_FOCO_TECLADO);
    }
  });

  /* modalidade de entrada: distingue foco de teclado do foco de mouse/toque */
  window.addEventListener("keydown", function (evento) {
    usandoTeclado = true;
    /* operando o cabeçalho pelo teclado depois de um clique (setas no
       seletor de idioma aberto/fechado, Enter/Espaço no tema, Tab):
       passa a valer como foco de teclado e a barra não some no meio.
       Teclas de rolagem da página (setas/PageDown num link ou botão)
       não marcam: descer a tela continua escondendo a barra. */
    var ativo = document.activeElement;
    /* Escape só fecha o seletor: não marca, senão clicar no idioma,
       desistir com Escape e descer a tela travaria a barra de novo */
    var operandoSeletor = ativo && ativo.tagName === "SELECT" &&
      evento.key !== "Escape" && evento.key !== "Tab";
    if (ativo && header.contains(ativo) &&
        (operandoSeletor ||
         evento.key === "Tab" || evento.key === "Enter" || evento.key === " ")) {
      header.classList.add(CLASSE_FOCO_TECLADO);
    }
  }, true);
  window.addEventListener("pointerdown", function () {
    usandoTeclado = false;
    header.classList.remove(CLASSE_FOCO_TECLADO);
  }, true);
  window.addEventListener("wheel", function () { usandoTeclado = false; }, { passive: true, capture: true });
})();
