/* Pronto PDF — Google Analytics 4 (G-C2HK5DST57) com Modo de Consentimento.
   O armazenamento começa NEGADO por padrão. A escolha do visitante fica
   guardada por 12 meses no cookie prontopdf_cookie_consent (o mesmo do aviso
   de cookies, válido para o site inteiro) e tem três estados:
   - "accepted" (aceitou anúncios personalizados): analytics e anúncios
     personalizados liberados;
   - "nonpersonalized" (só anúncios não personalizados): analytics continua
     negado e a personalização de anúncios fica desligada;
   - "declined" (recusou): tudo negado. */
(function () {
  "use strict";
  var MEASUREMENT_ID = "G-C2HK5DST57";
  var CONSENT_KEY = "prontopdf_cookie_consent";

  function getConsent() {
    try {
      var m = document.cookie.match(new RegExp("(?:^|; )" + CONSENT_KEY + "=([^;]*)"));
      if (m) return decodeURIComponent(m[1]);
    } catch (e) {}
    try { return window.localStorage.getItem(CONSENT_KEY); } catch (e) { return null; }
    return null;
  }

  window.dataLayer = window.dataLayer || [];
  function gtag() { window.dataLayer.push(arguments); }
  window.gtag = window.gtag || gtag;

  function consentState(v) {
    if (v === "accepted") {
      return { analytics_storage: "granted", ad_storage: "granted", ad_user_data: "granted", ad_personalization: "granted" };
    }
    if (v === "nonpersonalized") {
      return { analytics_storage: "denied", ad_storage: "granted", ad_user_data: "denied", ad_personalization: "denied" };
    }
    return { analytics_storage: "denied", ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied" };
  }

  /* Consentimento padrão: reflete a escolha já guardada, se houver. */
  gtag("consent", "default", consentState(getConsent()));

  /* Carrega a tag do Google Analytics. */
  var s = document.createElement("script");
  s.async = true;
  s.src = "https://www.googletagmanager.com/gtag/js?id=" + MEASUREMENT_ID;
  document.head.appendChild(s);

  gtag("js", new Date());
  gtag("config", MEASUREMENT_ID);

  /* Liga/desliga a coleta conforme a escolha no aviso de cookies. */
  document.addEventListener("click", function (ev) {
    var t = ev.target;
    if (!t || !t.closest) return;
    if (t.closest("#cookie-accept")) {
      gtag("consent", "update", consentState("accepted"));
    } else if (t.closest("#cookie-nonpersonalized")) {
      gtag("consent", "update", consentState("nonpersonalized"));
    } else if (t.closest("#cookie-decline")) {
      gtag("consent", "update", consentState("declined"));
    }
  });
})();
