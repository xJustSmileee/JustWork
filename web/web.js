// Browser-Teil von JustWork: übernimmt, was in der Android-App Kotlin macht (Texterkennung, PDF, Installieren).
(function () {
  'use strict';
  const V = '?v=' + document.querySelector('meta[name=app-version]').content, sag = t => { const e = document.querySelector('#toast'); if (window.toast) window.toast(t); else if (e) e.textContent = t; };
  let arbeiter = null, nr = 0, fertig = false, warten = {}, angebot = null, pdf = null, lader = null;

  // ---------- Texterkennung ----------
  function anzeige(t) {
    const d = document.querySelector('#inhalt .dreh'); let p = document.querySelector('#ladetext');
    if (!t || !d) { if (p) p.remove(); return; }
    if (!p) { p = document.createElement('p'); p.id = 'ladetext'; p.className = 'hin'; d.after(p); }
    p.textContent = t;
  }
  function start() {
    if (arbeiter) return arbeiter;
    if (!window.Worker || !window.WebAssembly) throw new Error('Dieser Browser ist zu alt für die Texterkennung. Bitte aktualisiere ihn.');
    arbeiter = new Worker('ocr/ocr-worker.js' + V);
    arbeiter.onmessage = e => {
      const { id, r, fehler, lade } = e.data;
      if (lade != null) { if (!fertig && Object.values(warten).some(w => !w.leise)) anzeige(`Beim ersten Mal lädt die App die Texterkennung: ${Math.min(99, Math.round(lade * 100))} %. Danach geht es auch ohne Internet.`); return; }
      const w = warten[id]; delete warten[id]; if (!w) return;
      if (fehler) { console.warn(fehler); w.nein(new Error(/fetch|network|load|Datei/i.test(fehler) ? 'Die Texterkennung konnte nicht geladen werden. Beim ersten Mal brauchst du Internet.' : 'Die Texterkennung hat nicht geklappt. Versuch es noch einmal.')); } else { fertig = true; anzeige(''); w.ok(r); }
    };
    // Stürzt der Arbeiter ab (z. B. zu wenig Speicher), beim nächsten Versuch neu starten
    arbeiter.onerror = e => { console.warn(e.message); const l = Object.values(warten); warten = {}; arbeiter.terminate(); arbeiter = null; fertig = false; l.forEach(w => w.nein(new Error('Die Texterkennung konnte nicht starten. Lade die Seite neu und versuch es noch einmal.'))); };
    return arbeiter;
  }
  const frage = (m, teile, leise) => new Promise((ok, nein) => { try { const a = start(), id = ++nr; warten[id] = { ok, nein, leise }; a.postMessage(Object.assign({ id }, m), teile || []); } catch (x) { nein(x); } });
  async function ocr(cv) {
    const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height), r = await frage({ p: d.data, w: cv.width, h: cv.height }, [d.data.buffer]);
    window.letzteErkennung = { w: cv.width, h: cv.height, zeit: r.zeit, zeilen: r.n, hoch: r.hoch, guete: r.guete }; r.W.guete = r.guete || 0; return r.W;
  }
  // Reihenfolge der Vierteldrehungen, die beste zuerst
  async function folge(cv) {
    const f = Math.min(1, 2200 / Math.max(cv.width, cv.height)), c = document.createElement('canvas'); c.width = Math.round(cv.width * f); c.height = Math.round(cv.height * f);
    const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(cv, 0, 0, c.width, c.height); const d = x.getImageData(0, 0, c.width, c.height), g = await frage({ oben: true, p: d.data, w: c.width, h: c.height }, [d.data.buffer]);
    window.letzteRichtung = g; return [0, 1, 3, 2].sort((a, b) => g[b] - g[a]);
  }

  // ---------- PDF ----------
  const basis = new URL('ocr/pdf/', location.href).href;
  async function pdfOeffnen(b64) {
    aufraeumen();
    const P = await import(basis + 'pdf.min.mjs').catch(() => { throw new Error('Der PDF-Leser konnte nicht geladen werden. Beim ersten Mal brauchst du Internet.'); });
    P.GlobalWorkerOptions.workerSrc = basis + 'pdf.worker.min.mjs';
    const roh = atob(b64), u = new Uint8Array(roh.length); for (let i = 0; i < roh.length; i++) u[i] = roh.charCodeAt(i);
    try { lader = P.getDocument({ data: u, standardFontDataUrl: basis + 'standard_fonts/', wasmUrl: basis + 'wasm/', isEvalSupported: false }); pdf = await lader.promise; return pdf.numPages; } catch (x) { console.warn(x); aufraeumen(); return x && x.name === 'PasswordException' ? -1 : -2; }
  }
  async function pdfSeite(i, kante) {
    try {
      const s = await pdf.getPage(i + 1), g = s.getViewport({ scale: 1 }), v = s.getViewport({ scale: kante / Math.max(g.width, g.height) }), c = document.createElement('canvas');
      c.width = Math.max(1, Math.floor(v.width)); c.height = Math.max(1, Math.floor(v.height)); const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
      await s.render({ canvasContext: x, canvas: c, viewport: v }).promise; const d = c.toDataURL('image/jpeg', kante > 1000 ? 0.95 : 0.8); c.width = c.height = 1; return d.slice(d.indexOf(',') + 1);
    } catch (x) { console.warn(x); return ''; }
  }
  function aufraeumen() { const l = lader; pdf = lader = null; if (l) l.destroy().catch(() => {}); }

  // ---------- Installieren ----------
  const installiert = () => matchMedia('(display-mode:standalone)').matches || navigator.standalone === true, apfel = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Mac/.test(navigator.platform) && navigator.maxTouchPoints > 1);
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); angebot = e; });
  async function installieren() { if (!angebot) return; angebot.prompt(); await angebot.userChoice; angebot = null; }
  function karte() {
    if (installiert()) return '';
    return `<div class="karte"><h2>Als App nutzen</h2><p class="leise">${apfel ? 'Tippe in Safari auf „Teilen“ und dann auf „Zum Home-Bildschirm“. Mach das am besten, bevor du Dienste einträgst: Die App auf dem Home-Bildschirm hat eigene Einträge.' : angebot ? 'So liegt JustWork neben deinen anderen Apps und geht auch ohne Internet.' : 'Im Menü deines Browsers findest du „App installieren“ oder „Zum Startbildschirm hinzufügen“.'}</p>${angebot && !apfel ? '<button class="knopf hell" style="margin-top:10px" data-a="installieren">JustWork installieren</button>' : ''}</div><p class="karte leise">Deine Einträge liegen nur in diesem Browser. Wenn du die Browserdaten löschst, sind sie weg. Speichere ab und zu eine Sicherung.</p>`;
  }

  window.JustWorkWeb = {
    ocr, folge, pdfOeffnen, pdfSeite, aufraeumen, installieren, karte,
    vorladen() { frage({ nurLaden: true }, null, true).catch(() => {}); if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); },
    bars(dunkel, oben) { let m = document.querySelector('meta[name=theme-color]'); if (!m) { m = document.createElement('meta'); m.name = 'theme-color'; document.head.append(m); } m.content = oben; }
  };

  // Zurück-Taste und Zurück-Wischen schließen erst offene Fenster
  addEventListener('load', () => {
    history.pushState({ jw: 1 }, '');
    addEventListener('popstate', () => { if (window.justshiftBack && window.justshiftBack()) history.pushState({ jw: 1 }, ''); else history.back(); });
    if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(e => console.warn(e));
  });
})();
