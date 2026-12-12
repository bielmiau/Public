/* Pronto PDF — botão de tema (modo escuro/claro) do cabeçalho.
   Alterna data-theme no <html> entre "dark" e "light" e guarda a
   escolha em localStorage (chave prontopdf_tema), para valer em
   todas as páginas. O trecho inline no <head> de cada página lê a
   escolha salva antes da pintura, sem piscar. Na primeira visita,
   sem escolha salva, vale a preferência do sistema
   (prefers-color-scheme em pronto-visual.css).
   Sem este script, o site segue a preferência do sistema como antes. */
(function () {
  "use strict";

  var btn = document.getElementById("theme-toggle");
  if (!btn) return;

  function temaAtual() {
    var t = document.documentElement.getAttribute("data-theme");
    if (t === "dark" || t === "light") return t;
    return (window.matchMedia &&
      window.matchMedia("(prefers-color-scheme: dark)").matches)
      ? "dark" : "light";
  }

  function sincronizar() {
    btn.setAttribute("aria-pressed",
      temaAtual() === "dark" ? "true" : "false");
  }

  sincronizar();

  btn.addEventListener("click", function () {
    var novo = temaAtual() === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", novo);
    try {
      localStorage.setItem("prontopdf_tema", novo);
    } catch (e) { /* sem localStorage, o tema vale só nesta página */ }
    sincronizar();
  });

  /* Sem escolha manual, se o sistema trocar de tema com a página
     aberta, o aria-pressed acompanha o tema efetivo. */
  if (window.matchMedia) {
    var mq = window.matchMedia("(prefers-color-scheme: dark)");
    var aoMudarSistema = function () {
      if (!document.documentElement.getAttribute("data-theme")) {
        sincronizar();
      }
    };
    if (mq.addEventListener) mq.addEventListener("change", aoMudarSistema);
    else if (mq.addListener) mq.addListener(aoMudarSistema);
  }
})();
