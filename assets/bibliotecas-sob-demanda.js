/* ============================================================
   Pronto PDF — bibliotecas pesadas sob demanda.

   As bibliotecas de PDF/planilha/OCR/QR/código de barras/áudio
   não são mais baixadas só por abrir a página. Elas carregam no
   primeiro sinal real de uso da ferramenta (tocar em selecionar
   arquivo, arrastar um arquivo para a área, mexer nas opções de
   uma ferramenta sem arquivo ou clicar em processar/gerar) e,
   quando a ação depende delas, a ação só continua depois que a
   biblioteca está pronta — sem perder o arquivo selecionado e
   sem mudar o resultado.

   Configuração por página (atributos da própria tag):
     data-pp-modo="central"  -> motor compartilhado (inicial e
                                ferramentas centrais); o mapa
                                ferramenta -> bibliotecas fica
                                neste arquivo.
     data-pp-modo="pagina"   -> ferramenta individual;
                                data-pp-libs lista exatamente as
                                bibliotecas que a página já
                                carregava antes.
     data-pp-qrcode="1"      -> a página tem a ferramenta de QR
                                Code no motor central.
   ============================================================ */
(function () {
  "use strict";

  var scriptAtual = document.currentScript;
  var modo = (scriptAtual && scriptAtual.getAttribute("data-pp-modo")) || "pagina";
  var libsDaPagina = ((scriptAtual && scriptAtual.getAttribute("data-pp-libs")) || "")
    .split(",").map(function (s) { return s.trim(); }).filter(Boolean);
  var temQrCode = !!(scriptAtual && scriptAtual.getAttribute("data-pp-qrcode") === "1");

  /* O QR Code usa o arquivo local do próprio site (o mesmo da
     página do Gerador de QR Code), resolvido a partir do endereço
     deste script para funcionar na inicial e nas subpastas. */
  var urlQrLocal = "assets/qrcode.min.js";
  if (scriptAtual && scriptAtual.src) {
    urlQrLocal = scriptAtual.src.replace(/bibliotecas-sob-demanda\.js.*$/, "qrcode.min.js");
  }

  var BIBLIOTECAS = {
    "pdf-lib": {
      url: "https://cdn.jsdelivr.net/npm/@cantoo/pdf-lib@2.4.1/dist/pdf-lib.min.js",
      pronta: function () { return !!window.PDFLib; },
      aoCarregar: function () {
        /* PDF so com senha de permissoes (abre sem senha em qualquer
           leitor) precisa ser decifrado de verdade: carregando com
           ignoreEncryption, as paginas copiadas saiam em branco e o
           arquivo parecia corrompido. Senha vazia decifra esse caso;
           senha de abertura vira erro claro, em vez de resultado
           quebrado ou acusacao generica. */
        var PD = window.PDFLib && window.PDFLib.PDFDocument;
        if (!PD || PD.__ppLoadSeguro) return;
        var loadOriginal = PD.load.bind(PD);
        PD.__ppLoadSeguro = true;
        PD.load = function (dados, opcoes) {
          if (!opcoes || !opcoes.ignoreEncryption || opcoes.password) {
            return loadOriginal(dados, opcoes);
          }
          var copia = (dados && dados.slice) ? dados.slice(0) : dados;
          var semIgnore = {};
          for (var k in opcoes) if (k !== "ignoreEncryption") semIgnore[k] = opcoes[k];
          semIgnore.password = "";
          return loadOriginal(copia, semIgnore).catch(function (err) {
            var msg = String((err && err.message) || err || "");
            if (/NEEDS PASSWORD|Password incorrect/i.test(msg)) {
              var e = new Error("Este PDF está protegido por senha de abertura. Desbloqueie ele antes, na ferramenta Desbloquear PDF, e tente de novo.");
              e.ppTipo = "senha";
              throw e;
            }
            return loadOriginal(dados, opcoes);
          });
        };
      }
    },
    "pdfjs": {
      url: "https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.min.js",
      pronta: function () { return !!window.pdfjsLib; },
      aoCarregar: function () {
        if (window.pdfjsLib && window.pdfjsLib.GlobalWorkerOptions) {
          window.pdfjsLib.GlobalWorkerOptions.workerSrc =
            "https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.worker.min.js";
        }
      }
    },
    "jszip": {
      url: "https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js",
      pronta: function () { return !!window.JSZip; }
    },
    "xlsx": {
      url: "https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js",
      pronta: function () { return !!window.XLSX; }
    },
    "tesseract": {
      url: "https://cdn.jsdelivr.net/npm/tesseract.js@5.0.5/dist/tesseract.min.js",
      pronta: function () { return !!window.Tesseract; }
    },
    "qrcode": {
      url: urlQrLocal,
      pronta: function () { return !!(window.QRCode && window.QRCode.toCanvas); }
    },
    "jsbarcode": {
      url: "https://cdn.jsdelivr.net/npm/jsbarcode@3.11.6/dist/JsBarcode.all.min.js",
      pronta: function () { return !!window.JsBarcode; }
    },
    "lamejs": {
      url: "https://cdnjs.cloudflare.com/ajax/libs/lamejs/1.2.1/lame.min.js",
      pronta: function () { return !!window.lamejs; }
    }
  };
  var ORDEM = ["pdf-lib", "pdfjs", "jszip", "xlsx", "tesseract", "qrcode", "jsbarcode", "lamejs"];

  /* Motor central: só o que cada ferramenta realmente usa
     (prévia grande e girar interativo incluídos). Calculadoras e
     utilidades sem arquivo não baixam biblioteca pesada. */
  var MAPA_CENTRAL = {
    merge: ["pdf-lib", "pdfjs"],
    split: ["pdf-lib", "pdfjs", "jszip"],
    organize: ["pdf-lib", "pdfjs"],
    compress: ["pdf-lib", "pdfjs"],
    pdf2img: ["pdf-lib", "pdfjs", "jszip"],
    img2pdf: ["pdf-lib"],
    extract: ["pdf-lib", "pdfjs"],
    create: ["pdf-lib"],
    rotate: ["pdf-lib", "pdfjs"],
    pagenum: ["pdf-lib", "pdfjs"],
    watermark: ["pdf-lib", "pdfjs"],
    info: ["pdf-lib", "pdfjs"],
    pdf2word: ["pdf-lib", "pdfjs", "jszip"],
    word2pdf: ["pdf-lib", "jszip"],
    protect: ["pdf-lib", "pdfjs"],
    unlock: ["pdf-lib", "pdfjs"],
    sign: ["pdf-lib", "pdfjs"],
    pdf2xlsx: ["pdf-lib", "pdfjs", "xlsx"],
    ocr: ["pdf-lib", "pdfjs", "jszip", "tesseract"],
    qrcode: ["qrcode"],
    password: [], wordcount: [], percentcalc: [], imccalc: [],
    agecalc: [], lottery: [], texttools: [], unitconv: [], cpfcnpj: []
  };

  function ferramentaAtual() {
    return (window.state && window.state.tool && window.state.tool.id) || null;
  }

  function necessarias(ferramentaId) {
    if (modo !== "central") return libsDaPagina.slice();
    var id = ferramentaId || ferramentaAtual();
    if (!id) return [];
    if (Object.prototype.hasOwnProperty.call(MAPA_CENTRAL, id)) {
      var lista = MAPA_CENTRAL[id].slice();
      if (id === "qrcode" && !temQrCode) return [];
      return lista;
    }
    /* Ferramenta desconhecida: conjunto conservador completo. */
    var tudo = ["pdf-lib", "pdfjs", "jszip", "xlsx", "tesseract"];
    if (temQrCode) tudo.push("qrcode");
    return tudo;
  }

  function prontas(nomes) {
    return nomes.every(function (nome) {
      return BIBLIOTECAS[nome] && BIBLIOTECAS[nome].pronta();
    });
  }

  var promessas = {};

  function carregarUma(nome) {
    var bib = BIBLIOTECAS[nome];
    if (!bib) return Promise.resolve();
    if (bib.pronta()) {
      if (bib.aoCarregar) bib.aoCarregar();
      return Promise.resolve();
    }
    if (promessas[nome]) return promessas[nome];

    promessas[nome] = new Promise(function (resolve, reject) {
      var tag = document.createElement("script");
      tag.src = bib.url;
      /* async=false: baixa em paralelo, executa na ordem pedida. */
      tag.async = false;
      tag.setAttribute("data-pp-biblioteca", nome);
      var terminou = false;
      var relogio = setTimeout(function () {
        if (terminou) return;
        terminou = true;
        delete promessas[nome];
        reject(new Error("tempo esgotado ao carregar " + nome));
      }, 45000);
      tag.onload = function () {
        if (terminou) return;
        terminou = true;
        clearTimeout(relogio);
        if (bib.pronta()) {
          if (bib.aoCarregar) bib.aoCarregar();
          resolve();
        } else {
          delete promessas[nome];
          reject(new Error("biblioteca não inicializou: " + nome));
        }
      };
      tag.onerror = function () {
        if (terminou) return;
        terminou = true;
        clearTimeout(relogio);
        delete promessas[nome];
        if (tag.parentNode) tag.parentNode.removeChild(tag);
        reject(new Error("falha de rede ao carregar " + nome));
      };
      (document.head || document.documentElement).appendChild(tag);
    });
    return promessas[nome];
  }

  function carregar(nomes) {
    var pedidos = ORDEM.filter(function (nome) { return nomes.indexOf(nome) !== -1; });
    return Promise.all(pedidos.map(carregarUma)).catch(function (err) {
      /* Nova tentativa automatica antes de julgar: falha passageira
         de rede nao pode virar erro para o usuario de primeira. */
      return new Promise(function (r) { setTimeout(r, 900); }).then(function () {
        return Promise.all(pedidos.map(carregarUma));
      });
    });
  }

  function preCarregar(nomes) {
    if (!nomes.length || prontas(nomes)) return;
    /* Pré-carga silenciosa: se a rede falhar aqui, a ação que
       realmente precisa da biblioteca tenta de novo e avisa. */
    carregar(nomes).catch(function () {});
  }

  /* ---------- aviso de preparo / erro honesto ---------- */
  var statusNosso = false;
  function mostrarPreparo(mostrar) {
    var st = document.getElementById("status");
    if (!st) return;
    if (mostrar) {
      if (!st.classList.contains("show")) {
        st.textContent = "Preparando a ferramenta…";
        st.classList.add("show");
        statusNosso = true;
      }
    } else if (statusNosso) {
      statusNosso = false;
      if (st.textContent === "Preparando a ferramenta…") {
        st.textContent = "";
        st.classList.remove("show");
      }
    }
  }

  function avisarFalha() {
    var msg = "Não foi possível carregar a biblioteca da ferramenta. Verifique sua conexão e tente novamente.";
    if (typeof window.toast === "function") { window.toast(msg, true); return; }
    var t = document.getElementById("toast");
    if (t) {
      t.textContent = msg;
      t.className = "toast show err";
      setTimeout(function () { t.className = "toast"; }, 4200);
    }
  }

  /* Segura a ação até as bibliotecas estarem prontas e então a
     repete do mesmo jeito. Retorna true se segurou o evento. */
  function segurar(evento, nomes, repetir, aoFalhar) {
    if (!nomes.length || prontas(nomes)) return false;
    evento.preventDefault();
    evento.stopPropagation();
    if (evento.stopImmediatePropagation) evento.stopImmediatePropagation();
    mostrarPreparo(true);
    carregar(nomes).then(function () {
      mostrarPreparo(false);
      repetir();
    }).catch(function () {
      mostrarPreparo(false);
      if (aoFalhar) aoFalhar();
      avisarFalha();
    });
    return true;
  }

  function alvo(evento) {
    var t = evento.target;
    return (t && t.closest) ? t : null;
  }

  var SEL_AREA = "#dropzone, #dz, #dz2, #dz-a, #dz-b, .dropzone, .dz, #mc-desk-wrap";
  var SEL_SELECIONAR = "#btn-pick, #btn-pick2, #btn-pick-dz, #btn-pick-dz2, .mc-add, input[type=file]";
  var SEL_PROCESSAR = "#btn-process, #btn-generate, #btn-compare, #btn-gen, #btn-png, #btn-svg";
  var SEL_SEM_PRELOAD = "#btn-back, #btn-download, #btn-open, #btn-share, #btn-copy, " +
    "#btn-again, #btn-clear, #cookie-accept, #cookie-nonpersonalized, #cookie-decline, " +
    "#cookie-settings, #lang-select, #theme-toggle, .modal-close, #mini-tools button, #mini-tools a";

  function intencaoDeUso(evento) {
    var t = alvo(evento);
    if (!t) return;
    var abrir = t.closest("[data-open-tool]");
    if (abrir && modo === "central") {
      preCarregar(necessarias(abrir.getAttribute("data-open-tool")));
      return;
    }
    if (t.closest(SEL_AREA) || t.closest(SEL_SELECIONAR)) {
      preCarregar(necessarias());
      return;
    }
    if (t.closest(".mc-zoom")) { preCarregar(["pdfjs"]); return; }
    /* Mexer nas opções/controles da ferramenta aberta também é
       intenção de uso (vale para Texto para PDF, QR Code, recibo,
       código de barras e para as opções das ferramentas de PDF).
       Calculadoras têm lista vazia e não baixam nada. */
    var interativo = t.closest("input, select, textarea, button");
    if (!interativo || t.closest(SEL_SEM_PRELOAD)) return;
    if (t.closest("#view-tool, .tool-card")) preCarregar(necessarias());
  }

  document.addEventListener("pointerdown", intencaoDeUso, true);
  document.addEventListener("focusin", intencaoDeUso, true);

  document.addEventListener("click", function (evento) {
    var t = alvo(evento);
    if (!t) return;

    /* Abrir outra ferramenta central na mesma página: carrega as
       bibliotecas dela em segundo plano, sem travar a abertura.
       A abertura automática da página dedicada não passa por
       aqui, então abrir a página não baixa biblioteca. */
    if (modo === "central" && t.closest("[data-open-tool], #mini-tools button")) {
      setTimeout(function () { preCarregar(necessarias()); }, 0);
      return;
    }

    if (t.closest(SEL_AREA) || t.closest(SEL_SELECIONAR)) {
      preCarregar(necessarias());
      return;
    }

    var previa = t.closest("#btn-preview");
    if (previa) {
      segurar(evento, ["pdfjs"], function () { previa.click(); });
      return;
    }

    var botao = t.closest(SEL_PROCESSAR);
    if (!botao || botao.disabled) return;
    /* Baixar o PNG do QR Pix não precisa da biblioteca de novo;
       no código de barras, PNG/SVG geram a partir da prévia. */
    if ((botao.id === "btn-png" || botao.id === "btn-svg") &&
        libsDaPagina.indexOf("jsbarcode") === -1) return;
    var estavaDesabilitado = botao.disabled;
    segurar(evento, necessarias(), function () {
      botao.disabled = estavaDesabilitado;
      if (libsDaPagina.indexOf("jsbarcode") !== -1 &&
          typeof window.render === "function") {
        try { window.render(); } catch (e) {}
      }
      botao.click();
    }, function () {
      botao.disabled = estavaDesabilitado;
    });
    if (!prontas(necessarias())) botao.disabled = true;
  }, true);

  document.addEventListener("change", function (evento) {
    var t = evento.target;
    if (!t || !t.tagName) return;
    if (t.type === "file" && t.files && t.files.length) {
      segurar(evento, necessarias(), function () {
        t.dispatchEvent(new Event("change", { bubbles: true }));
      }, function () {
        /* Permite selecionar o mesmo arquivo de novo após a falha. */
        try { t.value = ""; } catch (e) {}
      });
      return;
    }
    if (t.id === "opt-fmt" && libsDaPagina.indexOf("jsbarcode") !== -1) {
      segurar(evento, ["jsbarcode"], function () {
        t.dispatchEvent(new Event("change", { bubbles: true }));
      });
    }
  }, true);

  document.addEventListener("input", function (evento) {
    var t = evento.target;
    if (!t || !t.tagName) return;
    if (t.id === "in-code" && libsDaPagina.indexOf("jsbarcode") !== -1) {
      segurar(evento, ["jsbarcode"], function () {
        t.dispatchEvent(new Event("input", { bubbles: true }));
      });
      return;
    }
    if (t.closest && t.closest("#view-tool, .tool-card")) {
      preCarregar(necessarias());
    }
  }, true);

  function arrastandoArquivos(evento) {
    var dt = evento.dataTransfer;
    if (!dt || !dt.types) return false;
    for (var i = 0; i < dt.types.length; i++) {
      if (dt.types[i] === "Files") return true;
    }
    return false;
  }

  ["dragenter", "dragover"].forEach(function (tipo) {
    document.addEventListener(tipo, function (evento) {
      var t = alvo(evento);
      if (!t || !arrastandoArquivos(evento)) return;
      if (t.closest(SEL_AREA)) preCarregar(necessarias());
    }, true);
  });

  document.addEventListener("drop", function (evento) {
    var t = alvo(evento);
    if (!t || !evento.dataTransfer || !evento.dataTransfer.files ||
        !evento.dataTransfer.files.length) return;
    /* Arrastar interno (reordenar cartões/páginas) não é arquivo
       novo: as bibliotecas já estão prontas nesse ponto. */
    if (t.closest("#thumbs, #thumb-grid")) return;
    /* Arquivo externo solto sobre a area de trabalho tambem espera
       as bibliotecas; arrastar interno nao tem arquivos e ja saiu
       acima. Com as bibliotecas prontas, segurar() nao interfere. */
    if (!t.closest(SEL_AREA)) return;

    var arquivos = Array.prototype.slice.call(evento.dataTransfer.files);
    var destino = evento.target;
    segurar(evento, necessarias(), function () {
      var repetiu = false;
      try {
        var dt = new DataTransfer();
        arquivos.forEach(function (f) { dt.items.add(f); });
        destino.dispatchEvent(new DragEvent("drop", {
          bubbles: true, cancelable: true, dataTransfer: dt
        }));
        repetiu = true;
      } catch (e) { /* navegador sem DataTransfer/DragEvent */ }
      if (!repetiu) {
        if (modo === "central" && typeof window.addFiles === "function") {
          window.addFiles(arquivos);
        } else if (arquivos.length === 1 && typeof window.loadPdfFile === "function") {
          window.loadPdfFile(arquivos[0]);
        } else {
          avisarFalha();
        }
      }
    }, function () {
      document.querySelectorAll(".drag, .mc-dragover").forEach(function (el) {
        el.classList.remove("drag");
        el.classList.remove("mc-dragover");
      });
    });
  }, true);

  window.ProntoPDFBibliotecas = {
    carregar: carregar,
    necessarias: necessarias,
    prontas: prontas
  };
})();
