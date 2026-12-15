/* Agro Vant · rastreio dos botões de WhatsApp
 *
 * Todo botão de WhatsApp aponta para o link de rastreio da Nexus:
 *   https://www.agcnexus.com.br/api/rastreio/ir/LMD9qu_LdtBy
 * Cada botão tem data-dobra="..." com o nome da dobra (seção) onde ele está.
 * Este script monta o link de cada botão assim:
 *   utm_content = a dobra do botão (hero, servico-produtor, faq, flutuante...)
 *   utm_source, utm_medium, utm_campaign, utm_term = os da visita (vindos do Google Ads)
 *   gclid, gbraid, wbraid, fbclid, msclkid = os IDs de clique da visita
 * Sem parâmetro na visita (acesso direto), vai utm_source=site&utm_medium=direto.
 * A visita fica guardada no navegador por 30 dias, então quem volta depois ainda
 * chega no painel com a origem do anúncio.
 * Se o JavaScript falhar, o link escrito no HTML (com a dobra) continua funcionando.
 */
(function () {
  'use strict';

  var LINK = 'https://www.agcnexus.com.br/api/rastreio/ir/LMD9qu_LdtBy';
  var CAMPANHA_PADRAO = 'site-agrovant';
  var CHAVES = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_id',
                'gclid', 'gbraid', 'wbraid', 'fbclid', 'msclkid', 'gad_source'];
  var GUARDA = 'agrovant_origem';
  var VALIDADE = 30 * 24 * 60 * 60 * 1000; // 30 dias

  function lerUrl() {
    var p = new URLSearchParams(window.location.search);
    var o = {};
    CHAVES.forEach(function (k) {
      var v = p.get(k);
      if (v) o[k] = v.slice(0, 200);
    });
    // utm_content que veio do anúncio é guardado à parte, para não brigar com a dobra
    if (p.get('utm_content')) o.utm_anuncio = p.get('utm_content').slice(0, 200);
    return o;
  }

  function lerGuardado() {
    try {
      var g = JSON.parse(localStorage.getItem(GUARDA) || 'null');
      if (g && g.t && (Date.now() - g.t) < VALIDADE) return g.o || {};
    } catch (e) {}
    return {};
  }

  function guardar(o) {
    try { localStorage.setItem(GUARDA, JSON.stringify({ t: Date.now(), o: o })); } catch (e) {}
  }

  // A visita de agora vale mais que a guardada (último clique de anúncio)
  var daUrl = lerUrl();
  var origem;
  if (Object.keys(daUrl).length) {
    origem = daUrl;
    guardar(origem);
  } else {
    origem = lerGuardado();
  }

  function montar(dobra) {
    var p = new URLSearchParams();
    p.set('utm_source', origem.utm_source || (origem.gclid || origem.gbraid || origem.wbraid ? 'google' : 'site'));
    p.set('utm_medium', origem.utm_medium || (origem.gclid || origem.gbraid || origem.wbraid ? 'cpc' : 'direto'));
    p.set('utm_campaign', origem.utm_campaign || CAMPANHA_PADRAO);
    if (origem.utm_term) p.set('utm_term', origem.utm_term);
    if (origem.utm_id) p.set('utm_id', origem.utm_id);
    p.set('utm_content', dobra);
    if (origem.utm_anuncio) p.set('utm_anuncio', origem.utm_anuncio);
    ['gclid', 'gbraid', 'wbraid', 'fbclid', 'msclkid', 'gad_source'].forEach(function (k) {
      if (origem[k]) p.set(k, origem[k]);
    });
    return LINK + '?' + p.toString();
  }

  var botoes = document.querySelectorAll('a[data-dobra]');
  botoes.forEach(function (a) {
    var dobra = a.getAttribute('data-dobra');
    a.href = montar(dobra);
    a.addEventListener('click', function () {
      // Evento para o Google Ads / GTM / GA4 (use "whatsapp_click" como conversão)
      window.dataLayer = window.dataLayer || [];
      window.dataLayer.push({ event: 'whatsapp_click', dobra: dobra });
      if (typeof window.gtag === 'function') {
        window.gtag('event', 'whatsapp_click', { dobra: dobra });
      }
    });
  });

  // ---- comportamento da página ----

  // topo fica marinho depois que rola
  var topo = document.getElementById('topo');
  function aoRolar() {
    if (topo) topo.classList.toggle('rolou', window.scrollY > 40);
  }
  window.addEventListener('scroll', aoRolar, { passive: true });
  aoRolar();

  // botão flutuante some enquanto o hero e a chamada final estão na tela (já têm botão grande)
  var flutuante = document.querySelector('.wa-flutuante');
  if (flutuante && 'IntersectionObserver' in window) {
    var vistos = new Set();
    var io = new IntersectionObserver(function (entradas) {
      entradas.forEach(function (e) {
        if (e.isIntersecting) vistos.add(e.target); else vistos.delete(e.target);
      });
      flutuante.classList.toggle('escondido', vistos.size > 0);
    }, { threshold: 0.35 });
    ['inicio', 'chamada'].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) io.observe(el);
    });
  }

  // entrada suave das seções
  if ('IntersectionObserver' in window && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    var alvos = document.querySelectorAll('.sec .cab, .sec .duas > *, .card, .caminho, .faq details');
    var io2 = new IntersectionObserver(function (entradas) {
      entradas.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add('visivel'); io2.unobserve(e.target); }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
    alvos.forEach(function (el) { el.classList.add('surge'); io2.observe(el); });
  }

  var ano = document.getElementById('ano');
  if (ano) ano.textContent = new Date().getFullYear();
})();
