// Les langues du site : le menu, la proposition faite au visiteur, et les pages traduites par Google.
(function () {
  'use strict';
  var menu = document.querySelector('.langues');
  if (!menu) return;
  var base = document.currentScript.src.replace(/[^/]*$/, '');            // l'adresse du site
  var ecrites = menu.dataset.ecrites.split(' ');                          // langues qui ont leurs propres pages
  var liens = [].slice.call(menu.querySelectorAll('a[data-l]'));
  var chezGoogle = /\.translate\.goog$/.test(location.hostname);
  var langue = courte(document.documentElement.lang);
  var navigateur = (navigator.languages && navigator.languages.length ? [].slice.call(navigator.languages) : [navigator.language]).map(courte).filter(Boolean);

  function courte(l) { return String(l || '').toLowerCase().split('-')[0]; }
  function lien(l) { return liens.filter(function (a) { return a.dataset.l === l; })[0]; }
  function lire(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function noter(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* navigation privée : tant pis */ } }
  function versGoogle(adresse, l, barre) {
    return adresse.replace(/([?&]_x_tr_tl=)[\w-]+/, '$1' + l).replace(/([?&]_x_tr_hl=)[\w-]+/, '$1' + (barre || l));
  }

  // ---------- Garder sa place en changeant de langue : le chapitre en cours, ou la partie de la page qu'on lisait
  function endroit() {
    var chapitre = document.querySelector('#chapitres a[aria-current]'), ici = '';
    if (chapitre) return chapitre.hash;
    if (window.scrollY > 300) {
      [].forEach.call(document.querySelectorAll('section[id], h2[id], h3[id]'), function (e) {
        if (e.getBoundingClientRect().top < innerHeight / 3) ici = '#' + e.id;
      });
    }
    return ici;
  }

  // ---------- Le menu
  menu.addEventListener('toggle', function () {
    if (!menu.open) return;
    var ici = endroit();
    liens.forEach(function (a) { a.hash = ici; });
  });
  menu.addEventListener('click', function (e) {
    var a = e.target.closest('a[data-l]');
    if (a && a.dataset.l !== 'autres') noter('langue', a.dataset.l);
  });
  document.addEventListener('click', function (e) { if (menu.open && !menu.contains(e.target)) menu.open = false; });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && menu.open) { menu.open = false; menu.querySelector('summary').focus(); }
  });
  addEventListener('pagehide', function () { menu.open = false; });

  // « Autres langues » s'ouvre dans la langue du visiteur si elle n'est pas dans le menu ; la barre de Google propose toutes les autres
  var autres = lien('autres');
  if (autres) {
    var CODES = { nb: 'no', nn: 'no', he: 'iw', fil: 'tl', jv: 'jw' };    // les codes de Google
    var inconnue = navigateur.filter(function (l) { return !lien(l); })[0];
    autres.href = versGoogle(autres.href, CODES[inconnue] || inconnue || 'en', navigateur[0]);
  }

  if (chezGoogle) pageDeGoogle(); else proposer();
  garderNoms();

  // Un appareil qui n'est pas compté (?moi, voir compteur.js) ne l'est pas non plus chez Google
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href]');
    if (a && !chezGoogle && /\.translate\.goog$/.test(a.hostname) && !/&moi$/.test(a.search) && lire('umami.disabled')) a.search += '&moi';
  }, true);

  // ---------- Page traduite par Google : il fait passer tous les liens par lui. Les téléchargements et WhatsApp ne marcheraient plus : on remet les vrais.
  function pageDeGoogle() {
    var cible = courte((/[?&]_x_tr_tl=([\w-]+)/.exec(location.search) || [])[1] || langue);
    var page = location.pathname.slice(1).replace(new RegExp('^(' + ecrites.join('|') + ')/'), '').replace(/^index\.html$/, '');

    function reparer(a) {
      var u;
      try { u = new URL(a.href); } catch (e) { return; }
      if (u.hostname === 'translate.google.com' && u.searchParams.get('u')) a.href = u.searchParams.get('u');
      else if (u.protocol === 'mailto:') a.href = a.href.replace(/[?&]_x_tr_\w+=[^&#]*/g, '');
      else if (u.hostname === location.hostname && u.pathname !== location.pathname) {
        var vers = u.pathname.slice(1).replace(/^index\.html$/, '');
        if (/\.(?!html$)\w+$/.test(vers)) a.href = base + vers;                       // un PDF : l'original
        else if (/^(avis\.html|conditions\.html)?$/.test(vers) && ecrites.indexOf(cible) >= 0) {
          a.href = base + (cible === 'fr' ? '' : cible + '/') + vers + u.hash;        // une page écrite dans cette langue vaut mieux que sa traduction automatique
        }
      }
    }
    // La barre de Google est posée par-dessus la page et la pousse vers le bas : ce qui reste collé en haut de l'écran descend d'autant (--google)
    function decaler() { document.documentElement.style.setProperty('--google', document.body.style.marginTop || '0px'); }
    decaler();
    new MutationObserver(decaler).observe(document.body, { attributes: true, attributeFilter: ['style'] });

    [].forEach.call(document.querySelectorAll('a[href]'), function (a) { if (!a.dataset.l) reparer(a); });
    document.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a[href]');
      if (a && !a.dataset.l) reparer(a);
    }, true);

    liens.forEach(function (a) {
      var l = a.dataset.l, code = l === 'zh' ? 'zh-CN' : l;
      if (l === 'autres') return a.remove();                              // la barre de Google, en haut, les propose déjà
      a.href = a.hasAttribute('data-auto') ? location.origin + '/' + page + '?_x_tr_sl=fr&_x_tr_tl=' + code + '&_x_tr_hl=' + code : base + (l === 'fr' ? '' : l + '/') + page;
      if (l === cible) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
    });
    var nom = lien(cible) ? lien(cible).textContent : cible;
    if (!lien(cible) && window.Intl && Intl.DisplayNames) {
      try { nom = new Intl.DisplayNames([cible], { type: 'language' }).of(cible); } catch (e) { /* langue inconnue du navigateur */ }
    }
    menu.querySelector('summary span').textContent = nom;
    menu.querySelector('summary').setAttribute('aria-label', nom);
  }

  // ---------- Page traduite (par Google, ou par Chrome) : les noms des jeux et le code gardent leur forme exacte, écrite dans data-o
  function garderNoms() {
    var attente = 0;
    // Google coupe les phrases à chaque <code> : sur ses pages, le code écrit dans une phrase devient un simple mot
    if (chezGoogle) [].forEach.call(document.querySelectorAll('code:not([translate]), kbd:not([translate])'), function (e) {
      if (e.closest('pre')) return;
      var mot = document.createElement('span');
      mot.className = 'mot-' + e.localName;
      if (e.dataset.o) mot.dataset.o = e.dataset.o;
      while (e.firstChild) mot.appendChild(e.firstChild);
      e.replaceWith(mot);
    });
    [].forEach.call(document.querySelectorAll('[data-o]'), function (e, i) { e.dataset.n = i; });

    function textes(e) {
      var t, r = [], m = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
      if (e.nodeType === 3) return [e];
      while ((t = m.nextNode())) r.push(t);
      return r;
    }
    function changer(t, texte) { if (t && t.data !== texte) t.data = texte; }
    function serrer(texte) { return texte.replace(/[ \u00a0\u202f]+([,.;:!?)\]])(?=[\s,.;:!?)\]]|$)/g, '$1'); }
    function simple(texte) { return texte.replace(/[\s\u200b]+/g, ' ').trim(); }
    // combien de fois le mot est dans le texte ; un mot court (F, NR, .h) doit y être seul, pas au milieu d'un autre
    function fois(texte, mot) {
      var m = mot.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      return (texte.match(new RegExp(mot.length < 4 ? '(?:^|[^\\wÀ-ÿ])' + m + '(?![\\wÀ-ÿ])' : m, 'g')) || []).length;
    }
    function verifier() {
      var groupes = {};
      attente = 0;
      // un même nom peut être coupé en deux morceaux par la traduction : ils portent le même numéro
      [].forEach.call(document.querySelectorAll('[data-n]'), function (e) { (groupes[e.dataset.n] = groupes[e.dataset.n] || []).push(e); });
      Object.keys(groupes).forEach(function (n) {
        var g = groupes[n], o = g[0].dataset.o, t = simple(g.map(function (e) { return e.textContent; }).join(''));
        if (!t || !/\w/.test(o) || fois(t, o)) return;
        // le mot est ailleurs dans la phrase, ou un bout de phrase a été rangé avec lui : on n'y touche pas, on perdrait des mots
        var bloc = g[0].closest('p, li, td, th, h1, h2, h3, h4, figcaption, div') || g[0].parentNode, pareils = {};
        [].forEach.call(bloc.querySelectorAll('[data-n]'), function (e) { if (e.dataset.o === o) pareils[e.dataset.n] = 1; });
        if (fois(simple(bloc.textContent), o) >= Object.keys(pareils).length || t.length > o.length * 1.5 + 6) return;
        var juste = /[^\s!-\/:-@[-`{-~]/.test(t) ? o : o + t;
        g.forEach(function (e, i) {
          textes(e).forEach(function (x, j) { changer(x, i || j ? '' : juste); });
          e.setAttribute('translate', 'no');
        });
      });
      // Google ajoute des espaces entre un mot mis en valeur et la ponctuation
      [].forEach.call(document.querySelectorAll('p b, p strong, p em, p a, p span, li b, li strong, li em, li a, li span, td b, td strong, td span'), function (e) {
        var apres = e.nextSibling && textes(e.nextSibling)[0], avant = e.previousSibling && textes(e.previousSibling).pop();
        if (apres) changer(apres, serrer(apres.data.replace(/^\s+(?=[,.;:!?)\]»”…]|"(?:[\s,.;:!?)]|$))/, '')));
        if (avant) changer(avant, serrer(avant.data.replace(/([(\[«“„¿¡]|(?:^|\s)")\s+$/, '$1')));
        textes(e).forEach(function (t) { changer(t, serrer(t.data)); });
      });
    }
    new MutationObserver(function () {
      if (!attente && /\btranslated-/.test(document.documentElement.className)) attente = setTimeout(verifier, 200);
    }).observe(document.documentElement, { attributes: true, attributeFilter: ['class'], childList: true, characterData: true, subtree: true });
  }

  // ---------- Proposer sa langue au visiteur, une seule fois, sans jamais changer de page à sa place
  function proposer() {
    // langue : page écrite dans cette langue, bouton ; page traduite par Google, bouton ; fermer
    var TEXTES = {
      fr: ['Cette page existe aussi en français.', 'Lire en français', '', '', 'Fermer'],
      ln: ['Lokasa oyo ezali mpe na Lingala.', 'Tanga na Lingala', 'Tanga lokasa oyo na Lingala, na libongoli ya Google.', 'Kobongola', 'Kokanga'],
      sw: ['Ukurasa huu unapatikana pia kwa Kiswahili.', 'Soma kwa Kiswahili', 'Soma ukurasa huu kwa Kiswahili, kwa tafsiri ya kiotomatiki ya Google.', 'Tafsiri', 'Funga'],
      en: ['This page is also available in English.', 'Read in English', 'Read this page in English, translated automatically by Google.', 'Translate', 'Close'],
      es: ['Esta página también está en español.', 'Leer en español', 'Lee esta página en español, con la traducción automática de Google.', 'Traducir', 'Cerrar'],
      pt: ['Esta página também existe em português.', 'Ler em português', 'Leia esta página em português, com a tradução automática do Google.', 'Traduzir', 'Fechar'],
      de: ['Diese Seite gibt es auch auf Deutsch.', 'Auf Deutsch lesen', 'Diese Seite auf Deutsch lesen, automatisch übersetzt von Google.', 'Übersetzen', 'Schließen'],
      zh: ['本页面也有中文版。', '阅读中文版', '用中文阅读本页（谷歌自动翻译）。', '翻译', '关闭'],
      ar: ['', '', 'اقرأ هذه الصفحة بالعربية، بترجمة Google الآلية.', 'ترجمة', 'إغلاق'],
      hi: ['', '', 'इस पेज को हिन्दी में पढ़ें (Google का स्वचालित अनुवाद)।', 'अनुवाद करें', 'बंद करें'],
      ru: ['', '', 'Читайте эту страницу на русском в автоматическом переводе Google.', 'Перевести', 'Закрыть'],
      ja: ['', '', 'このページを日本語で読む（Google の自動翻訳）。', '翻訳する', '閉じる'],
      ko: ['', '', '이 페이지를 한국어로 읽기(Google 자동 번역).', '번역하기', '닫기'],
      tr: ['', '', 'Bu sayfayı Türkçe okuyun (Google otomatik çevirisi).', 'Çevir', 'Kapat'],
      it: ['', '', 'Leggi questa pagina in italiano, con la traduzione automatica di Google.', 'Traduci', 'Chiudi'],
      nl: ['', '', 'Lees deze pagina in het Nederlands, automatisch vertaald door Google.', 'Vertalen', 'Sluiten']
    };
    function possible(l) { return TEXTES[l] && lien(l); }
    // en revenant d'une page de Google par le menu, la langue vient d'être choisie
    if (/^https:\/\/[\w-]+\.translate\.goog\//.test(document.referrer)) noter('langue', langue);
    if (lire('langue-fermee')) return;
    var choisie = lire('langue');
    var voulue = possible(choisie) ? choisie : navigateur.indexOf(langue) >= 0 ? '' : navigateur.filter(possible)[0] || 'en';
    if (!voulue || voulue === langue || !possible(voulue)) return;

    var a = lien(voulue), auto = a.hasAttribute('data-auto'), t = TEXTES[voulue];
    var bande = document.createElement('aside'), p = document.createElement('p'), oui = document.createElement('a'), non = document.createElement('button');
    bande.className = 'proposition';
    bande.lang = a.lang;
    if (voulue === 'ar') bande.dir = 'rtl';
    p.textContent = t[auto ? 2 : 0];
    oui.textContent = t[auto ? 3 : 1];
    oui.href = a.href;
    oui.addEventListener('click', function () { oui.hash = endroit(); noter('langue', voulue); });
    non.type = 'button';
    non.textContent = '×';
    non.setAttribute('aria-label', t[4]);
    non.addEventListener('click', function () { bande.remove(); noter('langue-fermee', '1'); });
    bande.append(p, oui, non);
    document.body.appendChild(bande);
  }
})();
