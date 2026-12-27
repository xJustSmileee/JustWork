'use strict';
// Liest Angaben aus einer Lohnabrechnung. Eingabe: erkannte Wörter mit Position. Unsicheres wird weggelassen.
(g => {
  const norm = s => String(s).toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[^a-z0-9]/g, '');
  const geld = s => { const m = /^(\d{1,3}(?:[.\s]\d{3})*|\d+),(\d{2,4})[-€]?$/.exec(s); if (m) return +(m[1].replace(/[.\s]/g, '') + '.' + m[2]); return /^(\d{1,3}\.\d{3}|\d{1,5})\.\d{2}$/.test(s) ? +s.replace(/\.(?=.*\.)/g, '') : null; };
  // Bezeichnungen vergleichen: i, l und 1 gelten als gleich, bei langen Wörtern ist ein Lesefehler erlaubt, * steht für beliebige Endung
  const gl = s => s.replace(/[l1]/g, 'i');
  const hat = (z, re) => new RegExp(gl(re.source)).test(gl(z.n));
  const nah = (a, b) => { if (Math.abs(a.length - b.length) > 1) return false; let i = 0, j = 0, f = 0; while (i < a.length && j < b.length) { if (a[i] === b[j]) { i++; j++; } else { if (++f > 1) return false; if (a.length > b.length) i++; else if (a.length < b.length) j++; else { i++; j++; } } } return f + a.length - i + b.length - j <= 1; };
  const passt = (t, liste) => { t = gl(t); return liste.split(' ').some(l => { const s = l.endsWith('*'); l = gl(s ? l.slice(0, -1) : l); return s ? t.startsWith(l) : t === l || (l.length > 8 && nah(t, l)); }); };
  const klasse = t => { if (/^[Il|1]{2,3}$/.test(t)) return t.length; const m = /^([1-6])(?:[\/F].*)?$/.exec(t); return m ? +m[1] : ROEM[t] || null; };
  const konf = t => /^(rk|ev|ak|lt|rf|fr|fa|fb|fg|fm|fs|ib|il|is|iw|jd|jh)$/i.test(t) ? true : /^([-–—]+|vd|ohne|keine?|nein)$/i.test(t) ? false : null;
  const frei = t => { const m = /^(\d)(?:[.,]([05])0?)?$/.exec(t); return m ? +m[1] + (m[2] === '5' ? 0.5 : 0) : null; };
  const ROEM = { I: 1, l: 1, '|': 1, II: 2, III: 3, IV: 4, V: 5, VI: 6 };
  const KURZ = { TK: 'Techniker Krankenkasse (TK)', SBK: 'SBK', KKH: 'KKH', HEK: 'HEK', hkk: 'hkk', HKK: 'hkk', DAK: 'DAK-Gesundheit', BARMER: 'BARMER', Barmer: 'BARMER', VIACTIV: 'VIACTIV' };
  const LANG = { technikerkrankenkasse: KURZ.TK, dietechniker: KURZ.TK, siemensbetriebskrankenkasse: 'SBK', kaufmaennischekrankenkasse: 'KKH', hanseatischekrankenkasse: 'HEK', handelskrankenkasse: 'hkk', dakgesundheit: 'DAK-Gesundheit', bergischekrankenkasse: 'BERGISCHE', mkkmeinekrankenkasse: 'mkk – meine krankenkasse', ikkdieinnovationskasse: 'IKK – Die Innovationskasse' };

  function lies(W, kassen, jahr) {
    W = W.filter(w => w.t && w.w > 0).map(w => ({ t: w.t.trim(), x0: w.x, x1: w.x + w.w, m: w.y + w.h / 2, h: w.h })); if (W.length < 8) return {};
    const H = W.map(w => w.h).sort((a, b) => a - b)[W.length >> 1];
    // Schräg fotografiert: Neigung aus benachbarten Wörtern bestimmen und herausrechnen
    // (erst mit nahen, dann genauer mit weit entfernten Nachbarn)
    let s = 0;
    for (const weit of [3, 25]) {
      const st = [];
      for (const a of W) { let n = null; for (const b of W) if (b.x0 >= a.x1 && b.x0 - a.x1 < weit * H && Math.abs(b.m - a.m) < 0.6 * H && (!n || b.x0 < n.x0)) n = b; if (n) st.push((n.m - a.m) / ((n.x0 + n.x1 - a.x0 - a.x1) / 2)); }
      const d = st.length > 2 ? st.sort((a, b) => a - b)[st.length >> 1] : 0; s += d; for (const w of W) w.m -= d * (w.x0 + w.x1) / 2;
    }
    const Z = []; for (const w of W.slice().sort((a, b) => a.m - b.m)) { const z = Z[Z.length - 1]; if (z && w.m - z.m < 0.55 * H) { z.w.push(w); z.m = z.w.reduce((q, y) => q + y.m, 0) / z.w.length; } else Z.push({ m: w.m, w: [w] }); }
    for (const z of Z) { z.w.sort((a, b) => a.x0 - b.x0); z.roh = z.w.map(w => w.t).join(' '); z.n = norm(z.roh); }

    // Wert zu einer Bezeichnung: direkt rechts daneben oder in der Spalte darunter
    const paar = (w, f) => { const n = W.filter(q => q.x0 > w.x0 && q.x0 - w.x1 < 1.2 * H && Math.abs(q.m - w.m) < 0.5 * H).sort((p, q) => p.x0 - q.x0)[0]; return n ? f(w.t.replace(/[.,]$/, '') + '.' + n.t.replace(/^[.,]/, '')) : null; };
    const offen = {};
    function wert(re, f, key) {
      for (const z of Z) for (let i = 0; i < z.w.length; i++) for (let n = 3; n > 0; n--) {
        const t = z.w.slice(i, i + n); if (t.length < n || t.some((w, k) => k && w.x0 - t[k - 1].x1 > 1.2 * H) || !passt(norm(t.map(w => w.t).join('')), re)) continue;
        const a = t[0], e = t[n - 1], teil = e.t.split(':')[1]; if (teil) { const v = f(teil); if (v != null) return v; }
        const r = z.w.slice(i + n).find(w => !/^[:.|]+$/.test(w.t)); if (r && r.x0 - e.x1 < 12 * H) { const v = f(r.t) ?? paar(r, f); if (v != null) return v; }
        const u = W.filter(w => w.m - z.m > 0.6 * H && w.m - z.m < 3.6 * H && w.x1 > a.x0 - 0.8 * H && w.x0 < e.x1 + 0.8 * H).sort((p, q) => Math.round((p.m - q.m) / (0.6 * H)) || Math.abs(p.x0 + p.x1 - a.x0 - e.x1) - Math.abs(q.x0 + q.x1 - a.x0 - e.x1));
        const y = u.length && u[0].m; for (const w of u) { if (w.m - y > 0.6 * H) break; const v = f(w.t) ?? paar(w, f); if (v != null) return v; }
        // Wert fehlt: Stelle merken, sie wird vergrößert noch einmal gelesen
        if (key && !offen[key]) { const y = w => w.m + s * (w.x0 + w.x1) / 2, q = z.w[i + n]; offen[key] = [{ x0: e.x1 + 0.35 * H, x1: Math.min(q ? q.x0 - 0.3 * H : 1e9, e.x1 + 16 * H), y0: y(e) - 0.95 * H, y1: y(e) + 0.95 * H }, { x0: a.x0 - 0.4 * H, x1: Math.min(q ? q.x0 - 0.2 * H : 1e9, Math.max(e.x1, a.x0 + 4 * H)), y0: y(a) + 0.65 * H, y1: y(a) + 2.7 * H }].filter((c, k) => k ? !u.some(w => w.t.length > 3 && w.m - z.m < 2.7 * H) : !(r && r.t.length > 3 && r.x0 < c.x0 + H)); }
      }
      return null;
    }
    const o = {}, nimm = (k, v) => { if (v != null) o[k] = v; };
    nimm('stkl', wert('steuerklasse steuerkl stklasse stkl stk lohnsteuerklasse lstkl steuerklassefaktor stklfaktor', klasse, 'stkl'));
    if (o.stkl === 4) nimm('faktor', wert('faktor', t => /^0[.,]\d{3}$/.test(t) ? +t.replace(',', '.') : null));
    nimm('kfb', wert('kinderfreib* kinderfrb* kifrb* kifreib* kfb zkf', frei, 'kfb'));
    nimm('kirche', wert('konfession* konf konfess religion kirchensteuermerkmal kistmerkmal', konf, 'kirche'));
    if (o.kirche == null && Z.some(z => hat(z, /kirchensteuer|kist/) && !hat(z, /merkmal/) && z.w.some(w => geld(w.t) > 0))) o.kirche = true;
    nimm('geburtsjahr', wert('geburtsdatum geburtsdat gebdatum gebdat geburtstag geboren geborenam', t => { const m = /^\d{1,2}[.,\/]\d{1,2}[.,\/]?(\d{4}|\d{2})$/.exec(t) || /^\d{4}(\d{2})$/.exec(t); if (!m) return null; let j = +m[1]; if (j < 100) j += j > jahr % 100 - 13 ? 1900 : 2000; return j > 1930 && j < jahr - 13 ? j : null; }));
    nimm('wochenStd', wert('wochenstunden wochenarbeitszeit woechentlichearbeitszeit stundenprowoche stdwoche wochenstd arbeitszeitwoche', t => { const v = +t.replace(',', '.'); return v >= 3 && v <= 60 ? v : null; }));
    nimm('freibetrag', wert('steuerfreibetragmtl steuerfreibetragmonatlich freibetragmtl freibetragmonatlich stfreibmtl freibmtl steuerfreibetrag', t => geld(t) || null));
    nimm('art', wert('personengruppe persgruppe persgr pgrs pgr personengruppenschluessel', t => ({ 101: 'normal', 102: 'azubi', 121: 'azubi', 109: 'mini', 106: 'student' })[t] || null));

    // Krankenkasse: längster passender Name gewinnt
    let best = '';
    for (const z of Z) {
      for (const [k] of kassen) { const n = norm(k.replace(/\(.*\)/, '')); if (n.length > 5 && n !== 'bergische' && n.length > best.length && gl(z.n).includes(gl(n))) { best = n; o.kasse = k; } }
      for (const n in LANG) if (n.length > best.length && gl(z.n).includes(gl(n))) { best = n; o.kasse = LANG[n]; }
      for (const w of z.w) { const k = KURZ[w.t.replace(/[.,:]/g, '')]; if (k && best.length < 3) { best = 'xxx'; o.kasse = k; } }
    }

    // Lohnzeilen: Stunden × Satz = Betrag, sonst fester Monatsbetrag
    let sl = null, mg = null;
    for (const z of Z) {
      const zahlen = z.w.map(w => geld(w.t)).filter(v => v > 0), zu = hat(z, /zuschl|zuschlag|zulage|\bsfn/);
      if (zu || hat(z, /arbeit/)) {
        const p = /(\d{2,3})(?:,\d+)?\s*%/.exec(z.roh), art = hat(z, /nacht/) ? 'nacht' : hat(z, /sonntag/) ? 'sonntag' : hat(z, /feiertag/) ? 'feiertag' : hat(z, /samstag/) ? 'samstag' : null;
        if (p && art && +p[1] >= 5 && +p[1] <= 175) { o.zuschlag = o.zuschlag || {}; o.zuschlag[art] = Math.min(+p[1], o.zuschlag[art] || 999); }
      }
      if (zu || hat(z, /ueberst|mehrarb|urlaub|krank|feiertag|nacht|sonntag|samstag|netto|gesamt|steuer|brutto(?!gehalt|lohn)|auszahl|weihnacht|einmal|vorschuss|fortzahl/)) continue;
      if (hat(z, /stundenlohn|stdlohn|grundlohn|zeitlohn|normalstund|lohnstd|lohnstunden|arbeitsstunden|stundenverguetung|lohn/)) for (let i = 0; i < zahlen.length - 2; i++) { const [a, b, c] = zahlen.slice(i, i + 3); if (b >= 8 && b <= 150 && a <= 320 && Math.abs(a * b - c) < 0.03 + c * 0.0005 && (!sl || c > sl.c)) sl = { v: b, c }; }
      if (hat(z, /gehalt|monatslohn|festlohn|grundverguetung|tabellenentgelt|grundentgelt|ausbildungsverguetung|monatsentgelt/)) { const v = zahlen.find(q => q >= 200 && q < 30000); if (v && (!mg || v > mg)) mg = v; }
      if (hat(z, /ausbildungsverguetung/) && !o.art) o.art = 'azubi';
    }
    if (!sl) { const v = wert('stundenlohn stdlohn stundensatz stundenlohnbrutto lohnprostunde', t => { const q = geld(t); return q >= 8 && q <= 150 ? q : null; }); if (v) sl = { v, c: mg ? 0 : 1 }; }
    if (sl && (!mg || sl.c > mg)) { o.lohnart = 'stunde'; o.stundenlohn = Math.round(sl.v * 100) / 100; } else if (mg) { o.lohnart = 'fest'; o.gehalt = mg; }
    Object.defineProperty(o, 'offen', { value: offen }); Object.defineProperty(o, 'H', { value: H });
    return o;
  }
  g.Zettel = { lies, deute: { stkl: klasse, kfb: frei, kirche: konf } };
})(window);
