// Dienstplan-Erkennung: macht aus Wörtern mit Position ({t,x,y,w,h}) eine Liste von Tagen mit Diensten.
(function (g) {
  'use strict';
  const MON = ['januar', 'februar', 'märz', 'april', 'mai', 'juni', 'juli', 'august', 'september', 'oktober', 'november', 'dezember'];
  const WT = { so: 0, mo: 1, di: 2, mi: 3, do: 4, fr: 5, sa: 6, son: 0, mon: 1, die: 2, mit: 3, don: 4, fre: 5, sam: 6, sonntag: 0, montag: 1, dienstag: 2, mittwoch: 3, donnerstag: 4, freitag: 5, samstag: 6, sonnabend: 6 };
  const clean = s => s.toLowerCase().replace(/[^a-zäöüß0-9]/g, '');
  const med = a => { const b = [...a].sort((x, y) => x - y); return b.length ? b[b.length >> 1] : 0; };
  const dim = (j, m) => new Date(j, m, 0).getDate();
  const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');

  // ---------- Text einer Zelle deuten ----------
  const ZEIT = '([01]?\\d|2[0-4])(?:\\s?[:.,]\\s?([0-5]\\d)|([0-5]\\d))?(?:\\s?(?:uhr|h)\\b)?';
  const BEREICH = new RegExp('(?<![\\d.,:])' + ZEIT + '\\s*(?:-|–|—|~|bis|→)\\s*' + ZEIT + '(?![\\d])', 'gi');
  const EINZEL = /(?<![\d.,:])([01]?\d|2[0-4])\s?[:.]\s?([0-5]\d)(?!\d)(?!\.\d)/g;
  const hm = (h, m) => String(+h % 24).padStart(2, '0') + ':' + (m || '00');
  function zeiten(text) {
    // O und l werden in Uhrzeiten gern mit 0 und 1 verwechselt
    const t = text.replace(/(?<=[\d:.])[oO]|[oO](?=[\d:]\d?[:.\d])/g, '0').replace(/(?<=[\d:.])[lI|](?=[\d:.])/g, '1');
    const r = [];
    for (const x of t.matchAll(BEREICH)) {
      const von = hm(x[1], x[2] || x[3]), bis = hm(x[4], x[5] || x[6]);
      if (von !== bis) r.push({ von, bis });
    }
    if (r.length) return r;
    const e = [...t.matchAll(EINZEL)].map(x => hm(x[1], x[2]));
    for (let i = 0; i + 1 < e.length && i < 4; i += 2) if (e[i] !== e[i + 1]) r.push({ von: e[i], bis: e[i + 1] });
    return r;
  }
  const norm = s => s.toUpperCase().replace(/[^A-ZÄÖÜ0-9+*\/\-–]/g, '').replace(/–/g, '-');
  const AEHNLICH = { 5: 'S', 0: 'O', 1: 'I', 8: 'B', '|': 'I', '$': 'S' };
  const weich = s => s.replace(/[0158|$]/g, c => AEHNLICH[c]).replace(/L/g, 'I');

  function deute(text, arten, liste) {
    const roh = text.replace(/\s+/g, ' ').trim();
    if (!roh) return null;
    const z = zeiten(roh);
    let rest = roh.replace(BEREICH, ' ').replace(EINZEL, ' ');
    const tok = rest.split(/[\s,;()\[\]|]+/).map(norm).filter(Boolean);
    let art = null;
    const suche = (f, l) => { for (const c of l) { const a = arten.find(a => [a.k].concat(a.auch || []).some(k => k && f(norm(k)) === f(c))); if (a) return a; } return null; };
    const ganz = norm(rest);
    art = suche(x => x, [ganz]) || suche(x => x, tok) || suche(weich, [ganz]) || suche(weich, tok);
    if (!art) for (const c of tok) if (c.length >= 4) { art = arten.find(a => { const n = norm(a.name); return n.startsWith(c) || c.startsWith(n) || (n.length > 6 && c.startsWith(n.slice(0, n.length - 6)) && c.length > 4 && n.endsWith('DIENST')); }); if (art) break; }
    if (z.length) return { roh, dienste: z.map(p => ({ k: art && art.art === 'arbeit' ? art.k : '', art: 'arbeit', von: p.von, bis: p.bis, pause: art && art.art === 'arbeit' ? art.pause : '' })) };
    if (art) return { roh, dienste: art.art === 'frei' ? [] : [{ k: art.k, art: art.art, von: art.von, bis: art.bis, pause: art.pause }], frei: art.art === 'frei' };
    const u = liste ? tok.find(c => c.length <= 3 && /[A-ZÄÖÜ]/.test(c)) : (ganz.length <= 5 ? ganz : tok.find(c => c.length <= 4));
    if (u && /[A-ZÄÖÜ0-9]/.test(u)) return { roh, dienste: [], unbekannt: u };
    return liste ? null : { roh, dienste: [], unklar: true };
  }

  // ---------- Monat und Jahr ----------
  function monatJahr(W) {
    const text = W.map(w => w.t).join(' ');
    let j = null, m = null;
    const jz = text.match(/\b(20[2-4]\d)\b/);
    if (jz) j = +jz[1];
    const d = [...text.matchAll(/\b([0-3]?\d)\s?\.\s?([01]?\d)\s?\.\s?((?:20)?[2-4]\d)?(?!\d)/g)].filter(x => +x[1] >= 1 && +x[1] <= 31 && +x[2] >= 1 && +x[2] <= 12);
    for (const w of W) {
      const c = clean(w.t).replace('maerz', 'märz');
      let i = c.length >= 3 ? MON.findIndex(n => n === c || (c.length >= 4 && n.length > 4 && dist(n, c.replace(/\d+$/, '')) <= 1)) : -1;
      if (i < 0) { const k = c.match(/^(jan|feb|mär|mrz|apr|jun|jul|aug|sep|sept|okt|nov|dez)(\d\d|20\d\d)?$/); if (k) i = k[1] === 'mrz' ? 2 : MON.findIndex(n => n.startsWith(k[1].slice(0, 3))); }
      if (i >= 0) { m = i + 1; const y = c.match(/(\d{2,4})$/); if (!j && y) j = +y[1] < 100 ? 2000 + +y[1] : +y[1]; break; }
    }
    if (!m) { const k = text.match(/\b(0?[1-9]|1[0-2])\s?[\/.]\s?(20[2-4]\d)\b/); if (k && !d.length) { m = +k[1]; j = +k[2]; } }
    if (!m && d.length) {
      const n = {}; d.forEach(x => { n[+x[2]] = (n[+x[2]] || 0) + 1; });
      m = +Object.keys(n).sort((a, b) => n[b] - n[a])[0];
      if (!j) { const y = d.find(x => x[3]); if (y) j = +y[3] < 100 ? 2000 + +y[3] : +y[3]; }
    }
    return { j, m };
  }
  function dist(a, b) {
    const n = b.length, r = Array.from({ length: n + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) { let p = r[0]; r[0] = i; for (let k = 1; k <= n; k++) { const q = r[k]; r[k] = Math.min(r[k] + 1, r[k - 1] + 1, p + (a[i - 1] === b[k - 1] ? 0 : 1)); p = q; } }
    return r[n];
  }

  // ---------- Tageszahlen finden ----------
  function anker(W) {
    const A = [];
    W.forEach((w, i) => {
      const t = w.t.trim();
      // Zusammengeklebte Tageszahlen trennen: „10111213“ → 10, 11, 12, 13
      if (/^\d{2,}$/.test(t) && !(t.length === 4 && /^20[2-4]/.test(t) && +t.slice(2) !== +t.slice(0, 2) + 1) && (t.length > 2 || w.w > w.h * 1.9)) {
        let folge = null;
        for (const l of [1, 2]) {
          const f = []; let p = 0, d = +t.slice(0, l);
          while (d >= 1 && d <= 31 && t.startsWith(String(d), p)) { f.push({ d, p, l: String(d).length }); p += String(d).length; d++; }
          if (f.length > 1 && p >= t.length - 1 && (!folge || p > folge.p)) folge = { f, p };
        }
        if (folge) {
          const n = folge.f.length + (folge.p < t.length ? 0.5 : 0);
          folge.f.forEach((o, k) => A.push({ i, w: { t: String(o.d), x: w.x + w.w * k / n, y: w.y, w: w.w / n, h: w.h }, d: o.d, mo: null, wt: null, x: w.x + w.w * (k + 0.5) / n, y: w.y + w.h / 2 }));
          return;
        }
      }
      let x = t.match(/^(?:(mo|di|mi|do|fr|sa|so)[a-z]*[.,]?)?\s?([0-3]?\d)\s?\.\s?([01]?\d)\s?\.?\s?((?:20)?\d\d)?[,;:]?$/i), d, mo = null, wt = null;
      if (x && +x[3] >= 1 && +x[3] <= 12) { d = +x[2]; mo = +x[3]; }
      else if ((x = t.match(/^(?:(mo|di|mi|do|fr|sa|so)[a-z]*[.,]?)?\s?([0-3]?\d)[.,;:]?(mo|di|mi|do|fr|sa|so)?$/i))) d = +x[2];
      else return;
      if (d < 1 || d > 31) return;
      const n = (x[1] || (mo ? '' : x[3]) || '').toLowerCase().slice(0, 2);
      if (n) wt = WT[n];
      A.push({ i, w, d, mo, wt, x: w.x + w.w / 2, y: w.y + w.h / 2 });
    });
    return A;
  }

  // Waagerechte Tagesreihe: gleichmäßiger Abstand, leichte Schräge erlaubt
  function reihe(A, H) {
    let best = null;
    for (const a of A) for (const b of A) {
      const n = b.d - a.d; if (n < 1 || n > 12) continue;
      const p = (b.x - a.x) / n; if (p < H * 0.7) continue;
      const s = (b.y - a.y) / (b.x - a.x); if (Math.abs(s) > 0.25) continue;
      const tr = new Map();
      for (const c of A) {
        const e = Math.abs(c.x - (a.x + p * (c.d - a.d))), f = Math.abs(c.y - (a.y + s * (c.x - a.x)));
        if (e < p * 0.42 && f < Math.max(H * 0.9, Math.abs(c.d - a.d) * H * 0.06)) { const o = tr.get(c.d); if (!o || e < o.e) tr.set(c.d, { c, e }); }
      }
      let err = 0; tr.forEach(o => { err += o.e / p; });
      const q = tr.size - err / (tr.size + 1);
      if (!best || q > best.q) best = { q, p, s, a, treffer: [...tr.values()].map(o => o.c).sort((u, v) => u.d - v.d) };
    }
    return best && best.treffer.length >= 3 ? best : null;
  }

  // Senkrechte Tagesliste: längste aufsteigende Folge in einer Spalte
  function spalte(A, H) {
    let best = [];
    for (const s of A) {
      const c = A.filter(a => Math.abs(a.w.x - s.w.x) < H * 1.6 || Math.abs(a.x - s.x) < H * 1.2).sort((a, b) => a.y - b.y);
      const L = c.map((a, i) => { let v = [a]; return { v, i }; });
      for (let i = 0; i < c.length; i++) for (let k = 0; k < i; k++) {
        const u = c[k], v = c[i];
        const auf = v.d > u.d ? v.d - u.d <= 14 : (v.mo && u.mo && v.mo !== u.mo) || (u.d >= 26 && v.d <= 5);
        if (auf && v.y - u.y > H * 0.6 && L[k].v.length + 1 > L[i].v.length) L[i].v = L[k].v.concat(v);
      }
      for (const l of L) if (l.v.length > best.length) best = l.v;
    }
    return best;
  }

  const richtig = (W, x0, x1, y0, y1) => W.filter(w => { const cx = w.x + w.w / 2, cy = w.y + w.h / 2; return cx >= x0 && cx < x1 && cy >= y0 && cy < y1; });
  function lies(ws) {
    const s = [...ws].sort((a, b) => a.y + a.h / 2 - b.y - b.h / 2), z = [];
    for (const w of s) { const l = z[z.length - 1]; if (l && Math.abs(l.c - w.y - w.h / 2) < Math.max(w.h, l.h) * 0.55) l.w.push(w); else z.push({ c: w.y + w.h / 2, h: w.h, w: [w] }); }
    return z.map(l => l.w.sort((a, b) => a.x - b.x).map(w => w.t).join(' ')).join(' ');
  }

  function raten(paare, jetzt) {
    let best = null;
    for (let o = -2; o <= 5; o++) {
      const t = new Date(jetzt.getFullYear(), jetzt.getMonth() + o, 1), j = t.getFullYear(), m = t.getMonth() + 1;
      const n = paare.filter(p => p.d <= dim(j, m) && new Date(j, m - 1, p.d).getDay() === p.wt).length;
      const q = n - Math.abs(o - 0.4) * 0.01;
      if (n >= Math.max(2, paare.length * 0.6) && (!best || q > best.q)) best = { q, j, m };
    }
    return best;
  }

  // ---------- Wochenplan: Wochentage links, „1. Woche, 2. Woche …“ oben, gilt ab einem Datum ----------
  const TAGE7 = ['montag', 'dienstag', 'mittwoch', 'donnerstag', 'freitag', 'samstag', 'sonntag'];
  // Buchstaben, die an Stelle einer Ziffer gelesen wurden
  const ziffern = t => t.replace(/[oODQ]/g, '0').replace(/[sS]/g, '5').replace(/[lI|i]/g, '1').replace(/B/g, '8').replace(/[zZ]/g, '2');
  const zahlig = t => (t.match(/\d/g) || []).length > 0 && !/[a-zäöüß]{3,}/i.test(t) && /^[\doODQsSlI|iBzZb:.,;\-–—~\s]+$/.test(t);
  const min = t => +t.slice(0, 2) * 60 + +t.slice(3);
  const alsZeit = n => { n = ((n % 1440) + 1440) % 1440; return String(Math.floor(n / 60)).padStart(2, '0') + ':' + String(n % 60).padStart(2, '0'); };
  const uhr = z => { if (z.length < 3 || z.length > 4) return null; const h = +z.slice(0, -2), m = +z.slice(-2); return h <= 24 && m < 60 ? hm(h, z.slice(-2)) : null; };
  // „2130-064S“ → 21:30 bis 06:45; fehlt eine Seite, bleibt sie leer
  function feldZeit(text) {
    const t = ziffern(text).replace(/\s+/g, ''), z = t.replace(/\D/g, '');
    if (z.length === 8) { const von = uhr(z.slice(0, 4)), bis = uhr(z.slice(4)); if (von && bis && von !== bis) return { von, bis }; }
    const g = t.match(/^\D*?([\d:.,]*)[-–—~]+([\d:.,]*)/);
    if (g) {
      const a = g[1].replace(/\D/g, ''), b = g[2].replace(/\D/g, ''), voll = q => uhr(q) || (/^\d{1,2}$/.test(q) && +q <= 24 && a.length < 3 && b.length < 3 ? hm(q, '00') : null);
      const von = voll(a), bis = voll(b); if (von !== bis) return { von, bis };
    }
    return z.length === 4 && /^\d/.test(t) ? { von: uhr(z), bis: null } : { von: null, bis: null };
  }
  // Dauer „9:15“ oder „9,25“ in Minuten; beide Lesarten, weil der Trenner oft fehlt
  function dauern(text) {
    const z = ziffern(text).replace(/\D/g, ''); if (z.length < 3 || z.length > 4) return [];
    const h = +z.slice(0, -2), m = +z.slice(-2), r = []; if (m < 60) r.push(h * 60 + m); r.push(Math.round((h + m / 100) * 60)); return r;
  }
  const PAUSEN = [0, 15, 20, 30, 45, 60];
  const spanne = f => f.von && f.bis ? (min(f.bis) - min(f.von) + 1440) % 1440 : null;
  // Uhrzeit mit der danebenstehenden Dauer vergleichen
  function feldPruefen(f) {
    const l = spanne(f); f.ok = false; f.pause = '';
    if (l == null) return f;
    for (const p of PAUSEN) if (f.soll.includes(l - p)) { f.ok = true; f.pause = p; return f; }
    return f;
  }

  function planStart(W, jetzt) {
    const heute = new Date(jetzt.getFullYear(), jetzt.getMonth(), jetzt.getDate(), 12), fern = d => Math.round((d - heute) / 864e5), K = [];
    for (const w of W) {
      const a = w.t.trim().match(/^a[b56][.:]?\s*(\d.*)?$/i); if (!a) continue;
      let rest = a[1] || '', x = w.x + w.w;
      for (const v of W.filter(v => v !== w && v.x >= w.x + w.w * 0.8 && Math.abs(v.y + v.h / 2 - w.y - w.h / 2) < Math.max(w.h, v.h) * 0.8).sort((p, q) => p.x - q.x)) { if (v.x - x > Math.max(w.h, v.h) * 2.5 || !zahlig(v.t)) break; rest += ' ' + v.t; x = v.x + v.w; }
      const d = ziffern(rest).match(/(\d{1,2})(?:\s*[.,\/\s]\s*(\d{1,2}))?(?:\s*[.,\/\s]\s*((?:20)?\d\d)(?!\d))?/); if (!d || +d[1] < 1 || +d[1] > 31) continue;
      // Handschrift: 1 und 4 sehen sich ähnlich, eine zweite 1 geht leicht verloren
      const roh = d[2] || '', mon = !roh ? [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] : [...new Set([+roh, ...(/^[14]{1,2}$/.test(roh) ? [11] : [])])].filter(m => m >= 1 && m <= 12);
      const jahre = d[3] ? [+d[3] % 100 + 2000] : [-1, 0, 1].map(o => jetzt.getFullYear() + o);
      for (const j of jahre) for (const m of mon) { const t = new Date(j, m - 1, +d[1], 12); if (t.getMonth() === m - 1 && (d[3] || (fern(t) > -330 && fern(t) < 200))) K.push({ t, q: (t.getDay() === 1 ? 1000 : 0) - Math.abs(fern(t)), sicher: !!roh }); }
    }
    if (!K.length) for (const x of W.map(w => w.t).join(' ').matchAll(/\b([0-3]?\d)\.\s?([01]?\d)\.\s?(20[2-4]\d)\b/g)) { const t = new Date(+x[3], +x[2] - 1, +x[1], 12); if (t.getDay() === 1 && Math.abs(fern(t)) < 200) K.push({ t, q: -Math.abs(fern(t)), sicher: true }); }
    K.sort((a, b) => b.q - a.q);
    if (K.length) return { start: iso(K[0].t), startSicher: K[0].sicher };
    return { start: iso(new Date(heute.getFullYear(), heute.getMonth(), heute.getDate() - (heute.getDay() + 6) % 7)), startSicher: false };
  }

  // Zeilen unter dem Plan, die keine Namen sind
  const KEINNAME = /^\W*(sum\b|summe|je woche|w.ch\.?\b|wochen|durchschn|arbeitszeit|bemerk|gesamt)/i; let wochentage = 0;
  function wochenplan(W, H, jetzt) {
    // Wochentage untereinander, auch leicht verlesen („Mortag“)
    const L = [];
    for (const w of W) {
      const c = clean(w.t); let i = -1;
      if (/^(mo|di|mi|do|fr|sa|so)$/.test(c)) i = (WT[c] + 6) % 7;
      else if (c === 'sonnabend') i = 5;
      else if (c.length >= 5) { let b = 3; TAGE7.forEach((n, k) => { const e = dist(c, n); if (e < b) { b = e; i = k; } }); }
      if (i >= 0) L.push({ w, i, x: w.x, y: w.y + w.h / 2 });
    }
    let T = [];
    for (const s of L) {
      const c = L.filter(a => Math.abs(a.x - s.x) < H * 6).sort((a, b) => a.y - b.y), v = c.map(a => [a]);
      for (let k = 0; k < c.length; k++) { for (let n = 0; n < k; n++) if (c[k].i > c[n].i && c[k].y - c[n].y > H * 0.8 && v[n].length + 1 > v[k].length) v[k] = v[n].concat(c[k]); if (v[k].length > T.length) T = v[k]; }
    }
    wochentage = T.length; if (T.length < 4) return null;
    const gap = med(T.slice(1).map((a, k) => (a.y - T[k].y) / (a.i - T[k].i))), rechts = med(T.map(a => a.w.x + a.w.w));
    const labelY = i => {
      const t = T.find(a => a.i === i); if (t) return t.y;
      const l = [...T].reverse().find(a => a.i < i), r = T.find(a => a.i > i);
      return l && r ? l.y + (r.y - l.y) * (i - l.i) / (r.i - l.i) : l ? l.y + gap * (i - l.i) : r.y - gap * (r.i - i);
    };
    // Überschriften „1. Woche“, „Woche 1“
    let K = [];
    for (const w of W) {
      const g = clean(w.t).match(/^(\d{0,2})([a-zäöü]{4,6})(\d?)$/); if (!g || dist(g[2], 'woche') > 2) continue;
      const y = w.y + w.h / 2; if (y > labelY(0) + gap * 0.3 || w.x + w.w / 2 < rechts) continue;
      let n = g[1] || g[3], x0 = w.x, x1 = w.x + w.w;
      if (!n) { const v = W.find(v => v !== w && /^[1-8TIl|Z][.:,]?$/.test(v.t.trim()) && Math.abs(v.y + v.h / 2 - y) < H && (Math.abs(v.x + v.w - w.x) < H * 1.5 || Math.abs(v.x - w.x - w.w) < H * 1.5)); if (v) { n = v.t.trim()[0]; x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x + v.w); } }
      n = g[1].length === 2 && g[1][0] !== g[1][1] ? 0 : +String(n).slice(-1) || 0; if (n > 8 || (g[1].length === 2 && !n)) continue;
      K.push({ n, x: (x0 + x1) / 2, y, e: dist(g[2], 'woche') });
    }
    // Eine einzelne Ziffer ist schnell verlesen: Die Wochen über den gleichmäßigen Abstand der Spalten durchzählen
    K = K.filter(k => k.e < 2 || K.some(o => o !== k && o.e < 2 && Math.abs(o.y - k.y) < Math.max(H, Math.abs(o.x - k.x) * 0.12)));
    if (!K.some(k => k.n)) return null;
    K.sort((a, b) => a.x - b.x); K = K.filter((k, i) => !i || k.x - K[i - 1].x > H * 3);
    const st = K.length > 1 ? Math.min(...K.slice(1).map((k, i) => k.x - K[i].x)) : 0, s = K.length > 1 ? (K[K.length - 1].y - K[0].y) / (K[K.length - 1].x - K[0].x) : 0;
    if (Math.abs(s) > 0.3 || (K[0].n > 1 && !st)) return null;
    if (st) {
      let i = 0; K.forEach((k, q) => { if (q) i += Math.max(1, Math.round((k.x - K[q - 1].x) / st)); k.i = i; });
      const lage = Math.max(1, Math.round((K[0].x - rechts) / st)), stimmen = {}; for (const k of K) if (k.n - k.i >= 1) stimmen[k.n - k.i] = (stimmen[k.n - k.i] || 0) + 1;
      const o = +Object.keys(stimmen).sort((a, b) => stimmen[b] - stimmen[a] || Math.abs(a - lage) - Math.abs(b - lage))[0] || lage;
      for (const k of K) k.n = k.i + o; if (K[K.length - 1].n > 8) return null;
    }
    // Fehlende Überschriften ergänzen
    for (let n = K[K.length - 1].n; n >= 1; n--) if (!K.some(k => k.n === n)) { const o = K.reduce((a, b) => Math.abs(b.n - n) < Math.abs(a.n - n) ? b : a); K.push({ n, x: o.x + st * (n - o.n), y: o.y + s * st * (n - o.n) }); }
    K.sort((a, b) => a.n - b.n); if (K[0].x < rechts) return null;
    const N = K.length, breite = st || Math.min(H * 22, (K[0].x - rechts) * 2);
    const grenze = K.map((k, i) => [i ? (K[i - 1].x + k.x) / 2 : Math.max(rechts, k.x - breite * 0.62), i < N - 1 ? (k.x + K[i + 1].x) / 2 : k.x + breite * 0.56]);
    const lx = med(T.map(a => a.w.x + a.w.w / 2)), gerade = (x, y) => y - s * (x - lx);
    const oben = labelY(0) - gap * 0.75, unten = labelY(6) + gap * 0.75, felder = [], summen = K.map(() => []);

    K.forEach((k, i) => {
      const [x0, x1] = grenze[i], zeilen = [];
      for (const w of W) {
        const cx = w.x + w.w / 2, cy = w.y + w.h / 2, y = gerade(cx, cy); if (!zahlig(w.t)) continue;
        if (y >= unten - gap * 0.35 && cx >= x0 && cx < x1 + breite * 0.12 && dauern(w.t).length) summen[i].push(w);
        if (cx < x0 || cx >= x1 || y < oben || y >= unten || (cy < k.y + H * 0.8 && Math.abs(cx - k.x) < breite / 2)) continue;
        const l = zeilen.find(l => Math.abs(l.y - y) < H * 0.65); if (l) { l.w.push(w); l.y += (y - l.y) / l.w.length; } else zeilen.push({ y, w: [w] });
      }
      const teile = [];
      for (const l of zeilen) {
        l.w.sort((a, b) => a.x - b.x); const g = [];
        for (const w of l.w) { const v = g[g.length - 1]; if (v && w.x - v.x1 < H * 1.6) { v.t += ' ' + w.t; v.x1 = w.x + w.w; v.y0 = Math.min(v.y0, w.y); v.y1 = Math.max(v.y1, w.y + w.h); } else g.push({ t: w.t, x0: w.x, x1: w.x + w.w, y0: w.y, y1: w.y + w.h }); }
        teile.push({ y: l.y, g });
      }
      const istZeit = o => /[-–—~]/.test(o.t) || o.t.replace(/\D/g, '').length > 4;
      const zt = teile.flatMap(l => l.g.filter(istZeit)), a = zt.length ? med(zt.map(o => o.x0)) : null, b = zt.length ? Math.max(...zt.map(o => o.x1)) : null;
      k.a = a; k.b = b;
      for (const l of teile) {
        const zeit = l.g.find(o => istZeit(o) || (a != null && o.x0 < (a + b) / 2)) || null;
        // „21:30 -   06:45“ mit großer Lücke gehört zusammen
        for (let q = zeit ? l.g.indexOf(zeit) + 1 : 0; zeit && q < l.g.length && !feldZeit(zeit.t).bis && (q < l.g.length - 1 || (b != null && l.g[q].x0 < b - H));) { const v = l.g.splice(q, 1)[0]; zeit.t += (/[-–—~]/.test(zeit.t + v.t) ? ' ' : ' - ') + v.t; zeit.x1 = v.x1; zeit.y0 = Math.min(zeit.y0, v.y0); zeit.y1 = Math.max(zeit.y1, v.y1); }
        const d = l.g.find(o => o !== zeit && !istZeit(o) && (!zeit || o.x0 > zeit.x1) && dauern(o.t).length);
        const solo = !zeit && !d ? null : zeit || d; if (!solo) continue;
        if (!zeit && a == null && N === 1) continue;
        felder.push({ woche: i, y: l.y, soll: d ? dauern(d.t) : [], roh: zeit ? zeit.t : '', kasten: { x0: zeit ? zeit.x0 : null, x1: d ? d.x0 : null, y0: solo.y0, y1: solo.y1, xe: zeit ? zeit.x1 : null } });
      }
    });
    if (!felder.some(f => f.roh)) return null;
    // Nur wo die Dauer steht, aber keine Uhrzeit gelesen wurde: Platz der Uhrzeit aus den anderen Wochen ableiten
    const li = med(K.filter(k => k.a != null).map(k => k.a - k.x)), re = med(K.filter(k => k.b != null).map(k => k.b - k.x));
    for (const f of felder) {
      const k = K[f.woche], z = f.kasten, l = k.a != null ? k.a : k.x + li, r = k.b != null ? k.b : k.x + re;
      Object.assign(f, feldZeit(f.roh));
      // Steht nur eine Uhrzeit da, entscheidet ihr Platz, ob sie Anfang oder Ende ist
      if (f.von && !f.bis && !/[-–—~]/.test(f.roh) && z.x0 > l + (r - l) * 0.35) { f.bis = f.von; f.von = null; }
      feldPruefen(f);
      f.zelle = { x0: Math.min(z.x0 == null ? 1e9 : z.x0, l) - H * 0.9, x1: Math.min(Math.max(z.xe || 0, r) + H * 0.9, z.x1 == null ? 1e9 : z.x1 - H * 0.2), y0: z.y0 - H * 0.35, y1: z.y1 + H * 0.35 };
    }
    // Wo beginnt ein Tag? Die Grenze liegt dort, wo möglichst keine Uhrzeit in der Nähe ist
    const lage = felder.map(f => { let b = 1e9; for (let i = 0; i < 7; i++) { const e = (f.y - labelY(i)) / gap; if (Math.abs(e) < Math.abs(b)) b = e; } return b; });
    let anf = { q: -9, a: -0.5 };
    for (let a = -0.66; a <= -0.3; a += 0.02) { let q = 0.2; for (const l of lage) { const e = Math.abs(((l - a + 0.5) % 1 + 1) % 1 - 0.5); q = Math.min(q, e); } q -= Math.abs(a + 0.5) * 0.3; if (q > anf.q) anf = { q, a }; }
    for (const f of felder) { let t = 0; for (let i = 1; i < 7; i++) if (f.y >= labelY(i) + anf.a * gap) t = i; f.tag = t; }
    const out = Object.assign({ typ: 'wochen', schraeg: s, wochen: N, felder, summen: summen.map(l => l.map(w => dauern(w.t))), zeilen: [], tage: [], H, W }, planStart(W, jetzt));
    return wochenFertig(out);
  }

  // Aus den gelesenen Feldern die Tage bauen; wird nach dem Nachlesen noch einmal aufgerufen
  function wochenFertig(r) {
    for (const f of r.felder) feldPruefen(f);
    const gut = r.felder.filter(f => f.ok), ohnePause = gut.length > 0 && gut.every(f => f.pause === 0);
    for (const f of r.felder) {
      // Eine Seite fehlt, die Dauer ist aber bekannt: ausrechnen
      if (!f.ok && ohnePause && f.soll.length && !(f.von && f.bis)) { if (f.von) f.bis = alsZeit(min(f.von) + f.soll[0]); else if (f.bis) f.von = alsZeit(min(f.bis) - f.soll[0]); feldPruefen(f); }
      if (ohnePause && f.pause === '' && !f.soll.length) f.pause = 0;
    }
    r.tage = [];
    for (let w = 0; w < r.wochen; w++) for (let t = 0; t < 7; t++) {
      const l = r.felder.filter(f => f.woche === w && f.tag === t).sort((a, b) => a.y - b.y), da = l.filter(f => f.von && f.bis);
      const zweifel = l.some(f => !(f.von && f.bis) || (f.soll.length && !f.ok));
      r.tage.push({ woche: w, wt: t, eintrag: l.length ? { roh: l.map(f => f.roh).join(' '), dienste: da.map(f => ({ k: '', art: 'arbeit', von: f.von, bis: f.bis, pause: f.pause })), unklar: zweifel || undefined } : null });
    }
    // Wochensumme auf dem Plan als Gegenprobe
    r.summeFalsch = r.summen.map((s, w) => { if (!s.length) return false; const l = r.felder.filter(f => f.woche === w), n = l.reduce((q, f) => q + (spanne(f) || 0) - (+f.pause || 0), 0); return !s.some(o => o.some(x => Math.abs(x - n) <= 1)); });
    return r;
  }

  /* opt: { name, arten, jetzt, zeile (y-Mitte einer gewählten Zeile) }
     Ergebnis: { typ, j, m, monatSicher, tage:[{datum, d, eintrag, zelle}], zeilen:[{name,y}], brauchtZeile, band } */
  function erkenne(W, opt) {
    W = W.filter(w => w.t && w.t.trim()).map(w => Object.assign({}, w));
    const leer = { typ: null, tage: [], zeilen: [] };
    if (W.length < 3) return leer;
    const H = med(W.map(w => w.h)), A = anker(W), jetzt = opt.jetzt || new Date(), arten = opt.arten;
    wochentage = 0; const wp = wochenplan(W, H, jetzt); if (wp && (wp.wochen > 1 || spalte(A, H).length < 5)) return wp;
    const mj = monatJahr(W);
    const wtW = W.map(w => ({ w, wt: WT[clean(w.t)] })).filter(o => o.wt !== undefined);
    const R = reihe(A, H), S = spalte(A, H);
    const nR = R ? R.treffer.length : 0;

    // Weitere Reihen mit gleichem Abstand → Kalenderblatt
    let gitter = null;
    if (R && nR <= 7) {
      const rs = [R]; let B = A.filter(a => !R.treffer.includes(a));
      for (let k = 0; k < 6; k++) {
        const q = reihe(B, H); if (!q) break;
        B = B.filter(a => !q.treffer.includes(a));
        if (Math.abs(q.p / R.p - 1) < 0.2) rs.push(q);
      }
      const tg = new Set(rs.flatMap(r => r.treffer.map(t => t.d)));
      if (rs.length >= 3 && tg.size >= 14) gitter = rs;
    }

    let typ = gitter ? 'gitter' : nR >= 5 && nR >= S.length ? 'reihe' : S.length >= 3 ? 'liste' : nR >= 3 ? 'reihe' : null;
    if (!typ) return leer;

    // Monat bestimmen
    let { j, m } = mj; const paare = [];
    const Q = typ === 'liste' ? S : gitter ? gitter.flatMap(r => r.treffer) : R.treffer;
    for (const a of Q) {
      if (a.wt != null) { paare.push(a); continue; }
      const n = wtW.filter(o => typ === 'liste' ? Math.abs(o.w.y + o.w.h / 2 - a.y) < H * 0.7 && Math.abs(o.w.x + o.w.w / 2 - a.x) < H * 9
        : Math.abs(o.w.x + o.w.w / 2 - a.x) < R.p * 0.45 && Math.abs(o.w.y + o.w.h / 2 - a.y) < H * 4)
        .sort((u, v) => Math.abs(u.w.x + u.w.w / 2 - a.x) - Math.abs(v.w.x + v.w.w / 2 - a.x))[0];
      if (n) paare.push({ d: a.d, wt: n.wt });
    }
    let sicher = !!m;
    if (m && !j) { j = jetzt.getFullYear(); const dd = (m - 1 - jetzt.getMonth()); if (dd < -6) j++; else if (dd > 7) j--; }
    if (!m) { const r = raten(paare, jetzt); if (r) { j = r.j; m = r.m; sicher = true; } else { j = jetzt.getFullYear(); m = jetzt.getMonth() + 1; } }

    const out = { typ, j, m, monatSicher: sicher, tage: [], zeilen: [], H, W };
    const datum = (d, mo) => {
      let jj = j, mm = mo || m;
      if (mo && mo - m > 6) jj--; else if (mo && m - mo > 6) jj++;
      return iso(new Date(jj, mm - 1, d));
    };

    if (typ === 'liste') {
      // Schräg fotografierte Liste gerade rücken: Neigung suchen, bei der alle Wörter am besten auf den Tageszeilen liegen
      const g0 = med(S.slice(1).map((a, i) => a.y - S[i].y)), hm = Math.max(1, S[S.length - 1].y - S[0].y);
      const rest = W.filter(w => !S.some(a => a.w === w) && w.y > S[0].y - g0 * 1.5 && w.y < S[S.length - 1].y + g0 * 1.5);
      const neig = (s0, s1, y) => s0 + s1 * (y - S[0].y) / hm;
      let bn = { q: 1e9, s0: 0, s1: 0 };
      for (let i = -20; i <= 20; i++) for (let k = -4; k <= 4; k++) {
        const s0 = i * 0.003, s1 = k * 0.006; let q = (Math.abs(s0) + Math.abs(s1)) * 0.5;
        for (const w of rest) {
          const x = w.x + w.w / 2, y = w.y + w.h / 2; let r = 1e9;
          for (const a of S) { const e = Math.abs(y - neig(s0, s1, a.y) * (x - a.x) - a.y); if (e < r) r = e; }
          q += Math.min(r / g0, 0.5) / rest.length;
        }
        if (q < bn.q) bn = { q, s0, s1 };
      }
      if (rest.length > 5) for (const w of rest) w.y -= neig(bn.s0, bn.s1, w.y) * (w.x + w.w / 2 - S[0].x);
      out.neigung = bn;
      const n = S.length, gap = med(S.slice(1).map((a, i) => a.y - S[i].y));
      let mo = S[0].mo || m, vor = 0;
      const spalteX = med(S.map(a => a.w.x));
      // Namen über den Spalten: Tabelle mit Tagen links
      let x0 = -1, x1 = 1e9;
      const kopf = W.filter(w => w.y + w.h / 2 < S[0].y - H * 0.8 && w.y > S[0].y - Math.max(H * 5, gap * 2.5)), kt = kopf.map(w => w.t).join(' '), treff = opt.name && !/20[2-4]\d|plan/i.test(kt) ? nameFinden(kopf.filter(w => w.x > spalteX + H), opt.name) : null;
      if (treff) {
        const nb = kopf.filter(w => Math.abs(w.y - treff.w.y) < H && w.x > spalteX + H * 2 && !nameFinden([w], opt.name)).map(w => w.x + w.w / 2).sort((a, b) => a - b), cx = treff.w.x + treff.w.w / 2;
        const l = nb.filter(x => x < cx - H * 2).pop(), r = nb.find(x => x > cx + H * 2);
        if (l !== undefined || r !== undefined) { x0 = l !== undefined ? (l + cx) / 2 : cx - (r - cx) / 2; x1 = r !== undefined ? (r + cx) / 2 : cx + (cx - l) / 2; }
      }
      S.forEach((a, i) => {
        if (i && !a.mo && a.d < vor) mo = mo % 12 + 1;
        if (a.mo) mo = a.mo; vor = a.d;
        const y0 = i ? Math.max(a.y - gap * 0.5, (a.y + S[i - 1].y) / 2 - gap * 0.05) : a.y - Math.min(gap * 0.5, H * 1.6), y1 = i < n - 1 ? Math.min((a.y + S[i + 1].y) / 2, a.y + gap * 0.95) : a.y + Math.min(gap * 0.5, H * 2);
        let ws = richtig(W, Math.max(x0, a.w.x + a.w.w * 0.9), x1, y0, y1).filter(w => w !== a.w && Math.abs(w.y + w.h / 2 - a.y) < Math.max(gap * 0.6, H));
        // Wochentag direkt neben dem Datum weglassen
        ws.sort((u, v) => u.x - v.x);
        if (x0 < 0 && ws[0] && WT[clean(ws[0].t)] !== undefined && ws[0].x - a.w.x - a.w.w < H * 6) ws.shift();
        out.tage.push({ datum: datum(a.d, mo), d: a.d, eintrag: deute(lies(ws), arten, x0 < 0), zelle: { x0: Math.max(x0, a.w.x + a.w.w), x1: Math.min(x1, Math.max(...W.map(w => w.x + w.w))), y0, y1 } });
      });
      return out;
    }

    if (typ === 'gitter') {
      const rs = gitter.map(r => ({ r, y: med(r.treffer.map(t => t.y)) })).sort((a, b) => a.y - b.y);
      const p = med(rs.map(o => o.r.p)), gapY = med(rs.slice(1).map((o, i) => o.y - rs[i].y));
      const oben = wtW.filter(o => o.w.y < rs[0].y).map(o => o.w.x + o.w.w / 2);
      // Lage der Zahl in der Zelle aus den Wochentagen ableiten
      const alle = rs.flatMap(o => o.r.treffer), diff = oben.length >= 4 ? med(alle.map(a => oben.map(x => a.x - x).sort((u, v) => Math.abs(u) - Math.abs(v))[0])) : -p * 0.3;
      const seen = new Set();
      rs.forEach((o, k) => {
        const f = o.r.treffer[0];
        for (let c = -6; c <= 6; c++) {
          const d = f.d + c; if (d < 1 || d > dim(j, m) || seen.has(d)) continue;
          const t = o.r.treffer.find(a => a.d === d), x = t ? t.x : f.x + p * c;
          if (!t) { const dow = (new Date(j, m - 1, d).getDay() + 6) % 7, fd = (new Date(j, m - 1, f.d).getDay() + 6) % 7; if (dow - fd !== c) continue; }
          seen.add(d);
          const cx = x - diff, z = { x0: cx - p / 2, x1: cx + p / 2, y0: o.y - H * 0.8, y1: k < rs.length - 1 ? rs[k + 1].y - H * 0.8 : o.y + gapY - H * 0.8 };
          const ws = richtig(W, z.x0, z.x1, z.y0, z.y1).filter(w => !t || w !== t.w);
          out.tage.push({ datum: datum(d), d, eintrag: deute(lies(ws), arten), zelle: z });
        }
      });
      out.tage.sort((a, b) => a.datum < b.datum ? -1 : 1);
      return out;
    }

    // ----- Tabelle mit Tagen oben -----
    const T = R.treffer, posX = new Map(T.map(t => [t.d, t]));
    const mitte = d => {
      if (posX.has(d)) return posX.get(d).x;
      let l = null, r = null; for (const t of T) { if (t.d < d) l = t; else if (t.d > d && !r) r = t; }
      if (l && r) return l.x + (r.x - l.x) * (d - l.d) / (r.d - l.d);
      const k = T.length, n = Math.min(4, k - 1);
      return l ? l.x + (T[k - 1].x - T[k - 1 - n].x) / (T[k - 1].d - T[k - 1 - n].d) * (d - l.d) : r.x - (T[n].x - T[0].x) / (T[n].d - T[0].d) * (r.d - d);
    };
    const kopfY = x => { let b = T[0]; for (const t of T) if (Math.abs(t.x - x) < Math.abs(b.x - x)) b = t; return b.y + R.s * (x - b.x); };
    let von = T[0].d, bis = T[T.length - 1].d;
    const inKopf = d => { const x = mitte(d); return W.some(w => Math.abs(w.x + w.w / 2 - x) < R.p * 0.4 && Math.abs(w.y + w.h / 2 - kopfY(x)) < H * 0.9 && (/^\D?\d{1,2}\D?$/.test(w.t) || w.t.length <= 2)); };
    const mitDatum = T.some(t => t.mo);
    while (von > 1 - (mitDatum || nR <= 7 ? 6 : 0) && inKopf(von - 1)) von--;
    const ende = mitDatum || nR <= 7 ? 40 : dim(j, m);
    while (bis < ende && inKopf(bis + 1)) bis++;
    const breit = Math.max(...W.map(w => w.x + w.w)) + R.p * 0.6;
    if (nR >= 12 && !mitDatum) { while (von > 1 && mitte(von - 1) > R.p * 0.4) von--; while (bis < dim(j, m) && mitte(bis + 1) < breit) bis++; }
    if (nR > 7 && !mitDatum) bis = Math.min(bis, dim(j, m));

    // Namen links
    const links = mitte(von) - R.p * 0.55;
    const kopfLinks = kopfY(mitte(von));
    const nw = W.filter(w => w.x + w.w * 0.6 < links && w.y + w.h / 2 - R.s * (w.x - mitte(von)) > kopfLinks + H * 0.9 && /[a-zäöüß]{2,}/i.test(w.t) && WT[clean(w.t)] === undefined);
    const zl = [];
    for (const w of [...nw].sort((a, b) => a.y - b.y)) {
      const c = w.y + w.h / 2 - R.s * (w.x + w.w / 2 - mitte(von)), l = zl.find(z => Math.abs(z.y - c) < Math.max(H, w.h) * 0.6);
      if (l) { l.w.push(w); l.y = (l.y * (l.w.length - 1) + c) / l.w.length; } else zl.push({ y: c, w: [w] });
    }
    out.zeilen = zl.map(z => ({ y: z.y, name: z.w.sort((a, b) => a.x - b.x).map(w => w.t).join(' ') }));
    // Wochentage links und darunter nur Summenzeilen: ein Wochenplan, dessen Überschriften nicht lesbar waren
    if (wochentage >= 4 && out.zeilen.filter(z => KEINNAME.test(z.name)).length >= Math.max(2, out.zeilen.length / 2)) return Object.assign(leer, { wochenplan: true });
    let zy = null, hoehe = zl.length > 1 ? med(zl.slice(1).map((z, i) => z.y - zl[i].y)) : H * 3;
    if (opt.zeile != null) zy = opt.zeile;
    else if (opt.name && zl.length) { const t = nameFinden(nw, opt.name); if (t) zy = zl.find(z => z.w.includes(t.w)).y; }
    if (zy == null && zl.length > 1) { out.brauchtZeile = true; return out; }
    let b0, b1;
    if (zy != null && zl.length) {
      const i = zl.reduce((b, z, k) => Math.abs(z.y - zy) < Math.abs(zl[b].y - zy) ? k : b, 0);
      const o = i ? zl[i].y - zl[i - 1].y : hoehe, u = i < zl.length - 1 ? zl[i + 1].y - zl[i].y : hoehe;
      b0 = -Math.min(o, hoehe * 1.5) / 2; b1 = Math.min(u, hoehe * 1.5) / 2; zy = zl[i].y;
      out.zeile = zy; out.zeilenName = out.zeilen[i].name;
    } else {
      // Nur der eigene Plan: alles unter der Kopfzeile
      let y = kopfLinks + H * 0.7;
      const wz = wtW.filter(o => o.w.y > kopfLinks && o.w.y < kopfLinks + H * 3); if (wz.length > 2) y = med(wz.map(o => o.w.y + o.w.h)) + H * 0.1;
      zy = y; b0 = 0; b1 = Math.max(...W.map(w => w.y + w.h)) - y;
    }
    // Neigung der Zeile: Kopfneigung als Start, dann an den gefundenen Zelltexten nachführen
    let s = R.s; const mx = mitte(von);
    if (zl.length > 1) {
      // Alle Zeilen gemeinsam: Neigung ändert sich bei schrägen Fotos gleichmäßig von oben nach unten
      const an = zl.map(l => ({ x: l.w.reduce((q, w) => q + w.x + w.w / 2, 0) / l.w.length, y: l.w.reduce((q, w) => q + w.y + w.h / 2, 0) / l.w.length }));
      const y0 = an[0].y, hm = Math.max(1, an[an.length - 1].y - y0), nl = (s0, s1, y) => s0 + s1 * (y - y0) / hm;
      const pt = W.filter(w => w.x + w.w / 2 > links && w.y + w.h / 2 > kopfY(w.x + w.w / 2) + H * 1.2).map(w => ({ x: w.x + w.w / 2, y: w.y + w.h / 2, g: Math.min(4, Math.max(1, w.w / R.p)) }));
      const gs = pt.reduce((q, w) => q + w.g, 0);
      let bn = { q: 1e9, s0: R.s, s1: 0 };
      const probe = (c0, c1, d0, d1, n) => {
        for (let i = -n; i <= n; i++) for (let k = -n; k <= n; k++) {
          const s0 = c0 + i * d0, s1 = c1 + k * d1; let q = (Math.abs(s0 - R.s) + Math.abs(s1)) * 0.6;
          for (const w of pt) { let r = 1e9; for (const a of an) { const e = Math.abs(a.y + nl(s0, s1, a.y) * (w.x - a.x) - w.y); if (e < r) r = e; } q += Math.min(r / hoehe, 0.5) * w.g / gs; }
          if (q < bn.q) bn = { q, s0, s1 };
        }
      };
      if (pt.length > 4) { probe(R.s, 0, 0.003, 0.006, 8); probe(bn.s0, bn.s1, 0.0008, 0.0015, 4); }
      const e = an[zl.reduce((b, z, k) => Math.abs(z.y - zy) < Math.abs(zl[b].y - zy) ? k : b, 0)];
      s = nl(bn.s0, bn.s1, e.y); zy = e.y + s * (mx - e.x); out.guete = bn.q;
    }
    // Spalten laufen auf schrägen Fotos nach unten schief: Neigung aus allen Feldern bestimmen
    let versatz = () => 0;
    {
      const pt = [], u = x => (x - mitte(von)) / Math.max(1, mitte(bis) - mitte(von)) - 0.5;
      for (const w of W) {
        const x = w.x + w.w / 2, dy = w.y + w.h / 2 - kopfY(x); if (x < links - R.p || dy < H * 1.6) continue;
        const t = w.t.replace(/\s/g, '');
        if (w.w < R.p * 1.2) pt.push({ x, dy }); else if (!/\d[:.]\d/.test(t) && t.length > 1 && t.length <= Math.round(w.w / R.p) + 1) { const q = Math.min(H * 0.35, w.w / 4); pt.push({ x: w.x + q, dy: dy - s * (w.w / 2 - q) }, { x: w.x + w.w - q, dy: dy + s * (w.w / 2 - q) }); }
      }
      const xs = []; for (let d = von - 1; d <= bis + 1; d++) xs.push(mitte(d));
      let bn = { q: 1e9, a: 0, b: 0 };
      const probe = (a0, b0, st, n) => {
        for (let i = -n; i <= n; i++) for (let k = -n; k <= n; k++) {
          const a = a0 + i * st, b = b0 + k * st; let q = Math.abs(a + R.s) * 0.15 + Math.abs(b) * 0.1;
          for (const w of pt) { const X = w.x - (a + b * u(w.x)) * w.dy; let r = R.p / 2; for (const c of xs) { const e = Math.abs(X - c); if (e < r) r = e; } q += r / R.p / pt.length; }
          if (q < bn.q) bn = { q, a, b };
        }
      };
      if (pt.length > 7) { probe(-R.s, 0, 0.03, 12); probe(bn.a, bn.b, 0.008, 4); versatz = (x, y) => (bn.a + bn.b * u(x)) * Math.max(0, y - kopfY(x)); }
    }
    // Zusammengezogene Wörter auf Spalten verteilen
    const Z = [];
    for (const w of W) {
      const cx = w.x + w.w / 2, dy = w.y + w.h / 2 - zy - s * (cx - mx);
      if (dy < b0 || dy >= b1 || w.x + w.w < links - R.p || (zl.length && zl.some(l => l.w.includes(w)))) continue;
      const t = w.t.replace(/\s/g, '');
      if (w.w > R.p * 1.3 && t.length > 1 && !/\d[:.]\d/.test(t) && t.length <= w.w / R.p * 3.2) {
        // Jedes Zeichen seiner Spalte zuordnen, damit „FBF1“ zu FB und F1 wird
        const q = Math.min(H * 0.35, w.w / t.length / 2), g = new Map();
        for (let i = 0; i < t.length; i++) {
          const x = w.x + q + (w.w - 2 * q) * i / (t.length - 1), y = zy + s * (x - mx); let bd = von, be = 1e9;
          for (let d = von; d <= bis; d++) { const c = mitte(d), e = Math.abs(c + versatz(c, y) - x); if (e < be) { be = e; bd = d; } }
          const o = g.get(bd); if (o) { o.t += t[i]; o.w = x + q - o.x; } else g.set(bd, { t: t[i], x: x - q, y: y - w.h / 2 + dy, w: 2 * q, h: w.h });
        }
        Z.push(...g.values());
      }
      else Z.push(w);
    }
    const mo0 = T.find(t => t.mo);
    const basisM = mo0 ? mo0.mo : m;
    for (let d = von; d <= bis; d++) {
      const ort = q => { const x = mitte(q); return x + versatz(x, zy + s * (x - mx) + (zl.length ? 0 : H * 1.5)); };
      const cx = ort(d), p0 = (cx - ort(d - 1)) / 2, p1 = (ort(d + 1) - cx) / 2, cy = zy + s * (cx - mx);
      const z = { x0: cx - p0, x1: cx + p1, y0: cy + b0, y1: cy + b1 };
      let ws = Z.filter(w => { const c = w.x + w.w / 2; return c >= z.x0 && c < z.x1; });
      // Ragt ein Feld der Nachbarzeile herein, zählt nur das mittlere
      if (zl.length > 1 && ws.length > 1) {
        const ab = w => Math.abs(w.y + w.h / 2 - cy), ys = ws.map(w => w.y + w.h / 2);
        if (Math.max(...ys) - Math.min(...ys) > hoehe * 0.55) { const n = ws.reduce((a, b) => ab(b) < ab(a) ? b : a); ws = ws.filter(w => Math.abs(w.y - n.y) < hoehe * 0.4); }
      }
      out.tage.push({ datum: datum(d, basisM), d, eintrag: deute(lies(ws), arten), zelle: z, kopf: { x: mitte(d), y: kopfY(mitte(d)) } });
    }
    return out;
  }

  function nameFinden(ws, name) {
    const teile = name.toLowerCase().split(/[\s,.]+/).map(clean).filter(x => x.length > 1);
    let best = null;
    for (const w of ws) for (const roh of w.t.split(/[,.]/)) {
      const c = clean(roh); if (c.length < 2) continue;
      for (const n of teile) {
        const q = dist(c, n) / Math.max(n.length, c.length);
        if (q > 0.26) continue;
        // Weitere Namensteile in derselben Zeile zählen mit
        const mehr = teile.filter(o => o !== n && ws.some(v => Math.abs(v.y - w.y) < w.h * 1.3 && clean(v.t).split(' ').some(k => k === o || (k.length > 3 && dist(k, o) <= 1)))).length;
        const p = mehr - q + n.length * 0.01;
        if (!best || p > best.p) best = { p, w };
      }
    }
    return best;
  }

  g.Plan = { erkenne, deute, zeiten, feldZeit, feldPruefen, wochenFertig };
})(typeof window !== 'undefined' ? window : this);
