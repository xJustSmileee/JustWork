// Lohn-Rechnung: Stunden, Zuschläge, Sozialabgaben, Lohnsteuer. Alle Beträge in Euro, gerundet auf Cent.
(function (g) {
  'use strict';
  const r2 = x => Math.round((x + Number.EPSILON) * 100 + 1e-7) / 100;
  const ab = (x, n) => { const p = Math.pow(10, n || 0); return Math.floor(x * p + 1e-6) / p; };
  const auf = x => Math.ceil(x - 1e-6);

  // Sozialversicherung je Jahr
  const SV = {
    2026: { bbgKv: 5812.5, bbgRv: 8450, kv: 14.6, rv: 18.6, av: 2.6, pv: 3.6, kinderlos: 0.6, mini: 603, midi: 2000, f: 0.6619, schnitt: 2.9 },
    2027: { bbgKv: 6375, bbgRv: 8850, kv: 14.6, rv: 18.6, av: 2.6, pv: 3.6, kinderlos: 0.9, mini: 633, midi: 2000, f: 0.7683, schnitt: 2.9 }
  };
  const svJahr = j => SV[j] || (j < 2026 ? SV[2026] : SV[2027]);

  // [Name, 2026, 2027] Zusatzbeitrag in Prozent, Stand 22.12.2026
  const KASSEN = [
    ['AOK Baden-Württemberg', 2.99, 2.99], ['AOK Bayern', 2.69, 2.69], ['AOK Bremen/Bremerhaven', 3.29, 3.29], ['AOK Hessen', 2.98, 3.18],
    ['AOK Niedersachsen', 2.98, 2.79], ['AOK Nordost', 3.5, 3.5], ['AOK NordWest', 2.99, 2.99], ['AOK PLUS', 3.1, 3.38],
    ['AOK Rheinland-Pfalz/Saarland', 2.47, 2.68], ['AOK Rheinland/Hamburg', 3.29, 3.29], ['AOK Sachsen-Anhalt', 2.89, 2.89],
    ['Audi BKK', 2.6, 2.6], ['BAHN-BKK', 3.65, 3.1], ['BARMER', 3.29, 3.29], ['BERGISCHE', 3.79, 3.79], ['Bertelsmann BKK', 3.2, 3.2],
    ['BIG direkt gesund', 3.69, 3.39], ['BKK 24', 4.39, 3.84], ['BKK Akzo Nobel Bayern', 3.39, 3.39], ['BKK Diakonie', 3.8, 3.8],
    ['BKK DürkoppAdler', 3.88, 3.88], ['BKK EUREGIO', 3.39, 3.39], ['BKK Faber-Castell & Partner', 2.48, 2.78], ['BKK firmus', 2.18, 2.48],
    ['BKK Freudenberg', 2.99, 2.99], ['BKK Gildemeister Seidensticker', 3.4, 3.4], ['BKK Herkules', 3.48, 3.48], ['BKK Linde', 2.99, 2.99],
    ['BKK Melitta HMR', 3.9, 3.6], ['BKK PFAFF', 2.78, 2.78], ['BKK ProVita', 3.79, 3.79], ['BKK Public', 2.5, 2.8], ['BKK VDN', 3.19, 3.59],
    ['BKK VerbundPlus', 3.89, 3.59], ['BKK Wirtschaft & Finanzen', 3.99, 3.99], ['Bosch BKK', 3.18, 3.18], ['Continentale BKK', 3.33, 3.33],
    ['DAK-Gesundheit', 3.2, 3.2], ['Debeka BKK', 3.25, 3.25], ['energie-BKK', 3.98, 3.64], ['Heimat Krankenkasse', 3.9, 3.9], ['HEK', 2.89, 2.89],
    ['hkk', 2.59, 2.59], ['IKK – Die Innovationskasse', 4.3, 4.3], ['IKK classic', 3.85, 3.85], ['IKK gesund plus', 3.39, 3.39],
    ['IKK Südwest', 3.87, 3.87], ['KKH', 3.78, 3.78], ['Knappschaft', 4.3, 3.5], ['mhplus BKK', 3.86, 3.54], ['mkk – meine krankenkasse', 3.5, 3.5],
    ['Mobil Krankenkasse', 3.89, 3.69], ['Novitas BKK', 3.6, 3.6], ['pronova BKK', 3.7, 3.6], ['R+V BKK', 3.49, 3.49], ['Salus BKK', 3.29, 3.29],
    ['SBK', 3.8, 3.29], ['Techniker Krankenkasse (TK)', 2.69, 2.69], ['TUI BKK', 2.5, 2.7], ['VIACTIV', 4.19, 3.89], ['vivida bkk', 3.79, 3.59]
  ];

  const LAENDER = { BW: 'Baden-Württemberg', BY: 'Bayern', BE: 'Berlin', BB: 'Brandenburg', HB: 'Bremen', HH: 'Hamburg', HE: 'Hessen', MV: 'Mecklenburg-Vorpommern', NI: 'Niedersachsen', NW: 'Nordrhein-Westfalen', RP: 'Rheinland-Pfalz', SL: 'Saarland', SN: 'Sachsen', ST: 'Sachsen-Anhalt', SH: 'Schleswig-Holstein', TH: 'Thüringen' };

  const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const cache = {};
  function feiertage(j, land) {
    const key = j + land;
    if (cache[key]) return cache[key];
    const a = j % 19, b = Math.floor(j / 100), c = j % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25),
      gg = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - gg + 15) % 30, i = Math.floor(c / 4), k = c % 4,
      l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), n = h + l - 7 * m + 114;
    const o = {}, os = [Math.floor(n / 31) - 1, n % 31 + 1];
    const rel = (t, name) => { o[iso(new Date(j, os[0], os[1] + t))] = name; };
    const fix = (mo, t, name) => { o[iso(new Date(j, mo - 1, t))] = name; };
    const in_ = s => s.split(' ').includes(land);
    fix(1, 1, 'Neujahr'); rel(-2, 'Karfreitag'); rel(1, 'Ostermontag'); fix(5, 1, 'Tag der Arbeit'); rel(39, 'Christi Himmelfahrt');
    rel(50, 'Pfingstmontag'); fix(10, 3, 'Tag der Deutschen Einheit'); fix(12, 25, '1. Weihnachtstag'); fix(12, 26, '2. Weihnachtstag');
    if (in_('BW BY ST')) fix(1, 6, 'Heilige Drei Könige');
    if (in_('BE MV')) fix(3, 8, 'Frauentag');
    if (in_('BB')) { rel(0, 'Ostersonntag'); rel(49, 'Pfingstsonntag'); }
    if (in_('BW BY HE NW RP SL')) rel(60, 'Fronleichnam');
    if (in_('SL')) fix(8, 15, 'Mariä Himmelfahrt');
    if (in_('TH')) fix(9, 20, 'Weltkindertag');
    if (in_('BB HB HH MV NI SN ST SH TH')) fix(10, 31, 'Reformationstag');
    if (in_('BW BY NW RP SL')) fix(11, 1, 'Allerheiligen');
    if (in_('SN')) { const t = new Date(j, 10, 22); while (t.getDay() !== 3) t.setDate(t.getDate() - 1); o[iso(t)] = 'Buß- und Bettag'; }
    return cache[key] = o;
  }

  const min = s => { const p = s.split(':'); return +p[0] * 60 + +p[1]; };
  const autoPause = brutto => brutto > 540 ? 45 : brutto > 360 ? 30 : 0;

  // Netto-Arbeitszeit eines Dienstes in Minuten
  function dauer(d) {
    let l = min(d.bis) - min(d.von);
    if (l <= 0) l += 1440;
    const p = Math.min(l, d.pause === '' || d.pause == null ? autoPause(l) : +d.pause);
    return { brutto: l, pause: p, netto: l - p };
  }

  // Minutengenaue Zuschläge. Gibt Betrag gesamt, steuerfrei und beitragsfrei zurück.
  function zuschlaege(tag, d, z, lohn, land) {
    const { brutto, pause } = dauer(d), s = min(d.von), p0 = Math.floor((brutto - pause) / 2);
    const basis = new Date(tag + 'T12:00:00'), tage = [0, 1, 2].map(i => {
      const t = new Date(basis); t.setDate(t.getDate() + i);
      return { iso: iso(t), wt: t.getDay(), ft: !!feiertage(t.getFullYear(), land)[iso(t)], md: (t.getMonth() + 1) * 100 + t.getDate() };
    });
    const nv = min(z.nachtVon), nb = min(z.nachtBis);
    const r = { nacht: 0, sonntag: 0, feiertag: 0, samstag: 0, fest: 0, summe: 0, stfrei: 0, svfrei: 0, minNacht: 0, minSonn: 0, minFeier: 0 };
    for (let i = 0; i < brutto; i++) {
      if (i >= p0 && i < p0 + pause) continue;
      const abs = s + i, t = tage[Math.floor(abs / 1440)], m = abs % 1440;
      const nacht = nv > nb ? (m >= nv || m < nb) : (m >= nv && m < nb);
      let frei = 0;
      const add = (art, pct, grenze) => { if (pct > 0) { r[art] += pct; r.summe += pct; frei += Math.min(pct, grenze); } };
      if (nacht) {
        r.minNacht++;
        const g40 = m < 240 && abs >= 1440;
        add('nacht', z.nacht, g40 ? 40 : (m >= 1200 || m < 360) ? 25 : 0);
      }
      const hoch = t.md === 1225 || t.md === 1226 || t.md === 501, ha = t.md === 1224 && m >= 840, si = t.md === 1231 && m >= 840;
      if (t.ft) { r.minFeier++; add('feiertag', z.feiertag, hoch ? 150 : 125); }
      else if ((ha || si) && z.fest > 0) add('fest', z.fest, ha ? 150 : 125);
      else if (t.wt === 0) { r.minSonn++; add('sonntag', z.sonntag, 50); }
      else if (t.wt === 6) add('samstag', z.samstag, 0);
      r.stfrei += frei * Math.min(lohn, 50); r.svfrei += frei * Math.min(lohn, 25);
    }
    for (const k of ['nacht', 'sonntag', 'feiertag', 'samstag', 'fest', 'summe']) r[k] = r[k] * lohn / 6000;
    r.stfrei /= 6000; r.svfrei /= 6000;
    return r;
  }

  // Lohnsteuer nach amtlichem Programmablaufplan 2026 (gilt laut BMF vom 4.12.2026 vorerst auch für 2027)
  function lohnsteuer(p) {
    const GFB = 12348, k = p.stkl;
    const tarif = x => {
      if (x < GFB + 1) return 0;
      if (x < 17800) { const y = ab((x - GFB) / 10000, 6); return ab((y * 914.51 + 1400) * y); }
      if (x < 69879) { const y = ab((x - 17799) / 10000, 6); return ab((y * 173.1 + 2397) * y + 1034.87); }
      if (x < 277826) return ab(x * 0.42 - 11135.63);
      return ab(x * 0.45 - 19470.38);
    };
    const up56 = zx => Math.max(ab(zx * 0.14), (tarif(ab(zx * 1.25)) - tarif(ab(zx * 0.75))) * 2);
    const st56 = x => {
      const W1 = 14071, W2 = 34939, W3 = 222260;
      if (x > W2) {
        const s = up56(W2);
        return x > W3 ? ab(ab(s + (W3 - W2) * 0.42) + (x - W3) * 0.45) : ab(s + (x - W2) * 0.42);
      }
      const v = up56(x);
      return x > W1 ? Math.min(v, ab(up56(W1) + (x - W1) * 0.42)) : v;
    };
    const jahr = ab(p.brutto * 12, 2), zre4 = Math.max(0, jahr - (p.freibetrag || 0) * 12);
    const rvB = Math.min(jahr, 101400), kvB = Math.min(jahr, 69750);
    const vspr = p.ohneRv ? 0 : ab(rvB * 0.093, 2);
    let kvpv;
    if (p.pkv) kvpv = k === 6 ? 0 : Math.max(0, ab(p.pkvBeitrag * 12, 2) - ab(p.pkvZuschuss * 12, 2));
    else {
      let pv = p.sachsen ? 0.023 : 0.018;
      pv = p.kinderlos ? pv + 0.006 : pv - p.pvAbschlag * 0.0025;
      kvpv = ab(kvB * (p.zusatz / 200 + 0.07 + pv), 2);
    }
    let vsp = auf(kvpv + vspr);
    if (!p.ohneAv && k !== 6) vsp = Math.max(vsp, auf(vspr + Math.min(1900, ab(ab(rvB * 0.013, 2) + kvpv, 2))));
    const anp = k < 6 ? Math.min(1230, auf(zre4)) : 0;
    const fb = (k === 2 ? 4260 : 0) + anp + (k < 6 ? 36 : 0), split = k === 3 ? 2 : 1;
    const steuer = extra => {
      const zve = zre4 - fb - extra - vsp, x = zve < 1 ? 0 : ab(zve / split);
      return ab((k < 5 ? tarif(x) * split : st56(x)) * (k === 4 && p.faktor > 0 && p.faktor < 1 ? p.faktor : 1));
    };
    const lst = steuer(0), kfb = p.kfb > 0 && k < 5 ? ab(p.kfb * (k === 4 ? 4878 : 9756)) : 0;
    const bmg = kfb ? steuer(kfb) : lst, frei = 20350 * split;
    const soli = bmg > frei ? Math.min(ab(bmg * 0.055, 2), ab((bmg - frei) * 0.119, 2)) : 0;
    const ki = ab(bmg / 12, 2);
    return { lst: ab(lst / 12, 2), soli: ab(soli / 12, 2), kist: p.kirche ? ab(ki * p.kirche / 100, 2) : 0 };
  }

  // e = Einstellungen, tage = { 'JJJJ-MM-TT': [Dienst, …] }, m = 1–12
  function monat(e, tage, j, m) {
    const pre = j + '-' + String(m).padStart(2, '0') + '-';
    const fest = e.lohnart === 'fest';
    const tagStd = e.tagStd > 0 ? e.tagStd : (e.wochenStd || 40) / 5;
    const std = fest ? (e.zuschlagLohn > 0 ? e.zuschlagLohn : (e.gehalt || 0) / ((e.wochenStd || 40) * 4.348)) : (e.stundenlohn || 0);
    const o = { minuten: 0, minFrei: 0, dienste: 0, urlaub: 0, krank: 0, zus: { nacht: 0, sonntag: 0, feiertag: 0, samstag: 0, fest: 0 }, zusSumme: 0, stfrei: 0, svfrei: 0, minNacht: 0, minSonn: 0, minFeier: 0 };
    for (const t in tage) {
      if (!t.startsWith(pre)) continue;
      for (const d of tage[t]) {
        if (d.art === 'urlaub' || d.art === 'krank') { o[d.art]++; o.minFrei += Math.round((d.std > 0 ? d.std : tagStd) * 60); continue; }
        if (d.art === 'frei' || !d.von || !d.bis) continue;
        o.dienste++; o.minuten += dauer(d).netto;
        const z = zuschlaege(t, d, e.zuschlag, std, e.land);
        for (const k in o.zus) o.zus[k] += z[k];
        o.stfrei += z.stfrei; o.svfrei += z.svfrei; o.minNacht += z.minNacht; o.minSonn += z.minSonn; o.minFeier += z.minFeier;
      }
    }
    for (const k in o.zus) { o.zus[k] = r2(o.zus[k]); o.zusSumme += o.zus[k]; }
    o.zusSumme = r2(o.zusSumme); o.stfrei = Math.min(o.zusSumme, r2(o.stfrei)); o.svfrei = Math.min(o.zusSumme, r2(o.svfrei));
    o.stunden = (o.minuten + o.minFrei) / 60;
    o.stundensatz = std;
    o.sollStd = (e.wochenStd || 0) * 4.348;
    o.grund = fest ? (e.gehalt || 0) : r2(o.stunden * std);
    o.zulage = o.grund > 0 ? r2(e.zulage || 0) : 0;
    o.brutto = r2(o.grund + o.zulage + o.zusSumme);
    o.stBrutto = r2(o.brutto - o.stfrei); o.svBrutto = r2(o.brutto - o.svfrei);
    Object.assign(o, abzuege(e, o.stBrutto, o.svBrutto, j));
    o.netto = r2(o.brutto - o.abzug);
    return o;
  }

  function abzuege(e, stB, svB, j) {
    const sv = svJahr(j), a = { kv: 0, pv: 0, rv: 0, av: 0, lst: 0, soli: 0, kist: 0, pkv: 0, midi: false, warnMini: false };
    const sum = () => { a.abzug = r2(a.kv + a.pv + a.rv + a.av + a.lst + a.soli + a.kist + a.pkv); return a; };
    if (svB <= 0) return sum();
    const art = e.art || 'normal';
    if (art === 'mini') {
      a.warnMini = svB > sv.mini;
      if (!e.miniRvFrei) a.rv = r2(Math.max(svB, 175) * sv.rv / 100 - svB * 0.15);
      return sum();
    }
    const kasse = KASSEN.find(k => k[0] === e.kasse), zusatz = kasse ? kasse[j >= 2027 ? 2 : 1] : +e.zusatz > 0 ? +e.zusatz : sv.schnitt;
    const student = art === 'student', pkv = e.kv === 'privat';
    let bVoll = svB, bAn = svB;
    if (art === 'normal' || student) {
      if (svB <= sv.midi) {
        a.midi = true;
        const G = sv.mini, O = sv.midi;
        if (svB <= G) { bVoll = sv.f * svB; bAn = 0; }
        else { bVoll = sv.f * G + (O / (O - G) - G / (O - G) * sv.f) * (svB - G); bAn = O / (O - G) * (svB - G); }
      }
    }
    if (art === 'azubi' && svB <= 325) bAn = bVoll = 0;
    const kB = Math.min(bAn, sv.bbgKv), rB = Math.min(bAn, sv.bbgRv), sachsen = e.land === 'SN';
    const kinder = Math.max(0, +e.kinder || 0), alter = e.geburtsjahr ? j - e.geburtsjahr : 99;
    const kinderlos = !kinder && !e.hatKinder && alter > 23, abschlag = Math.min(4, Math.max(0, kinder - 1));
    a.rv = r2(rB * sv.rv / 200);
    let zuschuss = 0;
    if (!student) {
      a.av = r2(rB * sv.av / 200);
      if (pkv) {
        zuschuss = Math.min((+e.pkvBeitrag || 0) / 2, Math.min(svB, sv.bbgKv) * ((sv.kv + sv.schnitt) / 200 + (sachsen ? 0.013 : 0.018)));
        a.pkv = r2((+e.pkvBeitrag || 0) - zuschuss);
      } else {
        a.kv = r2(r2(kB * sv.kv / 200) + r2(kB * zusatz / 200));
        const satz = (sachsen ? 2.3 : 1.8) - abschlag * 0.25;
        a.pv = r2(r2(kB * satz / 100) + (kinderlos ? r2(Math.min(bVoll, sv.bbgKv) * sv.kinderlos / 100) : 0));
      }
    }
    const kirche = e.kirche ? (e.land === 'BY' || e.land === 'BW' ? 8 : 9) : 0;
    Object.assign(a, lohnsteuer({
      brutto: stB, stkl: +e.stkl || 1, zusatz, pkv: pkv || student, pkvBeitrag: student ? 0 : +e.pkvBeitrag || 0, pkvZuschuss: student ? 0 : r2(zuschuss),
      sachsen, kinderlos, pvAbschlag: abschlag, kfb: +e.kfb || 0, kirche, freibetrag: +e.freibetrag || 0, faktor: +e.faktor || 0, ohneAv: student
    }));
    return sum();
  }

  g.Lohn = { monat, abzuege, lohnsteuer, zuschlaege, dauer, feiertage, KASSEN, LAENDER, SV, svJahr, iso, min };
})(typeof window !== 'undefined' ? window : this);
