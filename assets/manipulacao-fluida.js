/* ============================================================
   Pronto PDF — manipulação fluida de arquivos/páginas (etapa 2)
   Camada compartilhada, carregada por último nas ferramentas
   com grade ordenável. Mesmo pacote da etapa 1 (Juntar PDF),
   adaptado a cada grade:

   - arrastar suave com Pointer Events: o cartão acompanha o
     ponteiro (fantasma), os demais abrem espaço em tempo real
     (FLIP), com rolagem automática proporcional nas bordas;
   - seleção múltipla de manipulação (Ctrl/Cmd+clique, Shift
     intervalo, toque longo ou botão "Selecionar vários"),
     arrastando o grupo inteiro na ordem interna;
   - número de posição clicável: mover direto para a posição
     digitada, com validação 1..total;
   - ordenar (arquivos: nome/data/tamanho nos dois sentidos;
     páginas: ordem original/inversa), preservando seleção,
     marcações da ferramenta e rotação;
   - área de trabalho maior (ver manipulacao-fluida.css).

   Em grades onde o toque marca páginas (Excluir, Extrair,
   Girar selecionadas, Remover em branco), o toque simples
   continua marcando/desmarcando como sempre: a seleção de
   manipulação é outra coisa (anel verde + selo, só com
   Ctrl/Shift/toque longo/modo "Selecionar vários") e nunca
   apaga nem altera a marcação da ferramenta.
   A ordem visual da grade é exatamente a ordem do resultado.
   ============================================================ */
(function () {
  "use strict";
  if (window.__ppFluid) return;
  window.__ppFluid = true;

  var page = (location.pathname.split("/").pop() || "").toLowerCase();

  function $(s, r) { return (r || document).querySelector(s); }
  function toast(msg, err) { if (typeof window.toast === "function") window.toast(msg, err); }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function fmtSize(b) {
    if (typeof window.fmtSize === "function") return window.fmtSize(b);
    if (b < 1024) return b + " B";
    if (b < 1048576) return (b / 1024).toFixed(1).replace(".", ",") + " KB";
    return (b / 1048576).toFixed(2).replace(".", ",") + " MB";
  }
  function reducedMotion() {
    try { return window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { return false; }
  }
  function hideResult() {
    var r = document.getElementById("result");
    if (r) r.classList.remove("show");
  }

  var INFO_PAGES = "Arraste os cartões para mudar a ordem — perto da borda, a página rola sozinha. <strong>Ctrl+clique</strong> ou <strong>toque longo</strong> seleciona vários só para mover juntos (anel verde); clique no <strong>número</strong> do cartão para mover direto para uma posição.";
  var INFO_MARK = "Toque numa página para marcar/desmarcar como sempre. Para mudar a ordem, arraste os cartões — perto da borda, a página rola sozinha. <strong>Ctrl+clique</strong> ou <strong>toque longo</strong> seleciona vários só para mover juntos (anel verde), sem alterar as marcações; clique no <strong>número</strong> do cartão para mover direto para uma posição.";
  var INFO_FILES = "Arraste os cartões para definir a ordem — perto da borda, a página rola sozinha. <strong>Ctrl+clique</strong> ou <strong>toque longo</strong> seleciona vários para arrastar juntos; clique no <strong>número</strong> do cartão para mover direto para uma posição. A ordem da grade é a ordem do resultado.";

  /* Configuração por ferramenta. kind: pages|files.
     adapter: pageOrder (array global da ferramenta), fluidOrder
     (ordem mantida aqui em window.__ppFluidOrder), monolithFiles
     (state.files + renderFiles), fileList (array global + grade
     de cartões criada aqui sobre #file-info). */
  var CONFIGS = {
    "reordenar-paginas-pdf.html": { kind: "pages", adapter: "pageOrder", plain: "select",
      info: INFO_PAGES + " A ordem da grade é a ordem do PDF gerado." },
    "extrair-paginas-pdf.html": { kind: "pages", adapter: "pageOrder", plain: "mark",
      info: INFO_MARK + " O PDF extraído sai na ordem da grade." },
    "girar-paginas-selecionadas.html": { kind: "pages", adapter: "pageOrder", plain: "mark",
      info: INFO_MARK + " O PDF gerado sai na ordem da grade, com as páginas marcadas giradas." },
    "excluir-paginas.html": { kind: "pages", adapter: "fluidOrder", plain: "mark", monolith: true,
      info: INFO_MARK + " As páginas mantidas saem na ordem da grade." },
    "dividir-pdf.html": { kind: "pages", adapter: "fluidOrder", plain: "select", monolith: true,
      info: INFO_PAGES + " No modo intervalo, início e fim são posições nesta grade; no modo uma página por PDF, os arquivos do ZIP seguem a ordem da grade." },
    "remover-paginas-em-branco.html": { kind: "pages", adapter: "fluidOrder", plain: "mark", blank: true,
      info: INFO_MARK + " O PDF limpo sai na ordem da grade, sem as páginas marcadas REMOVER." },
    "imagem-para-pdf.html": { kind: "files", adapter: "monolithFiles", plain: "select", monolith: true,
      info: INFO_FILES },
    "colagem-de-fotos.html": { kind: "files", adapter: "fileList", plain: "select", array: "imgs", min: 2, imgItems: true },
    "juntar-imagens-lado-a-lado.html": { kind: "files", adapter: "fileList", plain: "select", array: "imgs", min: 2, imgItems: true },
    "criar-video-com-fotos.html": { kind: "files", adapter: "fileList", plain: "select", array: "photoFiles", min: 2 },
    "juntar-audios-online.html": { kind: "files", adapter: "fileList", plain: "select", array: "audioFiles", min: 2, audio: true },
    "converter-imagem.html": { kind: "files", adapter: "fileList", plain: "select", array: "imgFiles", min: 1 },
    "png-para-jpg.html": { kind: "files", adapter: "fileList", plain: "select", array: "imgFiles", min: 1 },
    "webp-para-png.html": { kind: "files", adapter: "fileList", plain: "select", array: "imgFiles", min: 1 }
  };
  var cfg = CONFIGS[page];
  if (!cfg) return;
  document.body.classList.add("pp-fluid");
  if (cfg.monolith) document.body.classList.add("pp-fluid-monolith");

  /* ---------- estado da seleção de manipulação ---------- */
  var selSet = (typeof Set !== "undefined") ? new Set() : null;
  var selArr = [];
  function selHas(it) { return selSet ? selSet.has(it) : selArr.indexOf(it) !== -1; }
  function selAdd(it) { if (selSet) selSet.add(it); else if (selArr.indexOf(it) === -1) selArr.push(it); }
  function selDel(it) {
    if (selSet) selSet.delete(it);
    else { var i = selArr.indexOf(it); if (i !== -1) selArr.splice(i, 1); }
  }
  function selClear() { if (selSet) selSet.clear(); selArr = []; }
  function selSize() { return selSet ? selSet.size : selArr.length; }
  var selIdx = -1, anchorIdx = -1, selectMode = false;
  var drag = null, pending = null, suppressClickUntil = 0, sortKey = "";
  var pop = null;

  /* ---------- adaptadores ---------- */
  var grid = null;          /* elemento da grade */
  var wrapEl = null;        /* contêiner largo (pp-fluid-wrap / desk / thumbs) */
  var toolbarEl = null;
  var infoEl = null;
  var selBar = null, selToggle = null, selCount = null, selClearBtn = null, selAllBtn = null, sortBtn = null;

  function cards() {
    if (!grid) return [];
    var sel = cfg.adapter === "monolithFiles" ? ".mcard"
      : cfg.adapter === "fileList" ? ".pp-fcard" : ".thumb";
    return Array.prototype.slice.call(grid.querySelectorAll(sel)).filter(function (c) {
      return !c.classList.contains("pp-ghost");
    });
  }
  function itemOfCard(card) {
    if (cfg.kind === "pages") {
      var p = card.dataset ? card.dataset.page : undefined;
      if (p === undefined || p === "") {
        var pg = card.querySelector(".pg, .n");
        var m = pg && pg.textContent.match(/(\d+)/);
        if (m) p = String(parseInt(m[1], 10) - 1);
      }
      return (p === undefined || p === "") ? null : parseInt(p, 10);
    }
    if (card._ppItem) return card._ppItem;
    if (cfg.adapter === "monolithFiles" && window.state) {
      var ix = parseInt(card.getAttribute("data-idx"), 10);
      return isNaN(ix) ? null : (window.state.files[ix] || null);
    }
    return null;
  }
  function items() {
    if (cfg.adapter === "pageOrder") return (window.pageOrder || []).slice();
    if (cfg.adapter === "fluidOrder") return (window.__ppFluidOrder || []).slice();
    if (cfg.adapter === "monolithFiles") return (window.state && window.state.files || []).slice();
    return (window[cfg.array] || []).filter(Boolean);
  }
  function expectedCount() {
    if (cfg.adapter === "pageOrder") return (window.pageOrder || []).length;
    if (cfg.adapter === "monolithFiles") return (window.state && window.state.files || []).length;
    if (cfg.adapter === "fluidOrder") {
      if (cfg.blank) return window.pdfJsDoc ? window.pdfJsDoc.numPages : cards().length;
      return window.thumbTotalPages || cards().length;
    }
    return items().length;
  }
  function ready() {
    var n = cards().length;
    return n > 1 && n >= expectedCount();
  }
  function labelOf(it) {
    if (cfg.kind === "pages") return "Página " + (it + 1);
    var f = fileOf(it);
    return f && f.name ? f.name : "arquivo";
  }
  function fileOf(it) {
    if (!it) return null;
    if (it._file) return it._file;
    return it.name !== undefined ? it : null;
  }
  function selInOrder() {
    return items().filter(function (it) { return selHas(it); });
  }

  /* sincroniza a ordem mantida aqui com a grade (nova carga etc.) */
  function syncFluidOrder() {
    if (cfg.adapter !== "fluidOrder") return;
    var dom = cards().map(itemOfCard).filter(function (x) { return x !== null; });
    var cur = window.__ppFluidOrder || [];
    var sameSet = dom.length === cur.length && dom.every(function (x) { return cur.indexOf(x) !== -1; });
    if (!sameSet) window.__ppFluidOrder = dom;
  }

  function commit(newItems, changed) {
    if (cfg.adapter === "pageOrder") {
      var po = window.pageOrder;
      po.splice.apply(po, [0, po.length].concat(newItems));
      domReorder(newItems);
    } else if (cfg.adapter === "fluidOrder") {
      window.__ppFluidOrder = newItems.slice();
      domReorder(newItems);
    } else if (cfg.adapter === "monolithFiles") {
      var files = window.state.files;
      files.splice.apply(files, [0, files.length].concat(newItems));
      if (typeof window.renderFiles === "function") window.renderFiles();
      if (typeof window.resetResult === "function") window.resetResult();
    } else {
      var arr = window[cfg.array];
      arr.splice.apply(arr, [0, arr.length].concat(newItems));
      renderFileCards();
      syncProcessBtn();
    }
    if (changed) {
      hideResult();
      if (cfg.blank && typeof window.__ppBlankSync === "function") window.__ppBlankSync();
    }
    decorateAll();
    updateUI();
  }
  function domReorder(newItems) {
    var byItem = {};
    cards().forEach(function (c) { byItem[itemOfCard(c)] = c; });
    newItems.forEach(function (it) {
      var c = byItem[it];
      if (c) grid.appendChild(c);
    });
  }
  function moveGroupTo(group, pos1) {
    var rest = items().filter(function (it) { return group.indexOf(it) === -1; });
    var at = Math.max(0, Math.min(pos1 - 1, rest.length));
    var before = items();
    var next = rest.slice(0, at).concat(group).concat(rest.slice(at));
    var changed = before.some(function (it, i) { return next[i] !== it; });
    selIdx = next.indexOf(group[0]);
    anchorIdx = selIdx;
    commit(next, changed);
    return at + 1;
  }

  /* ---------- decoração dos cartões ---------- */
  function decorate(card, idx, total) {
    var it = itemOfCard(card);
    if (it === null || it === undefined) return;
    card._ppItem = it;
    card.setAttribute("draggable", "false");
    if (!card.querySelector(".pp-check")) {
      var chk = document.createElement("span");
      chk.className = "pp-check";
      chk.setAttribute("aria-hidden", "true");
      chk.textContent = "✓";
      card.appendChild(chk);
    }
    var row = card.querySelector(".mv, .mc-arrows");
    if (cfg.adapter === "monolithFiles") {
      if (row && !row.querySelector(".pp-pos")) {
        var pos0 = document.createElement("button");
        pos0.type = "button"; pos0.className = "pp-pos";
        var dn = row.querySelector(".mc-dn");
        if (dn) row.insertBefore(pos0, dn); else row.appendChild(pos0);
      }
    } else if (!row || !row.querySelector(".pp-pos")) {
      if (row && row.parentNode) row.parentNode.removeChild(row);
      row = document.createElement("span");
      row.className = "mv";
      row.innerHTML =
        '<button type="button" class="pp-arrow pp-up" title="Mover para trás">←</button>' +
        '<button type="button" class="pp-pos" title="Mover para a posição…"></button>' +
        '<button type="button" class="pp-arrow pp-dn" title="Mover para frente">→</button>';
      card.appendChild(row);
      row.querySelector(".pp-up").addEventListener("click", function (ev) {
        ev.stopPropagation(); stepMove(it, -1);
      });
      row.querySelector(".pp-dn").addEventListener("click", function (ev) {
        ev.stopPropagation(); stepMove(it, 1);
      });
    }
    var pos = card.querySelector(".pp-pos");
    if (pos && !pos._ppBound) {
      pos._ppBound = true;
      pos.addEventListener("click", function (ev) {
        ev.stopPropagation();
        if (!ready()) { toast("Aguarde as miniaturas carregarem.", true); return; }
        openMoveTo(it, items().indexOf(it), ev.currentTarget);
      });
    }
    if (card.tagName !== "BUTTON" && !card.hasAttribute("tabindex")) {
      card.setAttribute("tabindex", "0");
    }
    updateCard(card, idx, total);
  }
  function updateCard(card, idx, total) {
    var it = itemOfCard(card);
    var pos = card.querySelector(".pp-pos");
    if (pos) {
      pos.textContent = String(idx + 1);
      var grupo = selHas(it) && selSize() > 1;
      pos.title = grupo ? ("Mover os " + selSize() + " selecionados para uma posição…") : "Mover para a posição…";
      pos.setAttribute("aria-label",
        (grupo ? ("Mover os " + selSize() + " itens selecionados") : ("Mover " + labelOf(it))) +
        " para outra posição. Posição atual: " + (idx + 1) + " de " + total);
    }
    var up = card.querySelector(".pp-up"), dn = card.querySelector(".pp-dn");
    if (up) up.setAttribute("aria-label", "Mover " + labelOf(it) + " para trás");
    if (dn) dn.setAttribute("aria-label", "Mover " + labelOf(it) + " para frente");
    card.classList.toggle("pp-multi-sel", selHas(it));
    if (cfg.kind === "pages") {
      var marked = card.classList.contains("removed") || card.classList.contains("sel");
      if (cfg.plain === "mark") card.setAttribute("aria-pressed", marked ? "true" : "false");
      card.setAttribute("aria-label",
        labelOf(it) + ", posição " + (idx + 1) + " de " + total +
        (cfg.plain === "mark" ? (marked ? ", marcada" : ", não marcada") : "") +
        ". Arraste para reordenar.");
    }
  }
  var lastOrderSig = null;
  function decorateAll() {
    if (!grid) return;
    syncFluidOrder();
    var sig = items().map(function (it) {
      var f = fileOf(it);
      return cfg.kind === "pages" ? it : (f ? f.name + "|" + f.size : "?");
    }).join(",");
    if (lastOrderSig !== null && sig !== lastOrderSig && !drag) hideResult();
    lastOrderSig = sig;
    var cs = cards();
    cs.forEach(function (c, i) { decorate(c, i, cs.length); });
    /* seleção só de itens que ainda existem */
    var its = items();
    (selSet ? Array.from(selSet) : selArr.slice()).forEach(function (it) {
      if (its.indexOf(it) === -1) selDel(it);
    });
  }
  function stepMove(it, dir) {
    if (!ready()) { toast("Aguarde as miniaturas carregarem.", true); return; }
    var its = items();
    var ix = its.indexOf(it);
    var np = ix + dir;
    if (ix < 0 || np < 0 || np >= its.length) return;
    var tmp = its[ix]; its[ix] = its[np]; its[np] = tmp;
    selIdx = np; anchorIdx = np;
    commit(its, true);
  }

  /* ---------- barra de seleção / informação ---------- */
  function buildSelBar(host) {
    selBar = document.createElement("span");
    selBar.className = "pp-selbar";
    selCount = document.createElement("span");
    selCount.className = "pp-sel-count";
    selCount.setAttribute("aria-live", "polite");
    selAllBtn = document.createElement("button");
    selAllBtn.type = "button"; selAllBtn.textContent = "Todos"; selAllBtn.style.display = "none";
    selAllBtn.addEventListener("click", function () {
      items().forEach(function (it) { selAdd(it); });
      updateUI();
    });
    selClearBtn = document.createElement("button");
    selClearBtn.type = "button"; selClearBtn.textContent = "Limpar"; selClearBtn.style.display = "none";
    selClearBtn.addEventListener("click", function () {
      selClear(); selIdx = -1; anchorIdx = -1; updateUI();
    });
    selToggle = document.createElement("button");
    selToggle.type = "button";
    selToggle.className = "pp-sel-toggle";
    selToggle.textContent = "Selecionar vários";
    selToggle.setAttribute("aria-pressed", "false");
    selToggle.addEventListener("click", function () {
      selectMode = !selectMode;
      updateUI();
      if (selectMode) toast(cfg.plain === "mark"
        ? "Toque nos cartões para selecionar vários só para mover — as marcações não mudam. Arraste um selecionado para mover o grupo."
        : "Toque nos cartões para selecionar vários. Arraste um selecionado para mover o grupo.");
    });
    sortBtn = document.createElement("button");
    sortBtn.type = "button";
    sortBtn.className = "pp-sort-btn";
    sortBtn.textContent = cfg.kind === "files" ? "A↓Z" : "Ordenar";
    sortBtn.title = cfg.kind === "files" ? "Ordenar arquivos (nome, data ou tamanho)" : "Ordenar páginas";
    sortBtn.setAttribute("aria-haspopup", "dialog");
    sortBtn.addEventListener("click", function () {
      if (!ready()) { toast("Aguarde as miniaturas carregarem.", true); return; }
      openSortMenu(sortBtn);
    });
    selBar.appendChild(selCount);
    selBar.appendChild(selAllBtn);
    selBar.appendChild(selClearBtn);
    selBar.appendChild(selToggle);
    selBar.appendChild(sortBtn);
    host.appendChild(selBar);
  }
  function updateUI() {
    var n = selSize();
    var total = items().length;
    var multi = total > 1;
    if (selCount) {
      selCount.textContent = n
        ? (cfg.kind === "pages" ? (n + " para mover") : (n + (n === 1 ? " selecionado" : " selecionados")))
        : "";
    }
    if (selClearBtn) selClearBtn.style.display = n ? "" : "none";
    if (selAllBtn) selAllBtn.style.display = (selectMode && multi && n < total) ? "" : "none";
    if (selToggle) {
      selToggle.setAttribute("aria-pressed", selectMode ? "true" : "false");
      selToggle.textContent = selectMode ? "Concluir seleção" : "Selecionar vários";
    }
    if (selBar) selBar.style.display = multi ? "flex" : "none";
    if (infoEl) infoEl.classList.toggle("show", multi);
    if (wrapEl) wrapEl.classList.toggle("pp-select-mode", selectMode);
    if (grid) grid.classList.toggle("pp-select-mode", selectMode);
    var cs = cards();
    cs.forEach(function (c, i) { updateCard(c, i, cs.length); });
  }
  function selectOnly(it, idx) { selClear(); if (it !== null && it !== undefined) selAdd(it); selIdx = idx; anchorIdx = idx; updateUI(); }
  function toggleSelect(it, idx) {
    if (selHas(it)) selDel(it); else selAdd(it);
    selIdx = idx; anchorIdx = idx; updateUI();
  }
  function rangeSelect(idx) {
    var its = items();
    var a = (anchorIdx >= 0 && anchorIdx < its.length) ? anchorIdx : idx;
    var lo = Math.min(a, idx), hi = Math.max(a, idx);
    selClear();
    for (var i = lo; i <= hi; i++) selAdd(its[i]);
    selIdx = idx; updateUI();
  }

  /* ---------- janelinhas: mover para a posição / ordenar ---------- */
  function closePop() {
    if (pop && pop.parentNode) pop.parentNode.removeChild(pop);
    pop = null;
    document.removeEventListener("pointerdown", popOutside, true);
  }
  function popOutside(e) { if (pop && !pop.contains(e.target)) closePop(); }
  function openPop(anchorEl) {
    closePop();
    pop = document.createElement("div");
    pop.className = "pp-pop";
    pop.setAttribute("role", "dialog");
    var host = wrapEl || grid.parentNode;
    host.appendChild(pop);
    var hostR = host.getBoundingClientRect();
    var aR = anchorEl.getBoundingClientRect();
    var w = Math.min(330, hostR.width - 16);
    var left = aR.left - hostR.left + aR.width / 2 - w / 2;
    left = Math.max(8, Math.min(left, hostR.width - w - 8));
    pop.style.left = left + "px";
    pop.style.top = (aR.bottom - hostR.top + 10) + "px";
    document.addEventListener("pointerdown", popOutside, true);
    return pop;
  }
  function openMoveTo(it, idx, anchorEl) {
    var total = items().length;
    var group = (selHas(it) && selSize() > 1) ? selInOrder() : [it];
    var p = openPop(anchorEl);
    var titulo = group.length > 1 ? ("Mover " + group.length + " selecionados") : "Mover para a posição";
    var ajuda = group.length > 1
      ? ("Os " + group.length + " itens selecionados vão juntos, mantendo a ordem entre eles. Digite a posição do primeiro do grupo, de 1 a " + total + ".")
      : ("Digite a nova posição de “" + labelOf(it) + "”, de 1 a " + total + ". Os demais se reorganizam sozinhos.");
    p.setAttribute("aria-label", titulo);
    p.innerHTML = "<h3>" + titulo + "</h3><p>" + esc(ajuda) + "</p>" +
      '<form class="pp-pop-row" novalidate><input type="number" inputmode="numeric" min="1" max="' + total + '" step="1" value="' + (idx + 1) + '" aria-label="Nova posição, de 1 a ' + total + '">' +
      '<button type="submit" class="pp-pop-go">Mover</button>' +
      '<button type="button" class="pp-pop-cancel">Cancelar</button></form>' +
      '<p class="pp-pop-err" role="alert"></p>';
    var input = p.querySelector("input");
    var err = p.querySelector(".pp-pop-err");
    p.querySelector(".pp-pop-cancel").addEventListener("click", function () { closePop(); anchorEl.focus(); });
    p.querySelector("form").addEventListener("submit", function (ev) {
      ev.preventDefault();
      var v = Number(input.value);
      if (!input.value.trim() || !isFinite(v) || Math.floor(v) !== v || v < 1 || v > total) {
        err.textContent = "Posição inválida: digite um número inteiro de 1 a " + total + ".";
        err.classList.add("show");
        input.setAttribute("aria-invalid", "true");
        input.focus(); input.select();
        return;
      }
      var destino = moveGroupTo(group, v);
      closePop();
      toast(group.length > 1
        ? (group.length + " itens movidos para as posições " + destino + " a " + (destino + group.length - 1) + ".")
        : ("Movido para a posição " + destino + " de " + total + "."));
      var card = cards()[destino - 1];
      if (card) card.focus({ preventScroll: true });
    });
    input.addEventListener("keydown", function (ev) {
      if (ev.key === "Escape") { ev.stopPropagation(); closePop(); anchorEl.focus(); }
    });
    setTimeout(function () { input.focus(); input.select(); }, 30);
  }
  var SORTS_FILES = [
    { key: "name-asc", label: "Nome — A a Z", toast: "Ordenado por nome, de A a Z." },
    { key: "name-desc", label: "Nome — Z a A", toast: "Ordenado por nome, de Z a A." },
    { key: "date-asc", label: "Data — mais antigos primeiro", toast: "Ordenado por data, mais antigos primeiro." },
    { key: "date-desc", label: "Data — mais recentes primeiro", toast: "Ordenado por data, mais recentes primeiro." },
    { key: "size-asc", label: "Tamanho — menor para o maior", toast: "Ordenado por tamanho, do menor para o maior." },
    { key: "size-desc", label: "Tamanho — maior para o menor", toast: "Ordenado por tamanho, do maior para o menor." }
  ];
  var SORTS_PAGES = [
    { key: "orig-asc", label: "Ordem original — primeira à última", toast: "Páginas na ordem original do documento." },
    { key: "orig-desc", label: "Ordem inversa — última à primeira", toast: "Páginas em ordem inversa à do documento." }
  ];
  function applySort(key) {
    var decorated = items().map(function (it, i) { return { it: it, i: i }; });
    function byName(a, b) {
      var fa = fileOf(a.it), fb = fileOf(b.it);
      return (fa && fa.name || "").localeCompare(fb && fb.name || "", "pt-BR");
    }
    decorated.sort(function (a, b) {
      var d = 0, fa = fileOf(a.it), fb = fileOf(b.it);
      if (key === "name-asc") d = byName(a, b);
      else if (key === "name-desc") d = byName(b, a);
      else if (key === "date-asc") d = (((fa && fa.lastModified) || 0) - ((fb && fb.lastModified) || 0)) || byName(a, b);
      else if (key === "date-desc") d = (((fb && fb.lastModified) || 0) - ((fa && fa.lastModified) || 0)) || byName(a, b);
      else if (key === "size-asc") d = (((fa && fa.size) || 0) - ((fb && fb.size) || 0)) || byName(a, b);
      else if (key === "size-desc") d = (((fb && fb.size) || 0) - ((fa && fa.size) || 0)) || byName(a, b);
      else if (key === "orig-asc") d = a.it - b.it;
      else if (key === "orig-desc") d = b.it - a.it;
      return d || (a.i - b.i);
    });
    var next = decorated.map(function (x) { return x.it; });
    var before = items();
    var changed = before.some(function (it, i) { return next[i] !== it; });
    sortKey = key;
    var sel = selInOrder();
    selIdx = sel.length ? next.indexOf(sel[0]) : -1;
    anchorIdx = selIdx;
    commit(next, changed);
    var opt = (cfg.kind === "files" ? SORTS_FILES : SORTS_PAGES).filter(function (o) { return o.key === key; })[0];
    if (opt) toast(opt.toast);
  }
  function openSortMenu(anchorEl) {
    var p = openPop(anchorEl);
    p.setAttribute("aria-label", cfg.kind === "files" ? "Ordenar arquivos" : "Ordenar páginas");
    var opts = cfg.kind === "files" ? SORTS_FILES : SORTS_PAGES;
    var html = "<h3>" + (cfg.kind === "files" ? "Ordenar arquivos" : "Ordenar páginas") + '</h3><div class="pp-sort-menu">';
    opts.forEach(function (o) {
      html += '<button type="button" data-sort="' + o.key + '"><span class="pp-sort-check" aria-hidden="true">' +
        (sortKey === o.key ? "✓" : "") + "</span>" + o.label + "</button>";
    });
    p.innerHTML = html + "</div>";
    p.querySelectorAll("[data-sort]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var k = btn.getAttribute("data-sort");
        closePop(); applySort(k); anchorEl.focus({ preventScroll: true });
      });
    });
    p.addEventListener("keydown", function (ev) {
      if (ev.key === "Escape") { ev.stopPropagation(); closePop(); anchorEl.focus(); }
    });
    var first = p.querySelector("[data-sort]");
    if (first) setTimeout(function () { first.focus({ preventScroll: true }); }, 30);
  }

  /* ---------- arrastar com Pointer Events (suave, com FLIP) ---------- */
  function remainingCards() {
    var out = [];
    cards().forEach(function (card) {
      var it = itemOfCard(card);
      if (it !== null && it !== undefined && drag.group.indexOf(it) === -1) out.push({ card: card, item: it });
    });
    return out;
  }
  function insertIndexAt(x, y, remaining) {
    if (!remaining.length) return 0;
    var rows = [];
    remaining.forEach(function (item, i) {
      var r = item.card.getBoundingClientRect();
      var row = rows[rows.length - 1];
      if (!row || Math.abs(r.top - row.top) > 4) { row = { top: r.top, bottom: r.bottom, items: [] }; rows.push(row); }
      row.bottom = Math.max(row.bottom, r.bottom);
      row.items.push({ i: i, r: r });
    });
    if (y < rows[0].top - 8) return 0;
    var chosen = rows[rows.length - 1];
    for (var k = 0; k < rows.length; k++) {
      var next = rows[k + 1];
      var limite = next ? (rows[k].bottom + next.top) / 2 : Infinity;
      if (y <= limite) { chosen = rows[k]; break; }
    }
    for (var j = 0; j < chosen.items.length; j++) {
      var it = chosen.items[j];
      if (x < it.r.left + it.r.width / 2) return it.i;
    }
    return chosen.items[chosen.items.length - 1].i + 1;
  }
  function flipMove(mutator) {
    var remaining = remainingCards();
    var before = remaining.map(function (item) { return item.card.getBoundingClientRect(); });
    mutator(remaining);
    if (reducedMotion()) return;
    remaining.forEach(function (item, i) {
      var after = item.card.getBoundingClientRect();
      var dx = before[i].left - after.left, dy = before[i].top - after.top;
      if (!dx && !dy) return;
      item.card.style.transition = "none";
      item.card.style.transform = "translate(" + dx + "px," + dy + "px)";
      void item.card.offsetWidth;
      item.card.style.transition = "transform .18s ease";
      item.card.style.transform = "";
      setTimeout(function () { item.card.style.transition = ""; }, 200);
    });
  }
  function placePlaceholders(insertIdx) {
    flipMove(function (remaining) {
      var ref = insertIdx < remaining.length ? remaining[insertIdx].card : null;
      drag.placeholders.forEach(function (ph) { grid.insertBefore(ph, ref); });
    });
    drag.insertIdx = insertIdx;
  }
  function dragUpdate(x, y) {
    if (!drag) return;
    drag.lastX = x; drag.lastY = y;
    drag.ghost.style.transform = "translate(" + (x - drag.offX) + "px," + (y - drag.offY) + "px) rotate(2deg) scale(1.02)";
    /* ponteiro sobre o espaço aberto: mantém a posição (coluna única
       no celular não pode "voltar" ao passar pelo placeholder) */
    var sobrePh = drag.placeholders.some(function (ph) {
      var r = ph.getBoundingClientRect();
      return x >= r.left - 6 && x <= r.right + 6 && y >= r.top - 6 && y <= r.bottom + 6;
    });
    if (sobrePh) return;
    var idx = insertIndexAt(x, y, remainingCards());
    if (idx !== drag.insertIdx) placePlaceholders(idx);
  }
  function autoScrollLoop() {
    if (!drag) return;
    var header = document.querySelector("header.site");
    var topEdge = (header ? header.getBoundingClientRect().height : 0) + 92;
    var bottomEdge = window.innerHeight - 96;
    var dy = 0;
    if (drag.lastY < topEdge) dy = -Math.ceil(28 * Math.min(1, (topEdge - drag.lastY) / 92));
    else if (drag.lastY > bottomEdge) dy = Math.ceil(28 * Math.min(1, (drag.lastY - bottomEdge) / 96));
    if (dy) {
      var antes = window.scrollY;
      window.scrollBy(0, dy);
      if (window.scrollY !== antes) dragUpdate(drag.lastX, drag.lastY);
    }
    drag.raf = requestAnimationFrame(autoScrollLoop);
  }
  function startDrag(pend, e) {
    var it = pend.item;
    var group = (selHas(it) && selSize() > 1) ? selInOrder() : [it];
    if (group.length === 1 && !selHas(it)) selectOnly(it, pend.idx);
    var leadCard = pend.card;
    var leadRect = leadCard.getBoundingClientRect();
    var byItem = {};
    cards().forEach(function (c) { byItem[itemOfCard(c)] = c; });
    var groupCards = group.map(function (g) { return byItem[g]; }).filter(Boolean);
    var heights = groupCards.map(function (c) { return c.getBoundingClientRect().height; });
    drag = {
      group: group, placeholders: [], ghost: null, insertIdx: -1,
      offX: e.clientX - leadRect.left, offY: e.clientY - leadRect.top,
      lastX: e.clientX, lastY: e.clientY, raf: 0, pointerId: pend.pointerId,
      groupCards: groupCards
    };
    /* coluna única (celular): o bloco de espaços do grupo soma a
       altura de um cartão só, senão o alvo fica fora da tela */
    var lefts = {};
    cards().forEach(function (c) { lefts[Math.round(c.getBoundingClientRect().left)] = 1; });
    var colunaUnica = Object.keys(lefts).length <= 1 && group.length > 1;
    group.forEach(function (g, i) {
      var ph = document.createElement("div");
      ph.className = "mc-ph";
      ph.setAttribute("aria-hidden", "true");
      ph.style.height = (colunaUnica ? heights[0] / group.length : heights[i]) + "px";
      drag.placeholders.push(ph);
    });
    var its = items();
    var restBeforeLead = its.slice(0, its.indexOf(group[0])).filter(function (x) {
      return group.indexOf(x) === -1;
    }).length;
    flipMove(function (remaining) {
      var ref = restBeforeLead < remaining.length ? remaining[restBeforeLead].card : null;
      drag.placeholders.forEach(function (ph) { grid.insertBefore(ph, ref); });
      groupCards.forEach(function (c) { c.style.display = "none"; });
    });
    drag.insertIdx = restBeforeLead;
    var ghost = leadCard.cloneNode(true);
    ghost.classList.add("pp-ghost");
    ghost.classList.remove("pp-multi-sel");
    ghost.style.display = "";
    ghost.style.width = leadRect.width + "px";
    ghost.removeAttribute("tabindex");
    ghost.removeAttribute("id");
    if (group.length > 1) {
      var badge = document.createElement("span");
      badge.className = "pp-ghost-count";
      badge.textContent = group.length + (cfg.kind === "pages" ? " páginas" : " arquivos");
      ghost.appendChild(badge);
    }
    document.body.appendChild(ghost);
    drag.ghost = ghost;
    document.documentElement.classList.add("pp-dragging");
    document.body.classList.add("pp-dragging");
    closePop();
    dragUpdate(e.clientX, e.clientY);
    drag.raf = requestAnimationFrame(autoScrollLoop);
  }
  function finishDrag(cancelled) {
    if (!drag) return;
    var d = drag;
    drag = null;
    cancelAnimationFrame(d.raf);
    document.documentElement.classList.remove("pp-dragging");
    document.body.classList.remove("pp-dragging");
    suppressClickUntil = Date.now() + 400;
    var ghostRect = d.ghost ? d.ghost.getBoundingClientRect() : null;
    if (d.ghost && d.ghost.parentNode) d.ghost.parentNode.removeChild(d.ghost);
    d.placeholders.forEach(function (ph) { if (ph.parentNode) ph.parentNode.removeChild(ph); });
    d.groupCards.forEach(function (c) { c.style.display = ""; });
    if (!cancelled) {
      var rest = items().filter(function (it) { return d.group.indexOf(it) === -1; });
      var at = Math.max(0, Math.min(d.insertIdx, rest.length));
      var before = items();
      var next = rest.slice(0, at).concat(d.group).concat(rest.slice(at));
      var changed = before.some(function (it, i) { return next[i] !== it; });
      selIdx = next.indexOf(d.group[0]);
      anchorIdx = selIdx;
      commit(next, changed);
      if (ghostRect && !reducedMotion()) {
        var card = cards()[selIdx];
        if (card) {
          var r = card.getBoundingClientRect();
          var dx = ghostRect.left - r.left, dy = ghostRect.top - r.top;
          if (dx || dy) {
            card.style.transition = "none";
            card.style.transform = "translate(" + dx + "px," + dy + "px)";
            card.style.zIndex = "5";
            void card.offsetWidth;
            card.style.transition = "transform .2s ease";
            card.style.transform = "";
            setTimeout(function () { card.style.transition = ""; card.style.zIndex = ""; }, 220);
          }
        }
      }
    } else {
      decorateAll();
      updateUI();
    }
  }
  function cancelPending() {
    if (pending && pending.longTimer) clearTimeout(pending.longTimer);
    pending = null;
  }

  /* ---------- grade de arquivos criada aqui (fileList) ---------- */
  function syncProcessBtn() {
    var btn = document.getElementById("btn-process");
    if (btn) btn.disabled = items().length < (cfg.min || 1);
  }
  function renderFileCards() {
    var its = items();
    grid.innerHTML = "";
    its.forEach(function (it) {
      var f = fileOf(it);
      var card = document.createElement("div");
      card.className = "pp-fcard";
      card._ppItem = it;
      card.setAttribute("tabindex", "0");
      card.setAttribute("role", "button");
      card.setAttribute("aria-label", (f ? f.name : "arquivo") + ". Clique para selecionar; arraste para reordenar.");
      var ext = f && f.name ? (f.name.split(".").pop() || "").toUpperCase().slice(0, 4) : "";
      var thumb;
      if (cfg.audio) {
        thumb = '<span class="pp-fthumb"><span class="pp-fic">♪ ' + esc(ext || "ÁUDIO") + "</span></span>";
      } else if (it && it.src) {
        thumb = '<span class="pp-fthumb"><img alt="" draggable="false" src="' + esc(it.src) + '"></span>';
      } else if (f) {
        thumb = '<span class="pp-fthumb"><img alt="" draggable="false" data-pp-url="1"></span>';
      } else {
        thumb = '<span class="pp-fthumb"><span class="pp-fic">' + esc(ext) + "</span></span>";
      }
      card.innerHTML = thumb +
        '<span class="pp-fname" title="' + esc(f ? f.name : "") + '">' + esc(f ? f.name : "") + "</span>" +
        '<span class="pp-fmeta">' + (f ? fmtSize(f.size) : "") + "</span>" +
        '<button type="button" class="pp-remove" title="Remover arquivo" aria-label="Remover ' + esc(f ? f.name : "arquivo") + '">' +
        '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M5 5l14 14M19 5L5 19"/></svg></button>';
      var img = card.querySelector("img[data-pp-url]");
      if (img && f) {
        try { img.src = URL.createObjectURL(f); } catch (e) {}
      }
      card.querySelector(".pp-remove").addEventListener("click", function (ev) {
        ev.stopPropagation();
        var arr = window[cfg.array];
        var ix = arr.indexOf(it);
        if (ix !== -1) arr.splice(ix, 1);
        selDel(it);
        renderFileCards();
        syncProcessBtn();
        hideResult();
        decorateAll();
        updateUI();
      });
      grid.appendChild(card);
    });
    decorateAll();
    updateUI();
  }

  /* ---------- montagem por tipo de ferramenta ---------- */
  function makeInfo() {
    infoEl = document.createElement("div");
    infoEl.className = "pp-fluid-info";
    infoEl.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7.5h.01"/></svg><span>' + (cfg.info || INFO_FILES) + "</span>";
    return infoEl;
  }
  function setupPageOrder() {
    grid = document.getElementById("thumbs");
    toolbarEl = document.getElementById("pp-size-toolbar");
    if (!grid || !toolbarEl) return false;
    grid.classList.add("pp-fluid-grid");
    wrapEl = document.createElement("div");
    wrapEl.className = "pp-fluid-wrap";
    wrapEl.style.position = "relative";
    toolbarEl.parentNode.insertBefore(wrapEl, toolbarEl);
    wrapEl.appendChild(makeInfo());
    wrapEl.appendChild(toolbarEl);
    wrapEl.appendChild(grid);
    buildSelBar(toolbarEl);
    return true;
  }
  function setupFluidOrder() {
    if (cfg.blank) {
      grid = document.getElementById("blank-thumbs");
      if (!grid) return false;
      grid.classList.add("pp-fluid-grid");
      wrapEl = document.createElement("div");
      wrapEl.className = "pp-fluid-wrap";
      wrapEl.style.position = "relative";
      grid.parentNode.insertBefore(wrapEl, grid);
      wrapEl.appendChild(makeInfo());
      toolbarEl = document.createElement("div");
      toolbarEl.className = "thumbs-toolbar";
      toolbarEl.innerHTML = '<div class="thumbs-size" role="group" aria-label="Tamanho das páginas"><span>Tamanho da visão:</span>' +
        '<button type="button" data-pp-size="large" aria-pressed="true">Grande</button>' +
        '<button type="button" data-pp-size="medium" aria-pressed="false">Médio</button>' +
        '<button type="button" data-pp-size="small" aria-pressed="false">Pequeno</button></div>';
      toolbarEl.querySelectorAll("[data-pp-size]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          toolbarEl.querySelectorAll("[data-pp-size]").forEach(function (x) {
            x.setAttribute("aria-pressed", x === btn ? "true" : "false");
          });
          var size = btn.getAttribute("data-pp-size");
          /* sincroniza com o seletor que já existe (cartão do arquivo) */
          var other = document.querySelector('#pp-size-toolbar [data-thumb-size="' + size + '"]');
          if (other) other.click();
          grid.classList.toggle("sz-medium", size === "medium");
          grid.classList.toggle("sz-small", size === "small");
        });
      });
      wrapEl.appendChild(toolbarEl);
      wrapEl.appendChild(grid);
      buildSelBar(toolbarEl);
      return true;
    }
    grid = document.getElementById("thumb-grid");
    var thumbs = document.getElementById("thumbs");
    toolbarEl = thumbs ? thumbs.querySelector(".thumbs-toolbar") : null;
    if (!grid || !thumbs || !toolbarEl) return false;
    grid.classList.add("pp-fluid-grid");
    wrapEl = thumbs;
    thumbs.style.position = "relative";
    thumbs.insertBefore(makeInfo(), toolbarEl);
    buildSelBar(toolbarEl);
    return true;
  }
  function setupMonolithFiles() {
    grid = document.getElementById("filelist");
    if (!grid) return false;
    wrapEl = document.getElementById("mc-desk-wrap") || grid.parentNode;
    wrapEl.style.position = "relative";
    infoEl = document.getElementById("mc-info");
    if (infoEl) {
      var span = infoEl.querySelector("span");
      if (span) span.innerHTML = INFO_FILES;
    }
    /* o A↓Z que já existe passa a abrir o menu de ordenação */
    var existingSort = document.getElementById("mc-sort");
    if (existingSort) {
      existingSort.title = "Ordenar arquivos (nome, data ou tamanho)";
      existingSort.setAttribute("aria-label", "Ordenar arquivos por nome, data ou tamanho");
      existingSort.setAttribute("aria-haspopup", "dialog");
      /* captura no ancestral: roda antes do clique original do botão */
      wrapEl.addEventListener("click", function (ev) {
        if (!ev.target.closest || !ev.target.closest("#mc-sort")) return;
        ev.stopPropagation();
        ev.preventDefault();
        if (!ready()) { toast("Aguarde as miniaturas carregarem.", true); return; }
        openSortMenu(existingSort);
      }, true);
    }
    /* barra de seleção dentro da barra "Tamanho da visão" (viaja com ela) */
    var tries = 0;
    (function attachSelBar() {
      toolbarEl = document.getElementById("pp-file-toolbar") ||
        document.querySelector("#thumbs .thumbs-toolbar");
      if (toolbarEl && !selBar) { buildSelBar(toolbarEl); if (sortBtn) sortBtn.style.display = "none"; updateUI(); return; }
      if (++tries < 40) setTimeout(attachSelBar, 250);
    })();
    return true;
  }
  function setupFileList() {
    grid = document.getElementById("file-info");
    if (!grid) return false;
    grid.classList.add("pp-fluid-grid", "pp-file-grid");
    wrapEl = document.createElement("div");
    wrapEl.className = "pp-fluid-wrap";
    wrapEl.style.position = "relative";
    grid.parentNode.insertBefore(wrapEl, grid);
    wrapEl.appendChild(makeInfo());
    toolbarEl = document.createElement("div");
    toolbarEl.className = "thumbs-toolbar";
    toolbarEl.style.display = "none";
    toolbarEl.innerHTML = '<div class="thumbs-size" role="group" aria-label="Tamanho dos cartões"><span>Tamanho da visão:</span>' +
      '<button type="button" data-pp-size="large" aria-pressed="true">Grande</button>' +
      '<button type="button" data-pp-size="medium" aria-pressed="false">Médio</button>' +
      '<button type="button" data-pp-size="small" aria-pressed="false">Pequeno</button></div>';
    toolbarEl.querySelectorAll("[data-pp-size]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        toolbarEl.querySelectorAll("[data-pp-size]").forEach(function (x) {
          x.setAttribute("aria-pressed", x === btn ? "true" : "false");
        });
        var size = btn.getAttribute("data-pp-size");
        grid.classList.toggle("sz-medium", size === "medium");
        grid.classList.toggle("sz-small", size === "small");
      });
    });
    wrapEl.appendChild(toolbarEl);
    wrapEl.appendChild(grid);
    buildSelBar(toolbarEl);
    /* a ferramenta escreve linhas .fi ao receber arquivos: troca pela grade */
    var rendering = false;
    function maybeRender() {
      if (rendering || drag) return;
      if (!grid.querySelector(".fi")) return;
      var its = items();
      var rows = grid.querySelectorAll(".fi").length;
      if (cfg.imgItems && its.length < rows) {
        /* imagens ainda carregando: tenta de novo já já */
        setTimeout(maybeRender, 300);
        return;
      }
      if (!its.length) return;
      rendering = true;
      renderFileCards();
      toolbarEl.style.display = its.length ? "" : "none";
      rendering = false;
    }
    new MutationObserver(maybeRender).observe(grid, { childList: true });
    return true;
  }

  var ok = false;
  if (cfg.adapter === "pageOrder") ok = setupPageOrder();
  else if (cfg.adapter === "fluidOrder") ok = setupFluidOrder();
  else if (cfg.adapter === "monolithFiles") ok = setupMonolithFiles();
  else if (cfg.adapter === "fileList") ok = setupFileList();
  if (!ok || !grid) return;

  /* decora cartões novos (renderizações da ferramenta) */
  var decorateTimer = null;
  new MutationObserver(function () {
    if (drag) return;
    if (decorateTimer) return;
    decorateTimer = setTimeout(function () {
      decorateTimer = null;
      decorateAll();
      updateUI();
      if (cfg.adapter === "fileList" && toolbarEl) {
        toolbarEl.style.display = items().length ? "" : "none";
      }
    }, 30);
  }).observe(grid, { childList: true });

  /* arquivo novo: limpa a seleção de manipulação */
  document.addEventListener("change", function (ev) {
    var t = ev.target;
    if (t && t.type === "file" && t.files && t.files.length) {
      selClear(); selIdx = -1; anchorIdx = -1; selectMode = false; sortKey = "";
      if (cfg.adapter === "fluidOrder") window.__ppFluidOrder = [];
      updateUI();
    }
  }, true);
  document.addEventListener("drop", function (ev) {
    if (ev.dataTransfer && ev.dataTransfer.files && ev.dataTransfer.files.length && !drag) {
      selClear(); selIdx = -1; anchorIdx = -1; selectMode = false; sortKey = "";
      if (cfg.adapter === "fluidOrder") window.__ppFluidOrder = [];
      updateUI();
    }
  }, true);

  /* ---------- gestos ---------- */
  grid.addEventListener("pointerdown", function (e) {
    if (drag || pending) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    var card = e.target && e.target.closest
      ? e.target.closest(cfg.adapter === "monolithFiles" ? ".mcard" : cfg.adapter === "fileList" ? ".pp-fcard" : ".thumb")
      : null;
    if (!card || !grid.contains(card)) return;
    if (e.target.closest("button, input, a, select, textarea, .zoom-btn, .pp-rot-btn")) return;
    var it = itemOfCard(card);
    if (it === null || it === undefined) return;
    var idx = items().indexOf(it);
    if (idx < 0 || items().length < 2) return;
    pending = {
      pointerId: e.pointerId, type: e.pointerType, card: card, item: it, idx: idx,
      startX: e.clientX, startY: e.clientY, longFired: false, longTimer: 0
    };
    if (e.pointerType === "touch" && !selectMode) {
      pending.longTimer = setTimeout(function () {
        if (!pending || pending.card !== card) return;
        pending.longFired = true;
        selectMode = true;
        if (!selHas(it)) selAdd(it);
        selIdx = idx; anchorIdx = idx;
        updateUI();
        suppressClickUntil = Date.now() + 600;
        try { if (navigator.vibrate) navigator.vibrate(15); } catch (err) {}
        toast(cfg.plain === "mark"
          ? "Cartão selecionado para mover. Toque em outros para juntar, ou arraste para mover o grupo — as marcações não mudam."
          : "Cartão selecionado. Toque em outros para juntar, ou arraste para mover o grupo.");
      }, 380);
    }
  });
  grid.addEventListener("contextmenu", function (e) {
    if (e.target && e.target.closest && e.target.closest(".thumb, .mcard, .pp-fcard")) e.preventDefault();
  });
  grid.addEventListener("dragstart", function (e) {
    /* arrastar interno é com Pointer Events; nunca vira arquivo novo */
    e.preventDefault();
    e.stopPropagation();
  }, true);
  window.addEventListener("pointermove", function (e) {
    if (drag) {
      if (e.pointerId !== drag.pointerId) return;
      e.preventDefault();
      dragUpdate(e.clientX, e.clientY);
      return;
    }
    if (!pending || e.pointerId !== pending.pointerId) return;
    var dx = e.clientX - pending.startX, dy = e.clientY - pending.startY;
    var dist = Math.sqrt(dx * dx + dy * dy);
    if (pending.type === "touch" && !selectMode && !pending.longFired) {
      if (dist > 12) cancelPending(); /* virou rolagem da página */
      return;
    }
    var limite = pending.type === "touch" ? 10 : 6;
    if (dist > limite) {
      if (!ready()) { cancelPending(); toast("Aguarde as miniaturas carregarem.", true); return; }
      var pend = pending;
      cancelPending();
      startDrag(pend, e);
    }
  }, { passive: false });
  function pointerEnd(e, cancelled) {
    if (drag && e.pointerId === drag.pointerId) { finishDrag(cancelled); return; }
    if (pending && e.pointerId === pending.pointerId) {
      if (pending.longFired) suppressClickUntil = Date.now() + 400;
      cancelPending();
    }
  }
  window.addEventListener("pointerup", function (e) { pointerEnd(e, false); });
  window.addEventListener("pointercancel", function (e) { pointerEnd(e, true); });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && drag) finishDrag(true);
  });

  /* clique: marcação da ferramenta intacta; Ctrl/Shift/modo
     de seleção mexem só na seleção de manipulação */
  grid.addEventListener("click", function (e) {
    var card = e.target && e.target.closest
      ? e.target.closest(cfg.adapter === "monolithFiles" ? ".mcard" : cfg.adapter === "fileList" ? ".pp-fcard" : ".thumb")
      : null;
    if (!card) return;
    if (Date.now() < suppressClickUntil && e.detail > 0) {
      e.stopPropagation();
      e.preventDefault();
      return;
    }
    if (e.target.closest("button, input, a, select, textarea, .zoom-btn, .pp-rot-btn")) return;
    var it = itemOfCard(card);
    if (it === null || it === undefined) return;
    var idx = items().indexOf(it);
    if (e.shiftKey || e.ctrlKey || e.metaKey || selectMode) {
      e.stopPropagation();
      e.preventDefault();
      if (e.shiftKey) rangeSelect(idx);
      else toggleSelect(it, idx);
      return;
    }
    if (cfg.plain === "select") selectOnly(it, idx);
    /* plain === "mark": o clique segue para a ferramenta marcar;
       só sincroniza o aria depois que ela alternar a classe */
    setTimeout(updateUI, 0);
  }, true);

  grid.addEventListener("keydown", function (e) {
    var card = e.target && e.target.closest
      ? e.target.closest(cfg.adapter === "monolithFiles" ? ".mcard" : cfg.adapter === "fileList" ? ".pp-fcard" : ".thumb")
      : null;
    if (!card || e.target !== card) return;
    var it = itemOfCard(card);
    if (it === null || it === undefined) return;
    var idx = items().indexOf(it);
    if ((e.ctrlKey || e.metaKey) && (e.key === "a" || e.key === "A")) {
      e.preventDefault();
      items().forEach(function (x) { selAdd(x); });
      updateUI();
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      if (e.shiftKey) rangeSelect(idx);
      else if (e.ctrlKey || e.metaKey || selectMode) toggleSelect(it, idx);
      else if (cfg.plain === "mark") card.click();
      else selectOnly(it, idx);
    }
  });

  decorateAll();
  updateUI();
})();
