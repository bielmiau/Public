/* Pronto PDF — botão "Copiar código Pix" do bloco de apoio.
   Copia o código Pix copia e cola (payload BR Code) guardado no
   atributo data-pix-copy do botão e confirma na tela, sem sair da
   página e sem nenhuma pressão: apoiar é sempre voluntário. */
(function () {
  "use strict";

  function confirmar(btn, ok) {
    var bloco = btn.closest ? btn.closest(".pix-apoio") : null;
    var status = bloco ? bloco.querySelector(".pix-apoio-status") : null;
    var original = btn.getAttribute("data-pix-rotulo") || btn.textContent;
    btn.setAttribute("data-pix-rotulo", original);
    if (ok) {
      btn.textContent = "Código copiado ✓";
      btn.classList.add("copiado");
      if (status) {
        status.textContent =
          "Pronto: o código Pix foi copiado. É só colar no aplicativo do seu banco e escolher o valor.";
      }
    } else {
      if (status) {
        status.textContent =
          "Não consegui copiar automaticamente. Você pode escanear o QR Code ou abrir a página de apoio para copiar o código.";
      }
    }
    window.setTimeout(function () {
      btn.textContent = original;
      btn.classList.remove("copiado");
    }, 3200);
  }

  function copiarTexto(texto) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(texto);
    }
    return new Promise(function (resolve, reject) {
      var area = document.createElement("textarea");
      area.value = texto;
      area.setAttribute("readonly", "");
      area.style.position = "fixed";
      area.style.top = "-9999px";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      area.setSelectionRange(0, texto.length);
      var ok = false;
      try {
        ok = document.execCommand("copy");
      } catch (e) {
        ok = false;
      }
      document.body.removeChild(area);
      if (ok) resolve();
      else reject(new Error("copy falhou"));
    });
  }

  function ligar() {
    var botoes = document.querySelectorAll("[data-pix-copy]");
    Array.prototype.forEach.call(botoes, function (btn) {
      if (btn.getAttribute("data-pix-ligado")) return;
      btn.setAttribute("data-pix-ligado", "1");
      btn.addEventListener("click", function () {
        var codigo = btn.getAttribute("data-pix-copy") || "";
        if (!codigo) return;
        copiarTexto(codigo).then(
          function () { confirmar(btn, true); },
          function () { confirmar(btn, false); }
        );
      });
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", ligar);
  } else {
    ligar();
  }
})();
