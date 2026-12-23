/* Pronto PDF — orçamento em etapas.
   Monta o passo a passo (Seus dados → Cliente → Itens e valores →
   Desconto e total → Condições → Prévia e baixar) a partir do
   formulário que já existe na página, sem mudar campos, rascunho
   nem o PDF gerado pelo motor. Vale para a página principal e para
   as páginas por profissão. Sem este script, o formulário longo
   continua funcionando como antes. */
(function () {
  "use strict";

  var layout = document.querySelector(".orc-layout");
  var formCol = document.querySelector(".orc-form-col");
  var previewCol = document.querySelector(".orc-preview-col");
  if (!layout || !formCol || !previewCol) return;
  if (!document.getElementById("o-itens") || !document.getElementById("btn-process")) return;

  var TEXTOS = {
    pt: {
      etapa: "Etapa", de: "de", continuar: "Continuar", voltar: "Voltar",
      total: "Total", totalAteAgora: "Total até agora",
      nomes: ["Seus dados", "Cliente", "Itens e valores", "Desconto e total", "Condições", "Prévia e baixar"],
      descontoTitulo: "Desconto e total",
      descontoSub: "Confira o subtotal, aplique um desconto se quiser e veja o valor final do orçamento.",
      avisoVazio: "Você ainda não colocou nenhum item com valor. Se quiser, volte e preencha — ou toque em Continuar de novo para seguir assim mesmo.",
      irPara: "Ir para a etapa"
    },
    en: {
      etapa: "Step", de: "of", continuar: "Continue", voltar: "Back",
      total: "Total", totalAteAgora: "Total so far",
      nomes: ["Your details", "Client", "Items and prices", "Discount and total", "Terms", "Preview and download"],
      descontoTitulo: "Discount and total",
      descontoSub: "Check the subtotal, add a discount if you like, and see the final amount.",
      avisoVazio: "You have not added any item with a price yet. Go back and fill it in if you like — or tap Continue again to go on anyway.",
      irPara: "Go to step"
    },
    es: {
      etapa: "Paso", de: "de", continuar: "Continuar", voltar: "Volver",
      total: "Total", totalAteAgora: "Total hasta ahora",
      nomes: ["Tus datos", "Cliente", "Ítems y valores", "Descuento y total", "Condiciones", "Vista previa y descargar"],
      descontoTitulo: "Descuento y total",
      descontoSub: "Revisa el subtotal, aplica un descuento si quieres y mira el valor final.",
      avisoVazio: "Todavía no pusiste ningún ítem con valor. Si quieres, vuelve y complétalo — o toca Continuar de nuevo para seguir igual.",
      irPara: "Ir al paso"
    },
    fr: {
      etapa: "Étape", de: "sur", continuar: "Continuer", voltar: "Retour",
      total: "Total", totalAteAgora: "Total pour l'instant",
      nomes: ["Vos coordonnées", "Client", "Articles et prix", "Remise et total", "Conditions", "Aperçu et téléchargement"],
      descontoTitulo: "Remise et total",
      descontoSub: "Vérifiez le sous-total, ajoutez une remise si vous le souhaitez et voyez le montant final.",
      avisoVazio: "Vous n'avez encore ajouté aucun article avec un prix. Revenez le remplir si vous le souhaitez — ou touchez Continuer à nouveau pour avancer quand même.",
      irPara: "Aller à l'étape"
    },
    de: {
      etapa: "Schritt", de: "von", continuar: "Weiter", voltar: "Zurück",
      total: "Gesamt", totalAteAgora: "Gesamt bisher",
      nomes: ["Ihre Daten", "Kunde", "Positionen und Preise", "Rabatt und Gesamt", "Bedingungen", "Vorschau und Download"],
      descontoTitulo: "Rabatt und Gesamt",
      descontoSub: "Prüfen Sie die Zwischensumme, geben Sie bei Bedarf einen Rabatt ein und sehen Sie den Endbetrag.",
      avisoVazio: "Sie haben noch keine Position mit Preis eingetragen. Gehen Sie zurück und füllen Sie sie aus — oder tippen Sie erneut auf Weiter, um trotzdem fortzufahren.",
      irPara: "Zu Schritt"
    },
    it: {
      etapa: "Passaggio", de: "di", continuar: "Continua", voltar: "Indietro",
      total: "Totale", totalAteAgora: "Totale finora",
      nomes: ["I tuoi dati", "Cliente", "Voci e valori", "Sconto e totale", "Condizioni", "Anteprima e download"],
      descontoTitulo: "Sconto e totale",
      descontoSub: "Controlla il subtotale, applica uno sconto se vuoi e guarda l'importo finale.",
      avisoVazio: "Non hai ancora inserito nessuna voce con un valore. Se vuoi, torna indietro e completala — oppure tocca di nuovo Continua per proseguire comunque.",
      irPara: "Vai al passaggio"
    }
  };

  function idiomaAtual() {
    var lang = null;
    try { lang = window.localStorage.getItem("prontopdf_lang"); } catch (e) {}
    if (!lang) {
      var sel = document.getElementById("lang-select");
      if (sel) lang = sel.value;
    }
    return TEXTOS[lang] ? lang : "pt";
  }
  function t() { return TEXTOS[idiomaAtual()]; }

  /* ---------- repartir o formulário existente em etapas ---------- */
  var filhos = Array.prototype.slice.call(formCol.children);
  var secoes = [];
  var atual = null;
  filhos.forEach(function (no) {
    if (no.classList && no.classList.contains("orc-h")) {
      atual = [];
      secoes.push(atual);
    }
    if (!atual) { atual = []; secoes.push(atual); }
    atual.push(no);
  });
  /* esperado: [emissor, cliente, itens+totais, condições+ações] */
  if (secoes.length < 4) return;

  function partir(secao, seletor) {
    var idx = -1;
    secao.forEach(function (no, i) {
      if (idx === -1 && no.matches && no.matches(seletor)) idx = i;
    });
    if (idx === -1) return [secao, []];
    return [secao.slice(0, idx), secao.slice(idx)];
  }
  var itensETotais = partir(secoes[2], ".orc-totais");
  var condicoesEAcoes = partir(secoes[3], ".orc-acts");
  if (!itensETotais[1].length || !condicoesEAcoes[1].length) return;

  var grupos = [
    secoes[0],
    secoes[1],
    itensETotais[0],
    itensETotais[1],
    condicoesEAcoes[0],
    [] /* prévia + ações, montado abaixo */
  ];

  /* ---------- estrutura do passo a passo ---------- */
  var cabeca = document.createElement("div");
  cabeca.className = "orc-wiz-head";
  cabeca.innerHTML =
    '<div class="orc-wiz-meta">' +
      '<span class="orc-wiz-passo" role="status" aria-live="polite"></span>' +
      '<span class="orc-wiz-total" hidden></span>' +
    "</div>" +
    '<div class="orc-wiz-bar" role="group"></div>';
  var passoEl = cabeca.querySelector(".orc-wiz-passo");
  var totalEl = cabeca.querySelector(".orc-wiz-total");
  var barraEl = cabeca.querySelector(".orc-wiz-bar");

  var paineis = grupos.map(function (grupo, i) {
    var painel = document.createElement("section");
    painel.className = "orc-step";
    painel.setAttribute("aria-label", t().nomes[i]);
    grupo.forEach(function (no) { painel.appendChild(no); });
    return painel;
  });

  /* etapa 4 ganha título e explicação próprios */
  var tituloDesconto = document.createElement("h2");
  tituloDesconto.className = "orc-h orc-wiz-titulo-desconto";
  tituloDesconto.textContent = t().descontoTitulo;
  var subDesconto = document.createElement("p");
  subDesconto.className = "orc-sub orc-wiz-sub-desconto";
  subDesconto.textContent = t().descontoSub;
  paineis[3].insertBefore(subDesconto, paineis[3].firstChild);
  paineis[3].insertBefore(tituloDesconto, paineis[3].firstChild);

  /* etapa 6: prévia primeiro, depois gerar/baixar/compartilhar */
  paineis[5].appendChild(previewCol);
  condicoesEAcoes[1].forEach(function (no) { paineis[5].appendChild(no); });

  /* aviso gentil da etapa de itens */
  var aviso = document.createElement("p");
  aviso.className = "orc-wiz-aviso";
  aviso.setAttribute("role", "alert");
  aviso.hidden = true;
  paineis[2].appendChild(aviso);

  var navegacao = document.createElement("div");
  navegacao.className = "orc-wiz-nav";
  navegacao.innerHTML =
    '<button type="button" class="btn ghost orc-wiz-voltar"></button>' +
    '<button type="button" class="btn orc-wiz-continuar"></button>';
  var btnVoltar = navegacao.querySelector(".orc-wiz-voltar");
  var btnContinuar = navegacao.querySelector(".orc-wiz-continuar");

  /* nota de rascunho restaurado fica visível logo no topo */
  var notaRascunho = document.getElementById("o-rascunho-nota");

  formCol.appendChild(cabeca);
  if (notaRascunho) formCol.appendChild(notaRascunho);
  paineis.forEach(function (painel) { formCol.appendChild(painel); });
  formCol.appendChild(navegacao);
  layout.classList.add("orc-wizard-layout");

  var segmentos = paineis.map(function (_, i) {
    var seg = document.createElement("button");
    seg.type = "button";
    seg.className = "orc-wiz-seg";
    seg.addEventListener("click", function () { irPara(i, true); });
    barraEl.appendChild(seg);
    return seg;
  });

  /* ---------- estado e navegação ---------- */
  var etapa = 0;
  var maiorVisitada = 0;
  var avisoMostrado = false;

  function itensComValor() {
    var achou = false;
    Array.prototype.forEach.call(
      document.querySelectorAll("#o-itens .orc-item"),
      function (linha) {
        var desc = linha.querySelector(".oi-in-desc");
        var unit = linha.querySelector(".oi-in-unit");
        var valor = unit ? (function (s) {
          s = ("" + s).trim().replace(/\s+/g, "");
          if (!s) return 0;
          var temVirgula = s.indexOf(",") > -1, temPonto = s.indexOf(".") > -1;
          if (temVirgula && temPonto) s = s.replace(/\./g, "").replace(",", ".");
          else if (temVirgula) s = s.replace(",", ".");
          else if (temPonto && /^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, "");
          var n = parseFloat(s);
          return isNaN(n) ? 0 : n;
        })(unit.value) : 0;
        if (desc && desc.value.trim() && valor > 0) achou = true;
      }
    );
    return achou;
  }

  function atualizarTotal() {
    var total = document.getElementById("o-total");
    var texto = total ? total.textContent.trim() : "";
    var mostrar = etapa >= 2 && texto && texto !== "R$ 0,00";
    totalEl.hidden = !mostrar;
    if (mostrar) totalEl.textContent = t().totalAteAgora + ": " + texto;
  }

  function rotular() {
    var textos = t();
    passoEl.innerHTML = "";
    var forte = document.createElement("span");
    forte.textContent = textos.etapa + " " + (etapa + 1) + " " + textos.de + " " + paineis.length;
    var nome = document.createElement("span");
    nome.className = "orc-wiz-nome";
    nome.textContent = " · " + textos.nomes[etapa];
    passoEl.appendChild(forte);
    passoEl.appendChild(nome);
    btnVoltar.textContent = "← " + textos.voltar;
    btnContinuar.textContent = textos.continuar + " →";
    tituloDesconto.textContent = textos.descontoTitulo;
    subDesconto.textContent = textos.descontoSub;
    if (!aviso.hidden) aviso.textContent = textos.avisoVazio;
    paineis.forEach(function (painel, i) {
      painel.setAttribute("aria-label", textos.nomes[i]);
    });
    segmentos.forEach(function (seg, i) {
      seg.setAttribute("aria-label",
        textos.irPara + " " + (i + 1) + ": " + textos.nomes[i]);
      if (i === etapa) seg.setAttribute("aria-current", "step");
      else seg.removeAttribute("aria-current");
    });
    atualizarTotal();
  }

  function mostrar() {
    paineis.forEach(function (painel, i) { painel.hidden = i !== etapa; });
    segmentos.forEach(function (seg, i) {
      seg.classList.toggle("atual", i === etapa);
      seg.classList.toggle("feito", i < etapa);
      seg.disabled = i > maiorVisitada;
    });
    btnVoltar.hidden = etapa === 0;
    btnContinuar.hidden = etapa === paineis.length - 1;
    rotular();
  }

  function irPara(nova, rolar) {
    etapa = Math.max(0, Math.min(paineis.length - 1, nova));
    if (etapa > maiorVisitada) maiorVisitada = etapa;
    mostrar();
    if (rolar) {
      var topo = cabeca.getBoundingClientRect().top + window.scrollY - 72;
      window.scrollTo({ top: Math.max(0, topo), behavior: "auto" });
      var titulo = paineis[etapa].querySelector("h2, h3");
      if (titulo) {
        titulo.setAttribute("tabindex", "-1");
        titulo.focus({ preventScroll: true });
      }
    }
  }

  btnContinuar.addEventListener("click", function () {
    if (etapa === 2 && !itensComValor() && !avisoMostrado) {
      avisoMostrado = true;
      aviso.textContent = t().avisoVazio;
      aviso.hidden = false;
      aviso.scrollIntoView({ block: "nearest" });
      return;
    }
    aviso.hidden = true;
    avisoMostrado = false;
    irPara(etapa + 1, true);
  });
  btnVoltar.addEventListener("click", function () {
    aviso.hidden = true;
    avisoMostrado = false;
    irPara(etapa - 1, true);
  });

  /* preencher item desfaz o aviso: da próxima vez ele avisa de novo */
  document.getElementById("o-itens").addEventListener("input", function () {
    if (itensComValor()) { aviso.hidden = true; avisoMostrado = false; }
  });

  /* Enter num campo de texto avança, como num formulário passo a passo */
  formCol.addEventListener("keydown", function (evento) {
    if (evento.key !== "Enter" || etapa === paineis.length - 1) return;
    var alvo = evento.target;
    if (!alvo || alvo.tagName !== "INPUT") return;
    var tipo = (alvo.getAttribute("type") || "text").toLowerCase();
    if (["text", "tel", "email", "number"].indexOf(tipo) === -1) return;
    evento.preventDefault();
    btnContinuar.click();
  });

  /* gerar sem item válido: volta para a etapa de itens antes do
     aviso do motor, para o foco cair num campo visível */
  document.addEventListener("click", function (evento) {
    if (evento.target && evento.target.id === "btn-process" && !itensComValor()) {
      irPara(2, true);
    }
  }, true);

  /* total do cabeçalho acompanha o cálculo do motor */
  var totalMotor = document.getElementById("o-total");
  if (totalMotor && window.MutationObserver) {
    new MutationObserver(atualizarTotal).observe(totalMotor, {
      childList: true, characterData: true, subtree: true
    });
  }
  formCol.addEventListener("input", function () { setTimeout(atualizarTotal, 0); });

  var seletor = document.getElementById("lang-select");
  if (seletor) {
    seletor.addEventListener("change", function () { setTimeout(rotular, 0); });
  }

  mostrar();
})();
