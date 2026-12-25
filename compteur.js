// Compte les visites, les cours lus et les téléchargements, sans cookie (service Umami).
// Ce qui est noté est expliqué aux visiteurs dans conditions.html.
(function () {
  'use strict';
  var balise = document.currentScript, domaines = balise.dataset.domaine.split(','), attente = [], deja = {};

  // ---------- D'où vient la personne : chaque réseau a son lien, ?wa pour WhatsApp, ?fb pour Facebook...
  var RESEAUX = { wa: 'whatsapp.com', yt: 'youtube.com', fb: 'facebook.com', li: 'linkedin.com', ig: 'instagram.com', tt: 'tiktok.com', x: 'x.com' };
  var origine = '';
  location.search.slice(1).split('&').forEach(function (p) {
    var cle = p.split('=')[0];
    if (Object.prototype.hasOwnProperty.call(RESEAUX, cle)) origine = 'https://' + RESEAUX[cle] + '/';
  });

  // ---------- ?moi : ne plus compter cet appareil ; ?moi=non : le compter de nouveau
  var moi = /[?&]moi(=non)?(?:&|$)/.exec(location.search);
  if (moi) {
    try {
      var avant = localStorage.getItem('umami.disabled');
      if (moi[1]) localStorage.removeItem('umami.disabled'); else localStorage.setItem('umami.disabled', '1');
      if (!avant || moi[1]) dire(moi[1] ? 'Tes visites sont de nouveau comptées sur cet appareil.' : "C'est noté : tes visites depuis cet appareil ne sont plus comptées.");
    } catch (e) { dire('Ce navigateur ne peut pas garder ce réglage.'); }
  }
  // L'adresse redevient simple : si la personne la recopie, l'étiquette ne part pas avec.
  if (origine || moi) {
    var reste = location.search.slice(1).split('&').filter(function (p) {
      var cle = p.split('=')[0];
      return cle && cle !== 'moi' && !Object.prototype.hasOwnProperty.call(RESEAUX, cle);
    }).join('&');
    history.replaceState(history.state, '', location.pathname + (reste ? '?' + reste : '') + location.hash);
  }

  function dire(texte) {
    var p = document.createElement('p');
    p.setAttribute('role', 'status');
    p.textContent = texte;
    p.style.cssText = 'position:fixed;left:16px;right:16px;bottom:16px;z-index:99;max-width:34rem;margin:0 auto;padding:14px 18px;border-radius:12px;background:#14181f;color:#fff;font:1rem/1.45 system-ui,sans-serif';
    document.body.appendChild(p);
    setTimeout(function () { p.remove(); }, 9000);
  }

  // Un même geste n'est compté qu'une fois par page ouverte.
  // Noms : le détail important d'abord, car un téléphone n'affiche que 24 lettres environ.
  function compter(nom) {
    if (deja[nom]) return;
    deja[nom] = true;
    if (window.umami) window.umami.track(nom); else attente.push(nom);
  }

  // ---------- Téléchargements, bandes-annonces, café, avis. Le lien s'ouvre sans attendre le compteur.
  var JEUX = {
    'EchoesOfTheAtrium_Android.apk': 'Echoes Android', 'EchoesOfTheAtrium_PC.zip': 'Echoes PC',
    'NatureRush_Android.apk': 'Nature Rush Android', 'NatureRush_PC.zip': 'Nature Rush PC'
  };
  function bandeAnnonce(e) { compter('Vidéo ' + (e.closest('#echoes') ? 'Echoes' : 'Nature Rush') + ' lancée'); }
  function clic(e) {
    if (e.button > 1 || !e.target.closest) return;
    var bouton = e.target.closest('.video-youtube'), a = e.target.closest('a[href]');
    if (bouton) bandeAnnonce(bouton);
    if (!a) return;
    var jeu = JEUX[a.pathname.split('/').pop()];
    if (jeu) compter(jeu + ' téléchargé');
    if (a.hostname === 'wa.me') {
      var message = decodeURIComponent(a.search);
      if (/pas les moyens/.test(message)) compter('PDF gratuits demandés');
      else if (/t'offre un café/.test(message)) compter('Café proposé');
    }
  }
  document.addEventListener('click', clic, true);
  document.addEventListener('auxclick', clic, true);
  document.addEventListener('play', function (e) { if (e.target.matches('video.bande-annonce')) bandeAnnonce(e.target); }, true);
  document.addEventListener('avis-envoye', function () { compter('Avis envoyé'); });

  // ---------- Cours : ouvrir la page ne suffit pas, il faut rester 30 secondes au même endroit du cours
  var PAS = 5, DUREE = 30;
  var liens = [].slice.call(document.querySelectorAll('#chapitres a'));
  if (liens.length) {
    var chapitres = liens.map(function (a) { return document.getElementById(a.hash.slice(1)); });
    var fin = liens.findIndex(function (a) { return a.hasAttribute('data-fin'); });
    if (fin < 0) fin = liens.length - 1;
    var cours = 'Cours ' + (/echoes/.test(location.pathname) ? 'Echoes' : 'Nature Rush') + ' ';
    var etapes = [[0, 'commencé'], [Math.round(fin / 2), 'à moitié'], [fin, 'terminé']].map(function (x) { return { des: x[0], nom: cours + x[1], temps: 0 }; });
    var horloge = setInterval(function () {
      if (document.visibilityState !== 'visible') return;
      var ici = 0;
      chapitres.forEach(function (c, i) { if (c && c.getBoundingClientRect().top < innerHeight / 2) ici = i; });
      etapes.forEach(function (x) { if (ici >= x.des && (x.temps += PAS) >= DUREE) compter(x.nom); });
      if (etapes.every(function (x) { return deja[x.nom]; })) clearInterval(horloge);
    }, PAS * 1000);
  }

  // ---------- Le compteur lui-même : la visite est notée dès qu'il est chargé, sans attendre les images
  // Une page lue à travers Google Traduction compte comme la page elle-même.
  window.avantEnvoi = function (type, donnees) {
    if (origine) donnees.referrer = origine;
    else if (domaines.some(function (d) { return String(donnees.referrer).indexOf('//' + d) >= 0; })) donnees.referrer = '';
    donnees.hostname = domaines[0];
    donnees.url = String(donnees.url).replace('//' + location.host, '//' + domaines[0]).replace(/index\.html$/, '');
    return donnees;
  };
  function lancer() {
    var s = document.createElement('script');
    var reglages = { 'website-id': balise.dataset.site, domains: balise.dataset.domaine, 'auto-track': 'false', 'exclude-search': 'true', 'exclude-hash': 'true', 'before-send': 'avantEnvoi' };
    Object.keys(reglages).forEach(function (k) { s.setAttribute('data-' + k, reglages[k]); });
    s.src = balise.dataset.script;
    s.onload = function () {
      if (!window.umami) return;
      window.umami.track();
      attente.splice(0).forEach(function (nom) { window.umami.track(nom); });
    };
    document.head.appendChild(s);
  }
  if (document.prerendering) document.addEventListener('prerenderingchange', lancer, { once: true }); else lancer();
})();
