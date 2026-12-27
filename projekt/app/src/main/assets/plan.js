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

  /* opt: { name, arten, jetzt, zeile (y-Mitte einer gewählten Zeile) }
     Ergebnis: { typ, j, m, monatSicher, tage:[{datum, d, eintrag, zelle}], zeilen:[{name,y}], brauchtZeile, band } */
  function erkenne(W, opt) {
    W = W.filter(w => w.t && w.t.trim()).map(w => Object.assign({}, w));
    const leer = { typ: null, tage: [], zeilen: [] };
    if (W.length < 3) return leer;
    const H = med(W.map(w => w.h)), A = anker(W), jetzt = opt.jetzt || new Date(), arten = opt.arten;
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

  g.Plan = { erkenne, deute, zeiten };
})(typeof window !== 'undefined' ? window : this);
