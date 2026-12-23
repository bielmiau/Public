/* ============================================================
   Pronto PDF — girar página interativo em todas as ferramentas
   de PDF (camada compartilhada, carregada por último).

   1) Grade de páginas (reordenar, excluir, extrair, recortar…):
      cada cartão ganha um ícone de girar; cada clique gira a
      prévia na hora, 90° por clique (0° → 90° → 180° → 270° → 0°),
      e a rotação escolhida é aplicada no documento ao gerar o
      arquivo. Reparar, Escala de cinza e Redimensionar leem o
      mapa visual (window.__ppPageRotVisual) nos seus próprios
      processadores, porque reconstroem as páginas.
   2) App principal (juntar, dividir, comprimir…): o cartão de
      arquivo já tinha o ícone de girar com prévia girando; aqui
      a rotação escolhida passa a valer também no arquivo gerado
      de todas as ferramentas, girando o arquivo de entrada antes
      do processamento original (o Juntar já aplicava e fica como
      está, sem girar duas vezes).
   ============================================================ */
(function () {
  "use strict";

  var ICON_ROT = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-2.6-6.4M21 3v6h-6"/></svg>';

  /* ---------- grade de páginas ---------- */
  var visual = {};   // página (0-based) -> graus mostrados na prévia
  var pending = {};  // graus ainda não aplicados ao documento vivo
  window.__ppPageRotVisual = function () {
    var copia = {};
    for (var k in visual) copia[k] = visual[k];
    return copia;
  };

  function pageIndexOf(thumb) {
    if (thumb.dataset && thumb.dataset.page !== undefined && thumb.dataset.page !== "") {
      var n = parseInt(thumb.dataset.page, 10);
      if (!isNaN(n)) return n;
    }
    var pg = thumb.querySelector(".pg, .n");
    var m = pg && pg.textContent.match(/(\d+)/);
    if (m) return parseInt(m[1], 10) - 1;
    m = (thumb.getAttribute("aria-label") || "").match(/Página\s+(\d+)/i);
    if (m) return parseInt(m[1], 10) - 1;
    return null;
  }

  function applyVisual(thumb) {
    var pi = pageIndexOf(thumb);
    if (pi === null) return;
    var deg = visual[pi] || 0;
    var alvo = thumb.querySelector("canvas, img");
    if (alvo) {
      alvo.style.transition = "transform .35s ease";
      alvo.style.transform = deg
        ? "rotate(" + deg + "deg)" + (deg % 180 !== 0 ? " scale(.71)" : "")
        : "";
    }
    var chip = thumb.querySelector(".pp-rot-chip");
    if (chip) {
      chip.style.display = deg ? "" : "none";
      chip.textContent = "↻ " + deg + "°";
    }
    var btn = thumb.querySelector(".pp-rot-btn");
    if (btn) {
      btn.setAttribute("aria-label",
        "Girar a página " + (pi + 1) + " em 90 graus" + (deg ? " (agora em " + deg + " graus)" : ""));
      btn.classList.toggle("pp-rot-ativo", !!deg);
    }
  }

  function decorate(thumb) {
    if (thumb.querySelector(".pp-rot-btn")) { applyVisual(thumb); return; }
    var pi = pageIndexOf(thumb);
    if (pi === null) return;
    if (getComputedStyle(thumb).position === "static") thumb.style.position = "relative";
    var chip = document.createElement("span");
    chip.className = "pp-rot-chip";
    chip.style.display = "none";
    chip.setAttribute("aria-hidden", "true");
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "pp-rot-btn";
    btn.title = "Girar esta página em 90°";
    btn.innerHTML = ICON_ROT;
    btn.addEventListener("click", function (ev) {
      ev.stopPropagation();
      ev.preventDefault();
      visual[pi] = ((visual[pi] || 0) + 90) % 360;
      pending[pi] = ((pending[pi] || 0) + 90) % 360;
      applyVisual(thumb);
    });
    /* não deixar o arrastar do cartão começar pelo botão */
    btn.addEventListener("mousedown", function (ev) { ev.stopPropagation(); });
    btn.setAttribute("draggable", "false");
    thumb.appendChild(chip);
    thumb.appendChild(btn);
    applyVisual(thumb);
  }

  /* prévia em tabela (contador de páginas): girar a imagem da célula */
  function decorateCell(cell) {
    if (cell.querySelector(".pp-rot-btn")) return;
    var img = cell.querySelector("img");
    if (!img) return;
    cell.style.position = "relative";
    var deg = 0;
    var chip = document.createElement("span");
    chip.className = "pp-rot-chip";
    chip.style.display = "none";
    chip.setAttribute("aria-hidden", "true");
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "pp-rot-btn";
    btn.title = "Girar a prévia deste arquivo em 90°";
    btn.setAttribute("aria-label", "Girar a prévia deste arquivo em 90 graus");
    btn.innerHTML = ICON_ROT;
    btn.addEventListener("click", function (ev) {
      ev.stopPropagation();
      ev.preventDefault();
      deg = (deg + 90) % 360;
      img.style.transition = "transform .35s ease";
      img.style.transform = deg
        ? "rotate(" + deg + "deg)" + (deg % 180 !== 0 ? " scale(.71)" : "")
        : "";
      chip.style.display = deg ? "" : "none";
      chip.textContent = "↻ " + deg + "°";
      btn.classList.toggle("pp-rot-ativo", !!deg);
    });
    cell.appendChild(chip);
    cell.appendChild(btn);
  }

  function scanThumbs() {
    document.querySelectorAll("#thumbs .thumb, #thumb-grid .thumb").forEach(decorate);
    document.querySelectorAll("#c-out .mc-cell").forEach(decorateCell);
  }

  var scanTimer = null;
  function scanSoon() {
    if (scanTimer) return;
    scanTimer = setTimeout(function () { scanTimer = null; scanThumbs(); }, 60);
  }

  function temGrade() {
    return !!document.querySelector("#thumbs, #thumb-grid");
  }

  /* arquivo novo = rotação zerada */
  document.addEventListener("change", function (ev) {
    if (!temGrade()) return;
    var t = ev.target;
    if (t && t.type === "file" && t.files && t.files.length) {
      visual = {}; pending = {};
    }
  }, true);

  /* Ao gerar: aplica os graus pendentes no documento vivo da
     ferramenta (pdfDocLib), do qual quase todas copiam/salvam as
     páginas. Reparar, Escala de cinza e Redimensionar tratam a
     rotação nos próprios processadores (mapa visual). */
  var SEM_APLICAR_NO_CLIQUE = /(reparar-pdf|pdf-escala-de-cinza|redimensionar-paginas-pdf)\.html/;
  document.addEventListener("click", function (ev) {
    var alvo = ev.target && ev.target.closest ? ev.target.closest("#btn-process") : null;
    if (!alvo) return;
    if (SEM_APLICAR_NO_CLIQUE.test(location.pathname)) return;
    var doc = window.pdfDocLib;
    if (!doc || !window.PDFLib || typeof doc.getPage !== "function") return;
    var falhou = false;
    for (var k in pending) {
      var delta = pending[k] % 360;
      if (!delta) { delete pending[k]; continue; }
      try {
        var p = doc.getPage(parseInt(k, 10));
        var cur = 0;
        try { cur = p.getRotation().angle || 0; } catch (e) {}
        p.setRotation(window.PDFLib.degrees((cur + delta) % 360));
        delete pending[k];
      } catch (e) { falhou = true; }
    }
    if (falhou) avisarGiro(window.pdfFile || null, null);
  }, true);

  /* Girar falhou: avisar em vez de devolver o original em silêncio
     (o usuário precisa saber que a rotação escolhida não entrou). */
  function avisarGiro(file, err) {
    var agora = Date.now();
    if (window.__ppRotWarnAt && agora - window.__ppRotWarnAt < 3000) return;
    window.__ppRotWarnAt = agora;
    var nome = file && file.name ? " de \u201c" + file.name + "\u201d" : "";
    var senha = err && (err.ppTipo === "senha" || /password/i.test(err.message || ""));
    var msg = "Não foi possível girar as páginas" + nome + (senha
      ? ": o PDF está protegido por senha de abertura."
      : " agora.") + " O arquivo será gerado sem a rotação escolhida.";
    if (typeof window.toast === "function") { window.toast(msg, true); return; }
    var t = document.getElementById("toast");
    if (t) {
      t.textContent = msg;
      t.className = "toast show err";
      setTimeout(function () { t.className = "toast"; }, 4200);
    }
  }

  /* ---------- app principal: rotação do cartão vale no arquivo ---------- */
  function ehPdf(f) {
    return !!f && (f.type === "application/pdf" || /\.pdf$/i.test(f.name || ""));
  }
  function ehImagem(f) {
    return !!f && (/^image\//.test(f.type || "") || /\.(jpe?g|png|webp)$/i.test(f.name || ""));
  }

  function girarPdfArquivo(file, grausPorPagina) {
    /* grausPorPagina: número (todas as páginas) ou mapa página->graus */
    return (window.ppReadFile ? window.ppReadFile(file) : file.arrayBuffer()).then(function (buf) {
      var opcoes = { ignoreEncryption: true };
      var campoSenha = document.getElementById("unlock-pass");
      var tentativas = [];
      if (campoSenha && campoSenha.value) {
        tentativas.push(function () {
          return window.PDFLib.PDFDocument.load(buf.slice(0), { password: campoSenha.value });
        });
      }
      tentativas.push(function () {
        return window.PDFLib.PDFDocument.load(buf.slice(0), opcoes);
      });
      var cadeia = Promise.reject(new Error("inicio"));
      tentativas.forEach(function (fn) { cadeia = cadeia.catch(fn); });
      return cadeia;
    }).then(function (doc) {
      doc.getPages().forEach(function (p, i) {
        var delta = (typeof grausPorPagina === "number")
          ? grausPorPagina
          : (typeof grausPorPagina === "function" ? grausPorPagina(i) : (grausPorPagina[i] || 0));
        delta = ((delta % 360) + 360) % 360;
        if (!delta) return;
        var cur = 0;
        try { cur = p.getRotation().angle || 0; } catch (e) {}
        p.setRotation(window.PDFLib.degrees((cur + delta) % 360));
      });
      return doc.save();
    }).then(function (bytes) {
      return new File([bytes], file.name, { type: "application/pdf" });
    });
  }

  function girarImagemArquivo(file, graus) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () {
        URL.revokeObjectURL(url);
        var troca = graus % 180 !== 0;
        var cv = document.createElement("canvas");
        cv.width = troca ? img.naturalHeight : img.naturalWidth;
        cv.height = troca ? img.naturalWidth : img.naturalHeight;
        var cx = cv.getContext("2d");
        cx.fillStyle = "#ffffff";
        cx.fillRect(0, 0, cv.width, cv.height);
        cx.translate(cv.width / 2, cv.height / 2);
        cx.rotate(graus * Math.PI / 180);
        cx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
        var tipo = /png/i.test(file.type) ? "image/png" : "image/jpeg";
        cv.toBlob(function (blob) {
          if (!blob) { reject(new Error("canvas")); return; }
          resolve(new File([blob], file.name, { type: tipo }));
        }, tipo, 0.92);
      };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error("img")); };
      img.src = url;
    });
  }

  function prepararArquivos(id) {
    var originais = window.state.files.slice();
    var trocas = originais.map(function (f, idx) {
      if (id === "organize") {
        /* rotação do arquivo inteiro + rotação de cada página */
        var mapa = window.__ppPageRotVisual();
        var doArquivo = (typeof window.__ppRotGet === "function") ? window.__ppRotGet(f) : 0;
        var tem = !!doArquivo || Object.keys(mapa).some(function (k) { return mapa[k] % 360 !== 0; });
        if (idx === 0 && tem && ehPdf(f)) {
          return girarPdfArquivo(f, function (i) {
            return ((mapa[i] || 0) + doArquivo) % 360;
          }).catch(function (e) { avisarGiro(f, e); return f; });
        }
        return Promise.resolve(f);
      }
      var graus = (typeof window.__ppRotGet === "function") ? window.__ppRotGet(f) : 0;
      if (!graus) return Promise.resolve(f);
      if (ehPdf(f)) return girarPdfArquivo(f, graus).catch(function (e) { avisarGiro(f, e); return f; });
      if (id === "img2pdf" && ehImagem(f)) {
        return girarImagemArquivo(f, graus).catch(function (e) { avisarGiro(f, e); return f; });
      }
      return Promise.resolve(f);
    });
    return Promise.all(trocas).then(function (novos) {
      window.state.files = novos;
      return originais;
    });
  }

  function ligarAppPrincipal() {
    if (!window.processors || !window.state) return;
    /* merge já aplica a rotação do cartão; create/word2pdf não têm
       PDF de entrada para girar. */
    var ids = ["split", "organize", "compress", "pdf2img", "img2pdf", "extract",
               "rotate", "pagenum", "watermark", "info", "pdf2word", "protect",
               "unlock", "sign", "pdf2xlsx", "ocr"];
    ids.forEach(function (id) {
      var original = window.processors[id];
      if (typeof original !== "function" || original.__ppGirar) return;
      var embrulhado = function () {
        if (!window.PDFLib || !window.state.files.length) return original();
        return prepararArquivos(id).then(function (originais) {
          var restaurar = function () { window.state.files = originais; };
          var resultado;
          try {
            resultado = original();
          } catch (e) {
            restaurar();
            throw e;
          }
          return Promise.resolve(resultado).then(
            function (v) { restaurar(); return v; },
            function (e) { restaurar(); throw e; }
          );
        });
      };
      embrulhado.__ppGirar = true;
      window.processors[id] = embrulhado;
    });
  }

  function iniciar() {
    scanThumbs();
    if (window.MutationObserver && document.body) {
      var obs = new MutationObserver(scanSoon);
      obs.observe(document.body, { childList: true, subtree: true });
    }
    ligarAppPrincipal();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", iniciar);
  } else {
    iniciar();
  }
})();
