'use strict';
// In der Android-App übernimmt N die Handy-Funktionen, im Browser W (web.js)
const N = window.JustWorkNative, W3 = window.JustWorkWeb, LESER = N || W3, GERAET = N || !W3 ? 'Handy' : 'Gerät', $ = s => document.querySelector(s);
const MONATE = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
const WTAGE = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
const FARBEN = ['#9a5b00', '#b8433a', '#4a51c4', '#1c7360', '#8a3f8f', '#2b6cb0', '#59627a', '#a1386b'];
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const eur = x => (x || 0).toLocaleString('de-DE', { style: 'currency', currency: 'EUR' });
const zahl = (x, n) => (x || 0).toLocaleString('de-DE', { maximumFractionDigits: n == null ? 2 : n });
const lesZahl = s => { let t = String(s).trim().replace(/\s|€|%/g, ''); if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.'); const n = parseFloat(t); return isFinite(n) && n >= 0 ? n : 0; };

const NEU = {
  v: 1,
  e: { name: '', lohnart: 'stunde', stundenlohn: 0, gehalt: 0, wochenStd: 40, zulage: 0, tagStd: 0, zuschlagLohn: 0, art: 'normal', miniRvFrei: false,
    zuschlag: { nacht: 0, nachtVon: '20:00', nachtBis: '06:00', sonntag: 0, feiertag: 0, samstag: 0, fest: 0 },
    stkl: 1, faktor: 0, land: 'NW', kirche: false, kfb: 0, freibetrag: 0, geburtsjahr: 0, kinder: 0, hatKinder: false,
    kv: 'gesetzlich', kasse: '', zusatz: '', pkvBeitrag: 0, dunkel: 'auto', design: 'lavendel' },
  arten: [
    { k: 'F', name: 'Frühdienst', art: 'arbeit', von: '06:00', bis: '14:00', pause: '', farbe: '#9a5b00' },
    { k: 'S', name: 'Spätdienst', art: 'arbeit', von: '14:00', bis: '22:00', pause: '', farbe: '#b8433a' },
    { k: 'N', name: 'Nachtdienst', art: 'arbeit', von: '22:00', bis: '06:00', pause: '', farbe: '#4a51c4' },
    { k: 'U', name: 'Urlaub', art: 'urlaub', farbe: '#1c7360' },
    { k: 'K', name: 'Krank', art: 'krank', farbe: '#59627a' },
    { k: 'X', name: 'Frei', art: 'frei', auch: ['-', '/', '--', 'FREI', 'OFF'], farbe: '#59627a' }
  ],
  tage: {}
};
const kopie = o => JSON.parse(JSON.stringify(o));
// Jedes Design gibt es hell und dunkel. Farben stehen in index.html, hier Name, Hintergrundbilder und die Farben der Systemleisten (oben, unten)
const DESIGNS = {
  lavendel: { name: 'Lavendel', bild: ['morgen', 'nacht'], hell: ['#e3b394', '#fffaf3'], dunkel: ['#2a2140', '#1f2459'] },
  herbst: { name: 'Herbst', bild: ['herbst-hell', 'herbst-dunkel'], hell: ['#efc48f', '#fffaf3'], dunkel: ['#863c2f', '#3a1a0f'] },
  strand: { name: 'Strand', bild: ['strand-hell', 'strand-dunkel'], hell: ['#8fd0e6', '#fbfffe'], dunkel: ['#0d2342', '#0a4356'] },
  bluete: { name: 'Kirschblüte', bild: ['bluete-hell', 'bluete-dunkel'], hell: ['#e8b4c4', '#fffafb'], dunkel: ['#33183f', '#3a1230'] }
};
function ergaenze(d) {
  const s = Object.assign(kopie(NEU), d); s.e = Object.assign(kopie(NEU.e), d.e); s.e.zuschlag = Object.assign(kopie(NEU.e.zuschlag), d.e && d.e.zuschlag);
  if (!Array.isArray(s.arten)) s.arten = kopie(NEU.arten); if (!s.tage || typeof s.tage !== 'object') s.tage = {};
  // Bis 1.4.0 stand das Design mit in "dunkel". Das Aussehen von damals bleibt.
  const alt = { herbst: 'an', strand: 'aus', bluete: 'aus' }[s.e.dunkel]; if (alt) { s.e.design = s.e.dunkel; s.e.dunkel = alt; }
  if (!DESIGNS[s.e.design]) s.e.design = 'lavendel'; if (!['auto', 'aus', 'an'].includes(s.e.dunkel)) s.e.dunkel = 'auto';
  // Wer schon Daten hat, braucht die Einrichtung nicht mehr
  if (s.eingerichtet == null) s.eingerichtet = s.e.stundenlohn > 0 || s.e.gehalt > 0 || Object.keys(s.tage).length > 0;
  return s;
}
let S = (() => { for (const f of [() => N && N.load(), () => localStorage.getItem('justshift')]) { try { const t = f(); if (t) return ergaenze(JSON.parse(t)); } catch (x) { console.warn(x); } } return ergaenze({}); })();
function sichern() { const t = JSON.stringify(S); try { localStorage.setItem('justshift', t); } catch (x) { console.warn(x); } if (N) N.save(t); }

const heute = () => Lohn.iso(new Date());
let sicht = 'kalender', J = new Date().getFullYear(), M = new Date().getMonth() + 1, gewaehlt = heute(), offen = {};
const icon = {
  l: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>', r: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>',
  x: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>'
};
const VERSION = document.querySelector('meta[name=app-version]').content, kannUpdate = !!(N && N.updateSuchen); let neueApk = false;
const HELL = [['auto', 'Wie das Handy'], ['aus', 'Hell'], ['an', 'Dunkel']];
const satz = () => S.e.design === 'lavendel' ? '' : S.e.design + '-';
const bild = n => `<img src="img/${satz()}${n}-s.webp" alt="">`, eule = () => `<img class="stern" src="img/${satz()}eule.webp" alt="">`;
// Passendes Bild zum Dienst: nach Art, bei Arbeit nach der Anfangszeit
const dienstBild = d => { if (d.art !== 'arbeit') return bild({ urlaub: 'urlaub', krank: 'krank' }[d.art] || 'haus'); const h = parseInt(d.von, 10); return bild(isNaN(h) ? 'uhr' : h < 4 || h >= 18 ? 'nacht' : h < 12 ? 'frueh' : 'spaet'); };
let tt; function toast(t) { $('#toast').textContent = t; $('#toast').classList.add('auf'); clearTimeout(tt); tt = setTimeout(() => $('#toast').classList.remove('auf'), 3200); }
const artVon = k => S.arten.find(a => a.k === k);
const farbe = d => { const a = d.k && artVon(d.k); return a ? a.farbe : d.art === 'urlaub' ? '#1c7360' : d.art === 'arbeit' ? '#2b6cb0' : '#59627a'; };
// Freie Tage stehen als eigener Eintrag im Kalender und zählen nicht zum Lohn
const istFrei = d => d.art === 'frei', freiArt = () => S.arten.find(istFrei), freiTag = () => { const a = freiArt(); return { k: a ? a.k : '', art: 'frei' }; };
const kurz = d => istFrei(d) ? 'Frei' : d.k || (d.von ? d.von.replace(/^0/, '').replace(':00', '') + '–' + d.bis.replace(/^0/, '').replace(':00', '') : '?');
const datumLang = t => new Date(t + 'T12:00').toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' });
const diensteText = d => d.art === 'arbeit' ? `${d.von}–${d.bis} · ${zahl(Lohn.dauer(d).netto / 60)} Std.` : istFrei(d) ? 'kein Dienst' : (S.arten.find(a => a.art === d.art) || {}).name || d.art;
const lohnDa = () => S.e.lohnart === 'fest' ? S.e.gehalt > 0 : S.e.stundenlohn > 0;

function thema() {
  const x = DESIGNS[S.e.design], w = document.documentElement;
  const d = S.e.dunkel === 'an' || (S.e.dunkel === 'auto' && matchMedia('(prefers-color-scheme:dark)').matches);
  w.dataset.design = S.e.design; w.toggleAttribute('data-dunkel', d); if (LESER) LESER.bars(d, ...(d ? x.dunkel : x.hell));
}
matchMedia('(prefers-color-scheme:dark)').addEventListener('change', thema);

function zeichne(oben) {
  const s = $('#seite'), y = s.scrollTop;
  s.innerHTML = { kalender, gehalt, einstellungen }[sicht](); s.scrollTop = oben ? 0 : y;
  $('#nav').innerHTML = [['kalender', 'Kalender', bild('kalender')], ['foto', 'Foto', bild('kamera')], ['gehalt', 'Gehalt', bild('geld')], ['einstellungen', 'Einstellungen', bild('rad')]]
    .map(([k, n, i]) => `<button data-a="sicht" data-v="${k}" class="${k === sicht ? 'an' : ''} ${k === 'foto' ? 'foto' : ''}" ${k === sicht ? 'aria-current="page"' : ''}>${i}${n}</button>`).join('');
}
const kopf = () => `<div class="kopf"><h1>${MONATE[M - 1]} ${J}</h1><button class="rund" data-a="monat" data-v="-1" aria-label="Voriger Monat">${icon.l}</button><button class="rund" data-a="monat" data-v="1" aria-label="Nächster Monat">${icon.r}</button></div>`;

function kalender() {
  const o = Lohn.monat(S.e, S.tage, J, M), ft = Lohn.feiertage(J, S.e.land), n = new Date(J, M, 0).getDate(), v = (new Date(J, M - 1, 1).getDay() + 6) % 7;
  let z = '<span></span>'.repeat(v);
  for (let d = 1; d <= n; d++) {
    const t = `${J}-${String(M).padStart(2, '0')}-${String(d).padStart(2, '0')}`, w = (v + d - 1) % 7, ds = S.tage[t] || [];
    z += `<button class="tag ${w > 4 ? 'we' : ''} ${ft[t] ? 'ft' : ''} ${t === heute() ? 'heute' : ''} ${t === gewaehlt ? 'an' : ''}" data-a="tag" data-v="${t}" aria-label="${esc(datumLang(t) + (ft[t] ? ', ' + ft[t] : '') + (ds.length ? ', ' + ds.map(kurz).join(' und ') : ''))}">${d}${ds.slice(0, 2).map(x => istFrei(x) ? '<span class="chip frei">Frei</span>' : `<span class="chip ${ds.length > 1 ? 'zwei' : ''}" style="background:${farbe(x)}">${esc(x.k || x.von || '?')}</span>`).join('')}</button>`;
  }
  const g = lohnDa()
    ? `<button class="geld" data-a="sicht" data-v="gehalt">${bild('geld')}<span class="k">Voraussichtlich netto</span><div class="gross">${eur(o.netto)}</div><div class="reihe"><span class="k">Brutto<b>${eur(o.brutto)}</b></span><span class="k">Stunden<b>${zahl(o.stunden)}</b></span><span class="k">Dienste<b>${o.dienste}</b></span></div></button>`
    : `<button class="geld" data-a="lohn" style="padding-right:96px">${bild('geld')}<span class="k">${zahl(o.stunden)} Stunden in diesem Monat</span><div style="font-size:19px;font-weight:700;margin-top:2px">Lohn und Steuerklasse eintragen</div><span class="k">Dann siehst du hier dein Brutto und Netto.</span></button>`;
  let tag = '';
  if (gewaehlt && gewaehlt.startsWith(`${J}-${String(M).padStart(2, '0')}`)) {
    const ds = S.tage[gewaehlt] || [];
    tag = `<div class="karte"><h2>${datumLang(gewaehlt)}</h2>${ft[gewaehlt] ? `<p class="leise">Feiertag: ${ft[gewaehlt]}</p>` : ''}${ds.map((d, i) => `<button class="dienst" data-a="bearbeite" data-v="${i}"><span class="p" style="background:${farbe(d)}">${istFrei(d) ? '–' : esc(d.k || '•')}</span><span class="g">${esc((artVon(d.k) || {}).name || (istFrei(d) ? 'Frei' : 'Dienst'))}<br><small>${diensteText(d)}${d.notiz ? ' · ' + esc(d.notiz) : ''}</small></span>${dienstBild(d)}</button>`).join('') || `<div class="leer">${bild('haus')}<p class="leise">Kein Dienst eingetragen.</p></div>`}${ds.some(istFrei) ? '<button class="knopf hell" data-a="bearbeite" data-v="-1">Doch einen Dienst eintragen</button>' : `<div class="duo"><button class="knopf hell" data-a="bearbeite" data-v="-1">Dienst eintragen</button>${ds.length ? '' : '<button class="knopf hell" data-a="freitag">Frei eintragen</button>'}</div>`}</div>`;
  }
  return kopf() + g + `<div class="karte"><div class="wt">${['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].map(x => `<span>${x}</span>`).join('')}</div><div class="tage">${z}</div></div>` + tag;
}

function gehalt() {
  const e = S.e, o = Lohn.monat(e, S.tage, J, M);
  const z = (n, b, k, kl) => `<div class="z ${kl || ''}"><span>${n}${k ? `<small>${k}</small>` : ''}</span><span>${kl === 'minus' ? '−' : ''}${eur(b)}</span></div>`, w = (n, b, k) => b ? z(n, b, k, 'minus') : '';
  if (!lohnDa()) return kopf() + `<div class="karte"><h2 class="b">${bild('geld')}Noch kein Lohn eingetragen</h2><p class="leise" style="margin-bottom:12px">Trag deinen Stundenlohn oder dein Monatsgehalt ein.</p><button class="knopf" data-a="lohn">Lohn eintragen</button></div>`;
  const p = e.zuschlag, frei = o.urlaub + o.krank, mon = `${J}-${String(M).padStart(2, '0')}`, freie = Object.keys(S.tage).filter(k => k.startsWith(mon) && S.tage[k].some(istFrei)).length;
  return kopf() + `<div class="geld">${bild('geld')}<span class="k">Voraussichtlich netto</span><div class="gross">${eur(o.netto)}</div><div class="reihe"><span class="k">Brutto<b>${eur(o.brutto)}</b></span><span class="k">Abzüge<b>${eur(o.abzug)}</b></span></div></div>
  <div class="karte"><h2 class="b">${bild('kalender')}Verdienst</h2>
  ${e.lohnart === 'fest' ? z('Monatsgehalt', o.grund) : z('Grundlohn', o.grund, `${zahl(o.stunden)} Std. × ${eur(o.stundensatz)}`)}
  ${o.zulage ? z('Feste Zulagen', o.zulage) : ''}
  ${o.zus.nacht ? z('Nachtzuschlag', o.zus.nacht, `${zahl(o.minNacht / 60)} Std. × ${zahl(p.nacht)} %`) : ''}${o.zus.sonntag ? z('Sonntagszuschlag', o.zus.sonntag, `${zahl(o.minSonn / 60)} Std. × ${zahl(p.sonntag)} %`) : ''}${o.zus.feiertag ? z('Feiertagszuschlag', o.zus.feiertag, `${zahl(o.minFeier / 60)} Std. × ${zahl(p.feiertag)} %`) : ''}${o.zus.samstag ? z('Samstagszuschlag', o.zus.samstag) : ''}${o.zus.fest ? z('Heiligabend/Silvester', o.zus.fest) : ''}
  ${z('Brutto', o.brutto, o.stfrei ? `davon ${eur(o.stfrei)} steuerfrei` : '', 's')}</div>
  <div class="karte"><h2 class="b">${bild('blatt')}Abzüge</h2>${w('Lohnsteuer', o.lst, 'Steuerklasse ' + ['', 'I', 'II', 'III', 'IV', 'V', 'VI'][e.stkl])}${w('Solidaritätszuschlag', o.soli)}${w('Kirchensteuer', o.kist)}${w('Krankenversicherung', o.kv, esc(e.kasse || 'Durchschnittlicher Zusatzbeitrag'))}${w('Private Krankenversicherung', o.pkv, 'Dein Anteil')}${w('Pflegeversicherung', o.pv)}${w('Rentenversicherung', o.rv)}${w('Arbeitslosenversicherung', o.av)}${o.abzug ? '' : '<p class="leise">Keine Abzüge bei diesem Verdienst.</p>'}${z('Netto', o.netto, '', 's')}</div>
  ${o.warnMini ? `<div class="hin">Der Verdienst liegt über der Minijob-Grenze von ${eur(Lohn.svJahr(J).mini)}. Dann können Steuern und Abgaben anfallen, die hier nicht abgezogen sind.</div>` : ''}
  <div class="karte"><h2 class="b">${bild('uhr')}Arbeitszeit</h2><div class="z"><span>Gearbeitet<small>${o.dienste} Dienste</small></span><span>${zahl(o.minuten / 60)} Std.</span></div>${frei ? `<div class="z"><span>Urlaub und Krank<small>${frei === 1 ? '1 Tag' : frei + ' Tage'}</small></span><span>${zahl(o.minFrei / 60)} Std.</span></div>` : ''}${freie ? `<div class="z"><span>Frei</span><span>${freie === 1 ? '1 Tag' : freie + ' Tage'}</span></div>` : ''}${e.wochenStd ? `<div class="z"><span>Soll im Durchschnitt<small>${zahl(e.wochenStd)} Std. pro Woche</small></span><span>${zahl(o.sollStd, 1)} Std.</span></div>` : ''}</div>
  <p class="karte leise">Schätzung, keine Lohnabrechnung.${o.midi ? ' Gerechnet mit den günstigeren Abgaben im Übergangsbereich bis 2.000 €.' : ''}${J >= 2027 ? ' Die Lohnsteuer folgt den Regeln von 2026, die Arbeitgeber ab Januar 2027 vorerst weiter anwenden.' : ''}${J > 2027 || J < 2026 ? ' Für dieses Jahr sind keine eigenen Werte hinterlegt.' : ''} Nachtdienste zählen zu dem Monat, in dem sie beginnen.</p>`;
}

const hol = k => k.split('.').reduce((o, x) => o[x], S.e);
const zf = (k, n, h, ph) => `<label class="f"><span>${n}</span><input inputmode="decimal" data-z="${k}" value="${hol(k) ? (/lohn$|gehalt|zulage|beitrag$|freibetrag/i.test(k) && k !== 'zusatz' && hol(k) % 1 ? hol(k).toFixed(2) : String(hol(k))).replace('.', ',') : ''}" placeholder="${ph || '0'}">${h ? `<small class="leise">${h}</small>` : ''}</label>`;
const wahl = (k, n, l) => `<label class="f"><span>${n}</span><select data-w="${k}">${l.map(([v, t]) => `<option value="${esc(v)}" ${String(hol(k)) === String(v) ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`;
const sch = (k, n) => `<label class="sch"><span>${n}</span><input type="checkbox" data-s="${k}" ${hol(k) ? 'checked' : ''}></label>`;
const ARTEN = [['normal', 'Arbeitnehmer/in (Voll- oder Teilzeit)'], ['azubi', 'Ausbildung'], ['mini', 'Minijob'], ['student', 'Werkstudent/in']];
const LOHNARTEN = [['stunde', 'Stundenlohn'], ['fest', 'Festes Monatsgehalt']];
const KLASSEN = [[1, 'I – ledig, getrennt, geschieden'], [2, 'II – alleinerziehend'], [3, 'III – verheiratet, höherer Verdienst'], [4, 'IV – verheiratet, ähnlicher Verdienst'], [5, 'V – verheiratet, geringerer Verdienst'], [6, 'VI – Zweitjob']];
const kasseFelder = () => wahl('kv', 'Versicherung', [['gesetzlich', 'Gesetzlich'], ['privat', 'Privat']]) +
  (S.e.kv === 'privat' ? zf('pkvBeitrag', 'Beitrag pro Monat in €', 'Kranken- und Pflegeversicherung zusammen, ohne Zuschuss vom Arbeitgeber.')
    : `<label class="f"><span>Krankenkasse</span><select data-kasse><option value="">Andere oder nicht dabei</option>${Lohn.KASSEN.map(k => `<option ${k[0] === S.e.kasse ? 'selected' : ''} value="${esc(k[0])}">${esc(k[0])} (${zahl(k[J >= 2027 ? 2 : 1])} %)</option>`).join('')}</select></label>` + (S.e.kasse ? '' : zf('zusatz', 'Zusatzbeitrag deiner Kasse in %', 'Leer lassen für den Durchschnitt von 2,9 %.', '2,9')));
const ABILD = { lohn: 'geld', zus: 'nacht', steuer: 'blatt', kv: 'krank', arten: 'kalender', plan: 'kamera', design: 'haus', app: 'rad' };
const abschnitt = (id, n, k, t) => `<details data-d="${id}" ${offen[id] ? 'open' : ''}><summary>${bild(ABILD[id])}${n}<small>${esc(k)}</small></summary><div>${t}</div></details>`;

function einstellungen() {
  const e = S.e, z = e.zuschlag, mini = e.art === 'mini';
  return `<div class="kopf"><h1>Einstellungen</h1></div>` +
  abschnitt('lohn', 'Lohn und Arbeit', lohnDa() ? (e.lohnart === 'fest' ? eur(e.gehalt) + ' im Monat' : eur(e.stundenlohn) + ' pro Std.') : 'noch leer',
    `<button class="quelle" style="margin:0 0 8px" data-a="zettel">${bild('blatt')}Lohnabrechnung einlesen</button>` +
    wahl('art', 'Beschäftigung', ARTEN) +
    wahl('lohnart', 'Bezahlung', LOHNARTEN) +
    (e.lohnart === 'fest' ? zf('gehalt', 'Monatsgehalt brutto in €', '', 'z. B. 3200') : zf('stundenlohn', 'Stundenlohn brutto in €', '', 'z. B. 18,50')) +
    zf('wochenStd', 'Wochenstunden laut Vertrag') + zf('zulage', 'Feste Zulagen pro Monat in €', 'Zum Beispiel Schicht- oder Pflegezulage.') +
    zf('tagStd', 'Stunden pro Urlaubs- oder Kranktag', `Leer lassen für ${zahl((e.wochenStd || 40) / 5)} Std. (Wochenstunden geteilt durch 5).`, 'automatisch') + (mini ? sch('miniRvFrei', 'Von der Rentenversicherung befreit') : '')) +
  abschnitt('zus', 'Zuschläge', [z.nacht && 'Nacht', z.sonntag && 'Sonntag', z.feiertag && 'Feiertag', z.samstag && 'Samstag'].filter(Boolean).join(', ') || 'keine',
    `<p class="leise">Prozent vom Stundenlohn. Die Werte stehen in deinem Arbeits- oder Tarifvertrag.</p><div class="duo">${zf('zuschlag.nacht', 'Nacht %')}${zf('zuschlag.sonntag', 'Sonntag %')}${zf('zuschlag.feiertag', 'Feiertag %')}${zf('zuschlag.samstag', 'Samstag %')}</div>
    <div class="duo"><label class="f"><span>Nacht ab</span><input type="time" data-t="zuschlag.nachtVon" value="${z.nachtVon}"></label><label class="f"><span>Nacht bis</span><input type="time" data-t="zuschlag.nachtBis" value="${z.nachtBis}"></label></div>` +
    zf('zuschlag.fest', 'Heiligabend und Silvester ab 14 Uhr %') + (e.lohnart === 'fest' ? zf('zuschlagLohn', 'Stundenlohn für Zuschläge in €', 'Leer lassen, um ihn aus dem Gehalt zu berechnen.', 'automatisch') : '')) +
  abschnitt('steuer', 'Steuer', mini ? 'Minijob' : 'Klasse ' + ['', 'I', 'II', 'III', 'IV', 'V', 'VI'][e.stkl],
    (mini ? '<p class="hin">Beim Minijob zahlt normalerweise der Arbeitgeber die Steuer.</p>' : '') +
    wahl('stkl', 'Steuerklasse', KLASSEN) +
    (+e.stkl === 4 ? zf('faktor', 'Faktor (nur bei „IV mit Faktor“)', '', 'z. B. 0,912') : '') + wahl('land', 'Bundesland (Arbeitsort)', Object.entries(Lohn.LAENDER)) +
    sch('kirche', 'Kirchensteuer') + zf('kfb', 'Kinderfreibeträge', 'Steht auf deiner Lohnabrechnung, zum Beispiel 0,5 oder 1.') + zf('freibetrag', 'Steuerfreibetrag pro Monat in €', 'Nur wenn du beim Finanzamt einen beantragt hast.')) +
  abschnitt('kv', 'Krankenkasse und Pflege', e.kv === 'privat' ? 'privat' : e.kasse || 'Durchschnitt',
    kasseFelder() +
    zf('geburtsjahr', 'Geburtsjahr', '', 'z. B. 1995') + zf('kinder', 'Kinder unter 25 Jahren') + sch('hatKinder', 'Ich habe Kinder, die 25 oder älter sind') + '<p class="leise">Kinderlose ab 23 zahlen mehr für die Pflegeversicherung.</p>') +
  abschnitt('arten', 'Dienstarten und Kürzel', S.arten.map(a => a.k).join(', '),
    `<p class="leise">Trag hier die Kürzel und Uhrzeiten aus deinem Dienstplan ein.</p>${S.arten.map((a, n) => `<button class="dienst" data-a="art" data-v="${n}"><span class="p" style="background:${a.farbe}">${esc(a.k)}</span><span class="g">${esc(a.name)}<br><small>${a.art === 'arbeit' ? a.von + '–' + a.bis : { urlaub: 'bezahlt frei', krank: 'bezahlt frei', frei: 'kein Dienst' }[a.art]}</small></span>${dienstBild(a)}</button>`).join('')}<button class="knopf hell" data-a="art" data-v="-1">Neue Dienstart</button>`) +
  abschnitt('plan', 'Dein Name im Dienstplan', e.name || 'noch leer', `<label class="f"><span>Name, so wie er im Plan steht</span><input data-n="name" value="${esc(e.name)}" autocomplete="off" placeholder="z. B. Müller, Anna"></label><p class="leise">Damit findet die App deine Zeile, wenn mehrere Leute im Plan stehen.</p>`) +
  abschnitt('design', 'Design', DESIGNS[e.design].name + { auto: '', aus: ', hell', an: ', dunkel' }[e.dunkel], wahl('dunkel', 'Hell oder dunkel', HELL) +
    `<div class="designs">${Object.entries(DESIGNS).map(([k, x]) => `<button data-a="design" data-v="${k}" class="${k === e.design ? 'an' : ''}" aria-pressed="${k === e.design}"><span>${x.bild.map(b => `<i style="background-image:url(img/${b}-kopf.webp)"></i>`).join('')}</span>${x.name}</button>`).join('')}</div>`) +
  abschnitt('app', 'Einrichtung und Sicherung', '',
    '<button class="knopf hell" data-a="einrichten">Einrichtung noch einmal starten</button><button class="knopf hell" data-a="export">Sicherung speichern</button><button class="knopf hell" data-a="import">Sicherung laden</button><button class="knopf rot" data-a="leeren">Alle Dienste löschen</button>') +
  `<div class="karte"><h2>Version ${VERSION}</h2>${neueApk ? '<p class="hin">Es gibt eine neue Version, die du einmal neu installieren musst. Deine Einträge bleiben erhalten.</p><button class="knopf" data-a="apk">Neue Version herunterladen</button>' : `<p class="leise">Updates kommen von selbst, sobald du Internet hast.</p>${kannUpdate ? '<button class="knopf hell" style="margin-top:10px" data-a="update">Jetzt nach Updates suchen</button>' : ''}`}</div>${W3 ? W3.karte() : ''}<p class="karte leise">Deine Angaben, Fotos und Abrechnungen bleiben auf deinem ${GERAET}. Ins Internet geht die App nur, um neue Versionen ${W3 ? 'und die Texterkennung ' : ''}zu laden.</p>`;
}

// ---------- Fenster ----------
let zu = null;
function blatt(html, voll) { $('#inhalt').innerHTML = html; $('#blatt').className = 'auf' + (voll ? ' voll' : ''); }
function schliesse() { if (zweck === 'lohn' && LESER) LESER.aufraeumen(); $('#blatt').className = ''; $('#inhalt').innerHTML = ''; scan = null; ed = null; schritt = null; zweck = 'plan'; fund = null; lauf++; }
const titel = t => `<div class="titel"><h2>${t}</h2><button class="rund" data-a="zu" aria-label="Schließen">${icon.x}</button></div>`;
$('#blatt').addEventListener('click', e => { if (e.target.id === 'blatt') A.zu(); });

// ---------- Einrichtung beim ersten Start ----------
let schritt = null;
const SCHRITTE = [
  ['Willkommen bei JustWork', () => `<p style="margin-bottom:10px">Fotografiere deinen Dienstplan, und die App trägt deine Dienste in den Kalender ein. Dazu siehst du, was du im Monat voraussichtlich verdienst.</p><p style="margin-bottom:10px">Dafür braucht sie ein paar Angaben. Am schnellsten geht es, wenn du deine letzte Lohnabrechnung einliest. Du kannst alles auch selbst eintragen.</p><p class="leise">Alles bleibt auf deinem ${GERAET}. Du kannst jede Angabe später in den Einstellungen ändern.</p><button class="quelle" style="margin-top:14px" data-a="zettel">${bild('blatt')}Lohnabrechnung einlesen</button>`],
  ['Dein Lohn', () => wahl('art', 'Beschäftigung', ARTEN) + wahl('lohnart', 'Bezahlung', LOHNARTEN) + (S.e.lohnart === 'fest' ? zf('gehalt', 'Monatsgehalt brutto in €', '', 'z. B. 3200') : zf('stundenlohn', 'Stundenlohn brutto in €', '', 'z. B. 18,50')) + zf('wochenStd', 'Wochenstunden laut Vertrag') + zf('zulage', 'Feste Zulagen pro Monat in €', 'Zum Beispiel Schicht- oder Pflegezulage. Sonst leer lassen.')],
  ['Deine Zuschläge', () => `<p class="leise">Prozent vom Stundenlohn. Bekommst du keine, lass die Felder leer.</p><div class="duo">${zf('zuschlag.nacht', 'Nacht %')}${zf('zuschlag.sonntag', 'Sonntag %')}${zf('zuschlag.feiertag', 'Feiertag %')}${zf('zuschlag.samstag', 'Samstag %')}</div><div class="duo"><label class="f"><span>Nacht ab</span><input type="time" data-t="zuschlag.nachtVon" value="${S.e.zuschlag.nachtVon}"></label><label class="f"><span>Nacht bis</span><input type="time" data-t="zuschlag.nachtBis" value="${S.e.zuschlag.nachtBis}"></label></div>`],
  ['Deine Steuer', () => (S.e.art === 'mini' ? '<p class="hin">Beim Minijob zahlt normalerweise der Arbeitgeber die Steuer. Wichtig ist hier nur das Bundesland.</p>' : wahl('stkl', 'Steuerklasse', KLASSEN)) + wahl('land', 'Bundesland (Arbeitsort)', Object.entries(Lohn.LAENDER)) + (S.e.art === 'mini' ? '' : sch('kirche', 'Kirchensteuer') + zf('kfb', 'Kinderfreibeträge', 'Steht auf der Lohnabrechnung, zum Beispiel 0,5 oder 1.'))],
  ['Krankenkasse', () => S.e.art === 'mini' ? '<p>Beim Minijob gehen keine Beiträge zur Krankenkasse von deinem Lohn ab. Hier ist nichts einzutragen.</p>' + sch('miniRvFrei', 'Von der Rentenversicherung befreit') : kasseFelder() + zf('geburtsjahr', 'Geburtsjahr', '', 'z. B. 1995') + zf('kinder', 'Kinder unter 25 Jahren') + sch('hatKinder', 'Ich habe Kinder, die 25 oder älter sind')],
  ['Dein Dienstplan', () => `<label class="f"><span>Dein Name, so wie er im Plan steht</span><input data-n="name" value="${esc(S.e.name)}" autocomplete="off" placeholder="z. B. Müller, Anna"></label><p class="leise" style="margin:10px 0 6px">Stimmen diese Kürzel und Uhrzeiten? Weitere Kürzel lernt die App beim ersten Foto.</p>${S.arten.map((a, i) => a.art === 'arbeit' ? `<div class="akz"><span class="p" style="background:${a.farbe}">${esc(a.k)}</span><input class="eing" type="time" data-az="${i}.von" value="${a.von}" aria-label="${esc(a.name)} von"><input class="eing" type="time" data-az="${i}.bis" value="${a.bis}" aria-label="${esc(a.name)} bis"></div>` : '').join('')}`]
];
const SBILD = ['', 'geld', 'nacht', 'blatt', 'krank', 'kalender'];
function assistent(oben) {
  const n = SCHRITTE.length, [t, f] = SCHRITTE[schritt], y = $('#inhalt').scrollTop;
  blatt(`${schritt ? '' : '<div class="szene"></div>'}<div class="fort" role="img" aria-label="Schritt ${schritt + 1} von ${n}">${SCHRITTE.map((_, i) => `<i class="${i <= schritt ? 'an' : ''}"></i>`).join('')}</div><div class="mitbild">${schritt ? bild(SBILD[schritt]) : `<img src="img/${satz()}eule.webp" alt="" style="object-fit:contain">`}<h2>${t}</h2></div><div>${f()}</div><div class="unten" style="margin-top:14px"><button class="knopf" data-a="weiter">${schritt === 0 ? 'Selbst eintragen' : schritt === n - 1 ? 'Fertig' : 'Weiter'}</button><button class="knopf hell" data-a="${schritt ? 'zurueck' : 'spaeter'}">${schritt ? 'Zurück' : 'Später einrichten'}</button></div>`, true);
  $('#inhalt').scrollTop = oben ? 0 : y;
}
function eingerichtet() { S.eingerichtet = true; sichern(); schliesse(); sicht = 'kalender'; zeichne(true); }

// ---------- Dienst bearbeiten ----------
let ed = null;
function editor() {
  const d = ed.d, arb = d.art === 'arbeit', fr = freiArt();
  blatt(titel(ed.kopf || datumLang(ed.tag)) + `<div class="wahl">${S.arten.filter(a => a !== fr).map(a => `<button data-a="edart" data-v="${esc(a.k)}" class="${a.k === d.k ? 'an' : ''}">${esc(a.k)} · ${esc(a.name)}</button>`).join('')}<button data-a="edart" data-v="@frei" class="${istFrei(d) && d.k === freiTag().k ? 'an' : ''}">Frei</button><button data-a="edart" data-v="" class="${d.k || istFrei(d) ? '' : 'an'}">Eigene Zeit</button></div>` +
    (arb ? `<div class="duo"><label class="f"><span>Von</span><input type="time" id="edVon" value="${d.von || ''}"></label><label class="f"><span>Bis</span><input type="time" id="edBis" value="${d.bis || ''}"></label></div><label class="f"><span>Unbezahlte Pause in Minuten</span><input inputmode="numeric" id="edPause" value="${d.pause == null ? '' : d.pause}" placeholder="automatisch: 30, ab 9 Std. 45"></label>`
      : istFrei(d) ? '<p class="leise" style="margin:4px 0 10px">An diesem Tag hast du frei. Er zählt nicht zu deinen Stunden.</p>'
      : `<label class="f"><span>Bezahlte Stunden</span><input inputmode="decimal" id="edStd" value="${d.std ? String(d.std).replace('.', ',') : ''}" placeholder="automatisch"></label>`) +
    `<label class="f"><span>Notiz</span><input id="edNotiz" value="${esc(d.notiz)}"></label><button class="knopf" data-a="edok">Speichern</button>${ed.i >= 0 ? `<button class="knopf rot" data-a="edweg">${arb ? 'Dienst' : 'Eintrag'} löschen</button>` : ''}`);
}
function edLesen() { const d = ed.d, v = i => $(i) && $(i).value.trim(); if (d.art === 'arbeit') { d.von = v('#edVon'); d.bis = v('#edBis'); const p = v('#edPause'); d.pause = p === '' ? '' : lesZahl(p); } else if ($('#edStd')) d.std = lesZahl(v('#edStd') || 0); d.notiz = v('#edNotiz'); }

function artEditor(n, vor) {
  const a = n >= 0 ? S.arten[n] : Object.assign({ k: '', name: '', art: 'arbeit', von: '', bis: '', pause: '', farbe: FARBEN[S.arten.length % FARBEN.length] }, vor);
  blatt(titel(n >= 0 ? 'Dienstart ändern' : 'Neue Dienstart') + `<div class="duo"><label class="f"><span>Kürzel im Plan</span><input id="aK" value="${esc(a.k)}" autocapitalize="characters" autocomplete="off"></label><label class="f"><span>Art</span><select id="aArt">${[['arbeit', 'Arbeit'], ['urlaub', 'Urlaub'], ['krank', 'Krank'], ['frei', 'Frei']].map(([v, t]) => `<option value="${v}" ${a.art === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label></div>
  <label class="f"><span>Name</span><input id="aName" value="${esc(a.name)}" placeholder="z. B. Zwischendienst"></label>
  <div id="aZeit"><div class="duo"><label class="f"><span>Von</span><input type="time" id="aVon" value="${a.von || ''}"></label><label class="f"><span>Bis</span><input type="time" id="aBis" value="${a.bis || ''}"></label></div><label class="f"><span>Unbezahlte Pause in Minuten</span><input inputmode="numeric" id="aPause" value="${a.pause == null ? '' : a.pause}" placeholder="automatisch"></label></div>
  <div class="wahl" id="aFarbe" data-f="${a.farbe}">${FARBEN.map((f, i) => `<button data-a="farbe" data-v="${f}" aria-label="Farbe ${i + 1}" style="background:${f};width:46px;${f === a.farbe ? 'outline:3px solid var(--text);outline-offset:2px' : ''}"></button>`).join('')}</div>
  <button class="knopf" data-a="artok" data-v="${n}">Speichern</button>${n >= 0 ? `<button class="knopf rot" data-a="artweg" data-v="${n}">Dienstart löschen</button>` : ''}`, false);
  const f = () => { $('#aZeit').style.display = $('#aArt').value === 'arbeit' ? '' : 'none'; }; f(); $('#aArt').onchange = f;
}

// ---------- Foto-Erkennung ----------
let scan = null, lauf = 0, ocrId = 0; const wartend = {};
window.ocrFertig = (id, w) => { const f = wartend[id]; delete wartend[id]; if (f) f(w); };
function ocr(cv) {
  return new Promise((ok, nein) => {
    const lies = w => w ? ok(w) : nein(new Error('Texterkennung fehlgeschlagen'));
    if (window.testOcr) return window.testOcr(cv).then(lies, nein);
    if (W3) return W3.ocr(cv).then(lies, nein);
    if (!N) return nein(new Error('Die Foto-Erkennung läuft nur in der App auf dem Handy.'));
    const id = ++ocrId; wartend[id] = lies; setTimeout(() => { if (wartend[id]) { delete wartend[id]; nein(new Error('Die Erkennung hat zu lange gedauert.')); } }, 45000);
    N.ocr(id, cv.toDataURL('image/jpeg', 0.93).split(',')[1]);
  });
}
const leinwand = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); const x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); return [c, x]; };
async function ladeBild(datei) {
  const u = URL.createObjectURL(datei), b = new Image();
  try { b.src = u; await b.decode(); } catch (x) { throw new Error('Dieses Bild kann die App nicht öffnen.'); } finally { setTimeout(() => URL.revokeObjectURL(u), 5000); }
  const g = Math.max(b.naturalWidth, b.naturalHeight), f = g > 4000 ? 4000 / g : g < 2200 ? Math.min(2.5, 2200 / g) : 1;
  const [c, x] = leinwand(b.naturalWidth * f, b.naturalHeight * f); x.imageSmoothingQuality = 'high'; x.drawImage(b, 0, 0, c.width, c.height); return c;
}
function drehe(c, viertel) {
  const [d, x] = leinwand(viertel % 2 ? c.height : c.width, viertel % 2 ? c.width : c.height);
  x.translate(d.width / 2, d.height / 2); x.rotate(viertel * Math.PI / 2); x.drawImage(c, -c.width / 2, -c.height / 2); return d;
}
// Dieselbe Auswahl liest Dienstpläne ("plan") und Lohnabrechnungen ("lohn")
let zweck = 'plan', fund = null;
const lies = datei => zweck === 'lohn' ? liesLohn(datei) : scanne(datei);
const quellen = () => `<button class="quelle" data-a="kamera">${bild('kamera')}Foto aufnehmen</button><button class="quelle" data-a="bild">${bild('kalender')}Bild auswählen</button><button class="quelle" data-a="pdf">${bild('blatt')}PDF auswählen</button>`;
function lohnStart() {
  zweck = 'lohn'; fund = null; lauf++;
  if (W3) W3.vorladen();
  blatt(titel('Lohnabrechnung einlesen') + `<p style="margin-bottom:8px">Die App sucht nach Lohn, Steuerklasse, Krankenkasse und weiteren Angaben. Du siehst alles, bevor es übernommen wird.</p><p class="leise" style="margin-bottom:14px">Das Bild bleibt auf dem ${GERAET} und wird nach dem Lesen nicht aufgehoben. Fotografiere die ganze Seite bei gutem Licht, gerade von oben.</p>` + quellen());
}
async function liesLohn(datei) {
  const nr = ++lauf; blatt(titel('Abrechnung wird gelesen') + eule() + '<div class="dreh"></div><p class="leise" style="text-align:center">Das dauert ein paar Sekunden.</p>', true);
  try {
    let b = await ladeBild(datei); if (W3) { const v = (await W3.folge(b))[0]; if (v) b = drehe(b, v); } let best = {}, blattBild = b;
    let folge = [0];
    while (folge.length) {
      const v = folge.shift(), c = v ? drehe(b, v) : b, W = await ocr(c); if (nr !== lauf) return;
      // Hochkant stehende Wörter: Das Blatt liegt quer, dann beide Drehungen vergleichen
      const lang = W.filter(w => w.t.length > 4), quer = lang.filter(w => w.h > w.w).length > lang.length / 2;
      if (v === 0 && (quer || W.length < 8)) { folge = W.length < 8 ? [1, 3, 2] : [1, 3]; continue; }
      const f = Zettel.lies(W, Lohn.KASSEN, new Date().getFullYear()); if (Object.keys(f).length > Object.keys(best).length) { best = f; blattBild = c; }
      if (v === 0 && Object.keys(best).length < 5) folge = [2];
    }
    if (best.offen) await lohnNachlesen(blattBild, best); if (nr !== lauf) return;
    if (Object.keys(best).filter(k => k !== 'lohnart').length < 2) throw new Error('Auf diesem Bild habe ich keine Lohnabrechnung erkannt. Achte darauf, dass die ganze Seite scharf zu sehen ist.');
    fund = best; zeigeFund();
  } catch (x) { if (nr === lauf) scanFehler(x); } finally { if (LESER) LESER.aufraeumen(); }
}
// Einzelne Zeichen wie „4“ oder „III“ übersieht die Texterkennung leicht: ausschneiden, vergrößern, dreimal nebeneinander lesen
async function lohnNachlesen(b, f) {
  const l = []; for (const k in f.offen) if (f[k] == null) for (const z of f.offen[k]) { const t = z.x1 - z.x0 > 12 && tinte(z, b, f.H); if (t && t.c) l.push({ k, t }); }
  for (const o of l) if (o.k === 'kirche' && f.kirche == null && o.t.h - 6 < f.H * 0.35 && o.t.w - 6 > (o.t.h - 6) * 1.3) f.kirche = false;
  // Römische Zahlen I bis III an ihren einzelnen Strichen zählen
  for (const o of l) if (o.k === 'stkl' && f.stkl == null && o.t.h > f.H * 0.5) {
    const p = o.t.c.getContext('2d').getImageData(0, 0, o.t.w, o.t.h).data, r = []; let an = 0, tief = 255; for (let i = 0; i < p.length; i += 4) tief = Math.min(tief, p[i]); const gr = tief + (255 - tief) * 0.45;
    for (let x = 0; x <= o.t.w; x++) { let d = 0; if (x < o.t.w) for (let y = 0; y < o.t.h; y++) if (p[(y * o.t.w + x) * 4] < gr) d++; if (d) an++; else if (an) { r.push(an); an = 0; } }
    if (r.length > 0 && r.length < 4 && r.every(q => q < o.t.h * 0.3)) f.stkl = r.length;
  }
  const rest = l.filter(o => f[o.k] == null && o.t.w < o.t.h * 4); if (!rest.length) return;
  const Z = 150, [c, x] = leinwand(1000, Z * rest.length + 40); x.imageSmoothingQuality = 'high';
  rest.forEach((o, i) => { const g = 72 / o.t.h; for (let n = 0; n < 3; n++) x.drawImage(o.t.c, 40 + n * (o.t.w * g + 50), 50 + i * Z, o.t.w * g, 72); });
  let W; try { W = await ocr(c); } catch (e) { console.warn(e); return; }
  rest.forEach((o, i) => {
    if (f[o.k] != null) return;
    const z = {}, form = o.t.w / o.t.h; W.filter(w => { const m = w.y + w.h / 2 - 20; return m >= i * Z && m < (i + 1) * Z; }).forEach(w => { let t = w.t; if (t.length % 3 === 0 && form < 0.8 && t === t.slice(0, t.length / 3).repeat(3)) t = t.slice(0, t.length / 3); z[t] = (z[t] || 0) + 1; });
    const t = Object.keys(z).sort((p, q) => z[q] - z[p])[0]; if (!t) return;
    // I, II und III an der Breite auseinanderhalten, sonst lieber leer lassen
    const v = Zettel.deute[o.k](t); if (o.k === 'stkl' && /^[Il|1]+$/.test(t) && !(v === 1 ? form < 0.75 : v === 2 ? form > 0.45 && form < 1.05 : form > 0.75)) return;
    if (v != null) f[o.k] = v;
  });
}
const FUND = [
  ['art', 'Beschäftigung', v => ARTEN.find(a => a[0] === v)[1]], ['stundenlohn', 'Stundenlohn', eur], ['gehalt', 'Monatsgehalt', eur], ['wochenStd', 'Wochenstunden', v => zahl(v)],
  ['zuschlag', 'Zuschläge', z => Object.entries(z).map(([k, v]) => ({ nacht: 'Nacht', sonntag: 'Sonntag', feiertag: 'Feiertag', samstag: 'Samstag' })[k] + ' ' + v + ' %').join(', ')],
  ['stkl', 'Steuerklasse', v => ['', 'I', 'II', 'III', 'IV', 'V', 'VI'][v]], ['faktor', 'Faktor', v => zahl(v, 3)], ['kirche', 'Kirchensteuer', v => v ? 'ja' : 'nein'], ['kfb', 'Kinderfreibeträge', v => zahl(v)],
  ['freibetrag', 'Steuerfreibetrag pro Monat', eur], ['kasse', 'Krankenkasse', v => v], ['geburtsjahr', 'Geburtsjahr', v => v]
];
function zeigeFund() {
  const fehlt = [!fund.lohnart && 'Lohn', !fund.stkl && fund.art !== 'mini' && 'Steuerklasse', fund.kirche == null && 'Kirchensteuer', fund.kfb == null && fund.art !== 'mini' && 'Kinderfreibeträge', !fund.kasse && fund.art !== 'mini' && 'Krankenkasse', !fund.geburtsjahr && 'Geburtsjahr', 'Bundesland'].filter(Boolean);
  blatt(titel('Stimmt das so?') + `<p class="leise">Vergleiche die Angaben mit deiner Abrechnung. Was nicht stimmt, schaltest du aus und trägst es selbst ein.</p>${FUND.filter(([k]) => fund[k] != null).map(([k, n, f]) => `<label class="sch" style="border-bottom:1px solid var(--linie)"><span><small class="leise">${n}</small><br><b>${esc(f(fund[k]))}</b></span><input type="checkbox" data-lz="${k}" checked></label>`).join('')}
  <div class="hin">Bitte selbst prüfen oder eintragen: ${fehlt.join(', ')}.</div><div class="unten"><button class="knopf" data-a="lohnOk">Übernehmen</button><button class="knopf hell" data-a="nochmal">Andere Datei oder Foto versuchen</button></div>`, true);
}
function lohnOk() {
  const an = k => fund[k] != null && $(`[data-lz="${k}"]`).checked; let n = 0;
  for (const [k] of FUND) if (an(k)) { n++; if (k === 'zuschlag') Object.assign(S.e.zuschlag, fund.zuschlag); else S.e[k] = fund[k]; }
  if (an('stundenlohn') || an('gehalt')) S.e.lohnart = fund.lohnart;
  if (an('stkl') && !an('faktor')) S.e.faktor = 0;
  if (an('kasse')) { S.e.kv = 'gesetzlich'; S.e.zusatz = ''; }
  sichern(); zweck = 'plan'; fund = null; const t = n === 1 ? '1 Angabe übernommen.' : n + ' Angaben übernommen.';
  if (schritt != null) { schritt = 1; assistent(true); toast(t + ' Geh die Schritte kurz durch.'); } else { schliesse(); zeichne(); toast(t); }
}
function scanStart() {
  if (W3) W3.vorladen();
  zweck = 'plan';
  blatt(titel('Dienstplan einlesen') + `<label class="f"><span>Dein Name im Plan (falls mehrere Leute darauf stehen)</span><input data-n="name" value="${esc(S.e.name)}" autocomplete="off" placeholder="z. B. Müller, Anna"></label>
  <p class="leise" style="margin:6px 0 14px">Am besten klappt es bei gutem Licht, gerade von oben und mit den Tageszahlen im Bild.</p>` + quellen());
}
const b64 = datei => new Promise((ok, nein) => { const r = new FileReader(); r.onload = () => ok(r.result.slice(r.result.indexOf(',') + 1)); r.onerror = () => nein(new Error('Diese Datei kann die App nicht lesen.')); r.readAsDataURL(datei); });
const pause = () => new Promise(r => setTimeout(r, 60));
async function lesePdf(datei) {
  const nr = ++lauf;
  blatt(titel('PDF wird geöffnet') + eule() + '<div class="dreh"></div>', true); await pause();
  try {
    if (!LESER) throw new Error('PDFs einlesen geht nur in der App auf dem Handy.');
    if (datei.size > 30e6) throw new Error('Diese PDF ist zu groß. Bis 30 MB klappt es.');
    const d = await b64(datei); if (nr !== lauf) return;
    const n = await LESER.pdfOeffnen(d); if (nr !== lauf) return;
    if (n === -1) throw new Error('Diese PDF ist mit einem Passwort geschützt. Mach am besten ein Bildschirmfoto davon und wähle es als Bild aus.');
    if (n < 1) throw new Error('Diese PDF kann die App nicht öffnen.');
    if (n === 1) return pdfSeite(0);
    blatt(titel('Welche Seite?') + `<p class="leise">Die PDF hat ${n} Seiten. Tippe auf die Seite mit ${zweck === 'lohn' ? 'deiner Lohnabrechnung' : 'deinem Dienstplan'}.</p><div class="seiten">${Array.from({ length: n }, (_, i) => `<button data-a="seite" data-v="${i}"><img alt="" id="ps${i}">Seite ${i + 1}</button>`).join('')}</div>`, true);
    for (let i = 0; i < n; i++) { await pause(); if (nr !== lauf || !$('#ps' + i)) return; const s = await LESER.pdfSeite(i, 420); if (s && $('#ps' + i)) $('#ps' + i).src = 'data:image/jpeg;base64,' + s; }
  } catch (x) { if (nr === lauf) scanFehler(x); }
}
async function pdfSeite(i) {
  const nr = ++lauf; blatt(titel(zweck === 'lohn' ? 'Abrechnung wird gelesen' : 'Dienstplan wird gelesen') + eule() + '<div class="dreh"></div>', true); await pause(); if (nr !== lauf) return;
  const s = await LESER.pdfSeite(i, 3600); if (nr !== lauf) return; if (!s) return scanFehler(new Error('Diese Seite kann die App nicht lesen.'));
  const r = atob(s), u = new Uint8Array(r.length); for (let k = 0; k < r.length; k++) u[k] = r.charCodeAt(k);
  await lies(new Blob([u], { type: 'image/jpeg' }));
}
function scanFehler(x) { console.warn(x); blatt(titel('Das hat nicht geklappt') + eule() + `<p style="margin:14px 0">${esc(x.message)}</p><button class="knopf" data-a="nochmal">Andere Datei oder Foto versuchen</button>`); }
async function scanne(datei) {
  const nr = ++lauf;
  blatt(titel('Dienstplan wird gelesen') + eule() + '<div class="dreh"></div><p class="leise" style="text-align:center">Das dauert ein paar Sekunden.</p>', true);
  try {
    let bild = await ladeBild(datei), best = null;
    for (const v of W3 ? await W3.folge(bild) : [0, 1, 3, 2]) {
      const c = v ? drehe(bild, v) : bild, W = await ocr(c); if (nr !== lauf) return;
      const r = Plan.erkenne(W, { name: S.e.name, arten: S.arten }), q = r.wochenplan ? 40 : r.tage.length || (r.brauchtZeile ? 10 : 0);
      if (!best || q > best.q) best = { q, c, W };
      if (q >= 5) break;
    }
    // Schräg fotografierte Wochenpläne gerade drehen und noch einmal lesen
    const w = Plan.erkenne(best.W, { name: S.e.name, arten: S.arten });
    if (w.typ === 'wochen' && Math.abs(w.schraeg) > 0.045) {
      const g = -Math.atan(w.schraeg), a = best.c, si = Math.abs(Math.sin(g)), co = Math.cos(g), [c, x] = leinwand(a.width * co + a.height * si, a.width * si + a.height * co);
      x.imageSmoothingQuality = 'high'; x.translate(c.width / 2, c.height / 2); x.rotate(g); x.drawImage(a, -a.width / 2, -a.height / 2);
      const W = await ocr(c); if (nr !== lauf) return;
      const n = Plan.erkenne(W, { name: S.e.name, arten: S.arten }); if (n.typ === 'wochen' && n.wochen >= w.wochen) best = { q: 21, c, W };
    }
    scan = { bild: best.c, W: best.W, zeile: null };
    await auswerten(nr);
  } catch (x) {
    if (nr === lauf) scanFehler(x);
  }
}
async function auswerten(nr) {
  const r = Plan.erkenne(scan.W, { name: S.e.name, arten: S.arten, zeile: scan.zeile });
  if (r.typ === 'reihe' || r.typ === 'gitter') await nachlesen(r);
  if (r.typ === 'wochen') { await wochenNachlesen(r); r.woche1 = 0; r.dauer = '3'; }
  if (nr !== lauf) return;
  scan.r = r; scan.j = r.j; scan.m = r.m; pruefen();
}

// Zeichen in einer Zelle freistellen: Alles, was den Zellrand berührt (Gitterlinien, Nachbarfelder), fällt weg
function tinte(z, bild = scan.bild, H = 0) {
  const x0 = Math.max(0, Math.round(z.x0)), y0 = Math.max(0, Math.round(z.y0)), b = Math.min(bild.width, Math.round(z.x1)) - x0, t = Math.min(bild.height, Math.round(z.y1)) - y0;
  if (b < 8 || t < 8) return null;
  const p = bild.getContext('2d').getImageData(x0, y0, b, t).data, g = new Uint8Array(b * t), hist = new Array(256).fill(0);
  for (let i = 0; i < g.length; i++) { g[i] = (p[i * 4] * 3 + p[i * 4 + 1] * 6 + p[i * 4 + 2]) / 10; hist[g[i]]++; }
  let s = 0, hell = 255; for (; hell > 0 && s < g.length * 0.4; hell--) s += hist[hell];
  const gr = hell * 0.7, gut = new Uint8Array(g.length), da = new Uint8Array(g.length), st = [];
  let schnitt = false, n = 0, ax = b, bx = -1, ay = t, by = -1;
  for (let i = 0; i < g.length; i++) {
    if (da[i] || g[i] >= gr) continue;
    const teil = []; let rand = false, l = b, r = 0, o = t, u = 0; st.push(i); da[i] = 1;
    while (st.length) {
      const q = st.pop(), x = q % b, y = (q - x) / b; teil.push(q);
      if (x < l) l = x; if (x > r) r = x; if (y < o) o = y; if (y > u) u = y;
      if (x === 0 || y === 0 || x === b - 1 || y === t - 1) rand = true;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= b || Y >= t) continue; const k = Y * b + X; if (!da[k] && g[k] < gr) { da[k] = 1; st.push(k); } }
    }
    const linie = (r - l < b * 0.08 && u - o > t * 0.7) || (u - o < t * 0.1 && r - l > b * 0.7);
    if (rand && !linie && teil.length > b * t * 0.008 && u - o > t * 0.25 && u - o < t * 0.85 && r - l > b * 0.12 && r - l < b * 0.85 && (o + u) / 2 > t * 0.2 && (o + u) / 2 < t * 0.8) schnitt = true;
    if (rand || linie || teil.length < (H ? H * H * 0.015 : Math.max(6, b * t * 0.0015))) continue;
    n += teil.length; for (const q of teil) gut[q] = 1;
    if (l < ax) ax = l; if (r > bx) bx = r; if (o < ay) ay = o; if (u > by) by = u;
  }
  if (n < (H ? H * H * 0.03 : Math.max(8, b * t * 0.004))) return schnitt ? { schnitt } : null;
  const w = bx - ax + 1, h = by - ay + 1;
  // Kopie nur mit den freigestellten Zeichen und ihrem weichen Rand
  const [c, x] = leinwand(w + 6, h + 6), im = x.getImageData(0, 0, w + 6, h + 6);
  for (let y = -3; y < h + 3; y++) for (let q = -3; q < w + 3; q++) {
    const X = ax + q, Y = ay + y; if (X < 0 || Y < 0 || X >= b || Y >= t) continue;
    let nah = 0; for (let dy = -2; dy <= 2 && !nah; dy++) for (let dx = -2; dx <= 2; dx++) { const U = X + dx, V = Y + dy; if (U >= 0 && V >= 0 && U < b && V < t && gut[V * b + U]) { nah = 1; break; } }
    const v = nah ? Math.min(255, g[Y * b + X] * 255 / hell) : 255, k = ((y + 3) * (w + 6) + q + 3) * 4; im.data[k] = im.data[k + 1] = im.data[k + 2] = v;
  }
  x.putImageData(im, 0, 0);
  return { c, w: w + 6, h: h + 6, strich: h < t * 0.2 && w > h * 1.6 && w < b * 0.6 };
}
// Zellen ohne sicheren Treffer vergrößert noch einmal lesen
async function nachlesen(r) {
  const off = r.tage.filter(t => !t.eintrag || t.eintrag.unklar || t.eintrag.unbekannt).map(t => ({ t, k: r.typ === 'gitter' ? null : tinte(t.zelle) })).filter(o => o.k);
  for (const o of off) if (o.k.strich) o.t.eintrag = Plan.deute('-', S.arten);
  if (!off.length) return;
  for (const o of off) if (o.k.schnitt && !o.t.eintrag) o.t.eintrag = { roh: '', dienste: [], unklar: true };
  for (const art of [0, 1]) {
    const rest = off.filter(o => o.k.c && (!o.t.eintrag || o.t.eintrag.unklar || o.t.eintrag.unbekannt)); if (!rest.length) return;
    const H = 72, Z = 150, [c, x] = leinwand(900, Z * rest.length + 40); x.imageSmoothingQuality = 'high';
    rest.forEach((o, i) => {
      const k = o.k, f = Math.min(H / k.h, 780 / k.w), y = 20 + i * Z + 30;
      x.filter = art ? 'contrast(1.6)' : 'none';
      // Zweiter Versuch: Zeichen dreimal nebeneinander, einzelne Buchstaben werden sonst leicht übersehen
      for (let n = 0; n < (art ? 3 : 1) && (n + 1) * (k.w * f + 30) < 880; n++) x.drawImage(k.c, 40 + n * (k.w * f + 14), y, k.w * f, k.h * f);
      x.filter = 'none';
    });
    let W; try { W = await ocr(c); } catch (e) { console.warn(e); return; }
    if (window.testProtokoll) window.testProtokoll(c, W);
    rest.forEach((o, i) => {
      const ws = W.filter(w => { const m = w.y + w.h / 2 - 20; return m >= i * Z && m < (i + 1) * Z; }).sort((a, b) => a.x - b.x); if (!ws.length) return;
      let t = ws.map(w => w.t).join(' ');
      if (art) {
        // Dreifach gezeigte Zeichen wieder auf eines zurückführen
        const z = {}; ws.forEach(w => { z[w.t] = (z[w.t] || 0) + 1; });
        const alle = ws.map(w => w.t).join('').toUpperCase(), e1 = s => { for (let l = 1; l <= s.length / 2; l++) if (s.length % l === 0 && s.slice(0, l).repeat(s.length / l) === s) return s.slice(0, l); return null; };
        const m = [...new Set(alle)].map(q => [q, alle.split(q).length - 1]).sort((p, q) => q[1] - p[1])[0];
        t = e1(alle) || (alle.length === 3 && m[1] === 2 ? m[0] : null) || Object.keys(z).sort((a, b) => z[b] - z[a])[0]; t = e1(t) || t;
      }
      const e = Plan.deute(t, S.arten); if (e && (!e.unklar || !o.t.eintrag) && !(e.unbekannt && o.t.eintrag && o.t.eintrag.unbekannt)) o.t.eintrag = e;
    });
  }
  for (const o of off) if (!o.t.eintrag) o.t.eintrag = { roh: '', dienste: [], unklar: true };
}

// Wochenplan: Uhrzeiten, die nicht zur Dauer daneben passen, vergrößert noch einmal lesen
async function wochenNachlesen(r) {
  for (const art of [0, 1]) {
    const rest = r.felder.filter(f => !f.ok && (!art || f.soll.length || !f.von || !f.bis)); if (!rest.length) break;
    const Z = 150, [c, x] = leinwand(1000, Z * rest.length + 40); x.imageSmoothingQuality = 'high'; x.filter = art ? 'contrast(1.6)' : 'none';
    rest.forEach((f, i) => { const z = f.zelle, w = z.x1 - z.x0, h = z.y1 - z.y0, g = Math.min((art ? 60 : 84) / h, 900 / w); x.drawImage(scan.bild, z.x0, z.y0, w, h, 50, 20 + i * Z + 30, w * g, h * g); });
    let W; try { W = await ocr(c); } catch (e) { console.warn(e); break; }
    if (window.testProtokoll) window.testProtokoll(c, W);
    rest.forEach((f, i) => {
      const t = W.filter(w => { const m = w.y + w.h / 2 - 20; return m >= i * Z && m < (i + 1) * Z; }).sort((a, b) => a.x - b.x).map(w => w.t).join(' '), n = Plan.feldPruefen(Object.assign({ soll: f.soll }, Plan.feldZeit(t)));
      if (n.ok || (n.von && n.bis && !(f.von && f.bis)) || ((n.von || n.bis) && !f.von && !f.bis)) Object.assign(f, { von: n.von, bis: n.bis, roh: t });
      Plan.feldPruefen(f);
    });
  }
  Plan.wochenFertig(r);
}

const revTag = t => { const d = new Date(t.datum + 'T12:00'), v = (scan.j - scan.r.j) * 12 + scan.m - scan.r.m; return v ? new Date(d.getFullYear(), d.getMonth() + v, d.getDate(), 12) : d; };
function planZeile(t, i) {
  const d = scan.r.typ === 'wochen' ? null : revTag(t), wo = d ? `am ${d.getDate()}.${d.getMonth() + 1}.` : `${WT7[t.wt]}, ${t.woche + 1}. Woche`, e = t.eintrag, x = e && e.dienste[0], frage = e && (e.unbekannt || e.unklar);
  const wert = e && e.dienste.length > 1 ? '*' : x ? (x.k && gleich(x) ? x.k : '*') : '';
  return `<div class="pz ${frage ? 'frage' : ''}"><span>${d ? `<b>${WTAGE[d.getDay()]}</b> ${d.getDate()}.${d.getMonth() + 1}.` : `<b>${WT7[t.wt].slice(0, 2)}</b>`}</span><select data-p="${i}" aria-label="Dienst ${wo}">${frage ? `<option value="?" selected>${e.unbekannt ? 'Kürzel „' + esc(e.unbekannt) + '“?' : 'Nicht lesbar, bitte wählen'}</option>` : ''}<option value="" ${wert === '' && !frage ? 'selected' : ''}>${e && e.frei || scan.leerFrei !== false ? 'Frei' : '–'}</option>${wert === '*' ? `<option value="*" selected>${e.dienste.map(y => (y.k ? esc(y.k) + ' ' : '') + y.von + '–' + y.bis).join(' und ')}</option>` : ''}${S.arten.filter(a => a.art !== 'frei').map(a => `<option value="${esc(a.k)}" ${a.k === wert ? 'selected' : ''}>${esc(a.k)} · ${esc(a.name)}${a.von ? ' ' + a.von + '–' + a.bis : ''}</option>`).join('')}<option value="+">Andere Uhrzeit …</option></select></div>`;
}

// ---------- Wochenplan mit Startdatum ----------
const WT7 = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];
const DAUER = [['0', 'Nur einmal'], ['3', '3 Monate lang'], ['6', '6 Monate lang'], ['12', 'Ein Jahr lang']];
const mittag = k => new Date(k + 'T12:00'), plusTage = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, 12);
// Alle Kalendertage, die der Plan füllt. Die Startwoche zählt ab ihrem Montag, Tage vor dem Start bleiben frei.
function wochenTage(r) {
  const ab = mittag(r.start), mo = plusTage(ab, -((ab.getDay() + 6) % 7)), heute = mittag(Lohn.iso(new Date())), l = [];
  let ende = plusTage(mo, (r.wochen - r.woche1) * 7 - 1);
  // Bei Wiederholung zählt die Dauer ab heute, wenn der Plan schon läuft
  if (r.dauer !== '0') { const v = ab > heute ? ab : heute, e = new Date(v.getFullYear(), v.getMonth() + +r.dauer, v.getDate(), 12); if (e > ende) ende = e; }
  for (let i = 0, d = mo; d <= ende; d = plusTage(mo, ++i)) if (d >= ab) l.push({ k: Lohn.iso(d), t: r.tage[((r.woche1 + Math.floor(i / 7)) % r.wochen) * 7 + i % 7] });
  return l;
}
const istArbeit = d => d.art === 'arbeit', bleibt = d => d.art === 'urlaub' || d.art === 'krank';
const leerWahl = () => scan.r.tage.some(t => !t.eintrag) ? `<label class="sch"><span>Leere Tage als „Frei“ eintragen</span><input type="checkbox" id="pLeer" ${scan.leerFrei !== false ? 'checked' : ''}></label>` : '';
const freiText = n => n ? ` und ${n === 1 ? '1 freier Tag' : n + ' freie Tage'}` : '';
function pruefenWochen() {
  const r = scan.r, pos = $('#inhalt').scrollTop, l = r.start ? wochenTage(r) : [], n = l.reduce((s, x) => s + (x.t.eintrag && !x.t.eintrag.unklar && !x.t.eintrag.unbekannt && !(S.tage[x.k] || []).some(bleibt) ? x.t.eintrag.dienste.length : 0), 0);
  const unklar = r.tage.filter(t => t.eintrag && (t.eintrag.unklar || t.eintrag.unbekannt)).length, alt = l.filter(x => (S.tage[x.k] || []).some(istArbeit)).length, ende = l.length ? mittag(l[l.length - 1].k) : null;
  const wahl = (id, o, v) => `<select id="${id}">${o.map(([k, t]) => `<option value="${k}" ${k === String(v) ? 'selected' : ''}>${t}</option>`).join('')}</select>`;
  blatt(titel('Stimmt das so?') + `<div class="streifen" id="streifen"></div>
  <p class="leise">Das ist ein Wochenplan mit ${r.wochen === 1 ? 'einer Woche' : r.wochen + ' Wochen'}.</p>
  <label class="f"><span>Ab wann gilt der Plan?</span><input type="date" id="wStart" value="${r.start}"></label>${r.startSicher ? '' : '<div class="hin">Das Startdatum konnte ich nicht sicher lesen. Bitte prüfe es.</div>'}
  ${r.wochen > 1 ? `<label class="f"><span>Mit welcher Woche geht es los?</span>${wahl('wErste', Array.from({ length: r.wochen }, (_, i) => [String(i), `${i + 1}. Woche`]), r.woche1)}</label>` : ''}
  <label class="f"><span>Wie lange eintragen?</span>${wahl('wDauer', DAUER, r.dauer)}</label>
  ${ende ? `<p class="leise">Eingetragen wird bis ${ende.getDate()}.${ende.getMonth() + 1}.${ende.getFullYear()}.${r.dauer !== '0' ? ' Der Plan wiederholt sich bis dahin.' : ''}</p>` : ''}
  ${alt ? `<div class="hin">An ${alt === 1 ? 'einem Tag' : alt + ' Tagen'} in dieser Zeit stehen schon Dienste. Sie werden durch diesen Plan ersetzt. Urlaub und Krankheit bleiben stehen.</div>` : ''}
  ${unklar ? `<div class="hin">${unklar === 1 ? 'Ein Tag ist' : unklar + ' Tage sind'} nicht sicher lesbar und unten markiert.</div>` : ''}
  ${leerWahl()}
  ${Array.from({ length: r.wochen }, (_, w) => `<h3 class="wochenkopf">${w + 1}. Woche</h3>${r.summeFalsch[w] && !r.tage.some(t => t.woche === w && t.geaendert) ? '<div class="hin">Die Stunden passen nicht zur Summe auf dem Plan. Bitte vergleiche diese Woche.</div>' : ''}${r.tage.map((t, i) => t.woche === w ? planZeile(t, i) : '').join('')}`).join('')}
  <div class="unten"><button class="knopf" data-a="uebernehmen" ${n ? '' : 'disabled'}>${n === 1 ? '1 Dienst' : n + ' Dienste'} in den Kalender übernehmen</button></div>`, true);
  $('#inhalt').scrollTop = pos; streifen();
}
function uebernehmenWochen() {
  const r = scan.r, l = wochenTage(r); let n = 0, fr = 0, ohne = 0, erster = null; const heute = Lohn.iso(new Date());
  for (const { k, t } of l) {
    const e = t.eintrag, alt = S.tage[k] || [];
    if (e && (e.unklar || e.unbekannt)) { ohne++; continue; }
    if (alt.some(bleibt)) continue;
    if (e && e.dienste.length) { S.tage[k] = e.dienste.map(d => Object.assign({}, d)); n += e.dienste.length; if (!erster || erster < heute) erster = k; } else if ((e && e.frei) || scan.leerFrei !== false) { S.tage[k] = [freiTag()]; fr++; } else delete S.tage[k];
  }
  const z = mittag(erster || r.start); sichern(); J = z.getFullYear(); M = z.getMonth() + 1; gewaehlt = erster; schliesse(); sicht = 'kalender'; zeichne(true);
  toast(`${n === 1 ? '1 Dienst' : n + ' Dienste'}${freiText(fr)} übernommen.` + (ohne ? ` ${ohne} offene Tage ausgelassen.` : ''));
}
function pruefen() {
  const r = scan.r, pos = $('#inhalt').scrollTop;
  if (r.typ === 'wochen') return pruefenWochen();
  if (!r.typ) return blatt(titel('Kein Dienstplan erkannt') + eule() + '<p style="margin:14px 0">' + (r.wochenplan ? 'Das sieht nach einem Wochenplan aus, aber ich konnte „1. Woche“, „2. Woche“ und so weiter nicht lesen. Fotografiere den Plan bitte noch einmal näher und gerade von oben, mit den Überschriften im Bild.' : 'Ich habe in diesem Bild keine Tage gefunden. Achte darauf, dass die Zahlen der Tage scharf und ganz im Bild sind.') + '</p><button class="knopf" data-a="nochmal">Anderes Foto versuchen</button>');
  if (r.brauchtZeile) return blatt(titel('Welche Zeile ist deine?') + `<p class="leise">${S.e.name ? `„${esc(S.e.name)}“ habe ich im Plan nicht gefunden.` : 'Im Plan stehen mehrere Zeilen.'}</p><div class="wahl">${r.zeilen.map((z, i) => `<button data-a="zeile" data-v="${i}">${esc(z.name)}</button>`).join('')}</div><button class="knopf hell" data-a="nochmal">Anderes Foto versuchen</button>`, true);
  const unb = [...new Set(r.tage.filter(t => t.eintrag && t.eintrag.unbekannt).map(t => t.eintrag.unbekannt))], unklar = r.tage.filter(t => t.eintrag && t.eintrag.unklar).length;
  const n = r.tage.reduce((s, t) => s + (t.eintrag ? t.eintrag.dienste.length : 0), 0);
  const monate = []; const jetzt = new Date(); for (let o = -6; o <= 12; o++) { const d = new Date(jetzt.getFullYear(), jetzt.getMonth() + o, 1); monate.push([d.getFullYear() + '-' + (d.getMonth() + 1), MONATE[d.getMonth()] + ' ' + d.getFullYear()]); }
  const akt = scan.j + '-' + scan.m; if (!monate.some(m => m[0] === akt)) monate.unshift([akt, MONATE[scan.m - 1] + ' ' + scan.j]);
  blatt(titel('Stimmt das so?') + `<div class="streifen" id="streifen"></div>
  <label class="f"><span>Monat</span><select id="pMonat">${monate.map(([v, t]) => `<option value="${v}" ${v === akt ? 'selected' : ''}>${t}</option>`).join('')}</select></label>${r.monatSicher ? '' : '<div class="hin">Den Monat konnte ich nicht lesen. Bitte prüfe ihn.</div>'}
  ${r.zeilenName ? `<p class="leise">Gelesene Zeile: <b>${esc(r.zeilenName)}</b> <button data-a="andere" style="text-decoration:underline;padding:12px 6px">ändern</button></p>` : ''}
  ${unb.map(k => `<div class="hin">Das Kürzel <b>${esc(k)}</b> kenne ich noch nicht.<button class="knopf hell" style="margin-top:8px" data-a="lerne" data-v="${esc(k)}">Uhrzeit für ${esc(k)} eintragen</button></div>`).join('')}
  ${unklar ? `<div class="hin">${unklar === 1 ? 'Ein Feld war' : unklar + ' Felder waren'} nicht lesbar und ${unklar === 1 ? 'ist' : 'sind'} unten markiert.</div>` : ''}
  ${leerWahl()}
  <div>${r.tage.map(planZeile).join('')}</div>
  <div class="unten"><button class="knopf" data-a="uebernehmen" ${n ? '' : 'disabled'}>${n === 1 ? '1 Eintrag' : n + ' Einträge'} in den Kalender übernehmen</button></div>`, true);
  $('#inhalt').scrollTop = pos; streifen();
}
const gleich = d => { const a = artVon(d.k); return a && (a.art !== 'arbeit' || (a.von === d.von && a.bis === d.bis)); };
function streifen() {
  const r = scan.r, b = scan.bild, T = r.tage; if (!T.length) return; let c, x;
  if (r.typ === 'reihe') {
    // Kopfzeile und eigene Zeile übereinander, der Neigung folgend
    const a = T[0].zelle, e = T[T.length - 1].zelle, h = Math.min(a.y1 - a.y0, r.H * 6), f = 30 / r.H, kh = r.H * 1.7;
    [c, x] = leinwand((e.x1 - a.x0) * f, (h + kh) * f);
    for (const t of T) {
      const z = t.zelle, w = z.x1 - z.x0, X = (z.x0 - a.x0) * f;
      x.drawImage(b, t.kopf.x - w / 2, t.kopf.y - kh / 2, w, kh, X, 0, w * f, kh * f); x.drawImage(b, z.x0, z.y0, w, h, X, kh * f, w * f, h * f);
    }
  } else { const f = Math.min(1, 1100 / b.width); [c, x] = leinwand(b.width * f, b.height * f); x.drawImage(b, 0, 0, c.width, c.height); }
  c.style.height = (r.typ === 'reihe' ? Math.min(110, c.height) : 260) + 'px'; $('#streifen').append(c);
}
function uebernehmen() {
  if (scan.r.typ === 'wochen') return uebernehmenWochen();
  let n = 0, fr = 0, erster = null, ohne = 0;
  for (const t of scan.r.tage) {
    const e = t.eintrag, k = Lohn.iso(revTag(t));
    // Leere Felder ändern nichts, was schon eingetragen ist
    if (!e) { if (scan.leerFrei !== false && !(S.tage[k] || []).length) { S.tage[k] = [freiTag()]; fr++; } continue; }
    if (e.unbekannt || e.unklar) { ohne++; continue; }
    if (e.dienste.length) { S.tage[k] = e.dienste.map(d => Object.assign({}, d)); n += e.dienste.length; erster = erster || k; } else { S.tage[k] = [freiTag()]; fr++; }
  }
  sichern(); J = scan.j; M = scan.m; gewaehlt = erster; schliesse(); sicht = 'kalender'; zeichne(true);
  toast(`${n === 1 ? '1 Eintrag' : n + ' Einträge'}${freiText(fr)} übernommen.` + (ohne ? ` ${ohne} offene Felder ausgelassen.` : ''));
}

// ---------- Bedienung ----------
const A = {
  sicht(v) { if (v === 'foto') return scanStart(); sicht = v; zeichne(true); },
  monat(v) { const d = new Date(J, M - 1 + +v, 1); J = d.getFullYear(); M = d.getMonth() + 1; zeichne(); },
  tag(v) { gewaehlt = v; zeichne(); },
  lohn() { sicht = 'einstellungen'; offen.lohn = true; zeichne(true); },
  bearbeite(v) { const i = +v, a = S.arten.find(x => x.art === 'arbeit'); ed = { tag: gewaehlt, i, d: i >= 0 ? kopie(S.tage[gewaehlt][i]) : a ? { k: a.k, art: 'arbeit', von: a.von, bis: a.bis, pause: a.pause } : { k: '', art: 'arbeit', von: '', bis: '' } }; editor(); },
  freitag() { S.tage[gewaehlt] = [freiTag()]; sichern(); zeichne(); },
  edart(v) { edLesen(); const a = v === '@frei' ? freiTag() : artVon(v); Object.assign(ed.d, a ? { k: a.k, art: a.art, von: a.von, bis: a.bis, pause: a.pause } : { k: '', art: 'arbeit' }); editor(); },
  edok() {
    edLesen(); const d = ed.d; if (d.art === 'arbeit' && (!d.von || !d.bis || d.von === d.bis)) return toast('Bitte Anfang und Ende eintragen.');
    if (ed.scan != null) { const t = ed.scan, s = ed.stand; ed = null; scan = s; scan.r.tage[t].eintrag = istFrei(d) ? { roh: '', dienste: [], frei: true } : { roh: '', dienste: [d] }; scan.r.tage[t].geaendert = true; return pruefen(); }
    let l = [...(S.tage[ed.tag] || [])]; if (ed.i >= 0) l[ed.i] = d; else l.push(d);
    // Frei und Dienst am selben Tag schließen sich aus: Es gilt, was zuletzt gewählt wurde
    const weg = istFrei(d) ? l.filter(x => x !== d) : []; l = istFrei(d) ? [d] : l.filter(x => !istFrei(x));
    S.tage[ed.tag] = l; sichern(); schliesse(); zeichne(); if (weg.length) toast('Der Tag ist jetzt frei. Der Eintrag davor wurde ersetzt.');
  },
  edweg() { const l = S.tage[ed.tag]; l.splice(ed.i, 1); if (!l.length) delete S.tage[ed.tag]; sichern(); schliesse(); zeichne(); },
  art(v) { artEditor(+v); },
  farbe(v, b) { $('#aFarbe').dataset.f = v; for (const k of $('#aFarbe').children) k.style.outline = k === b ? '3px solid var(--text)' : ''; for (const k of $('#aFarbe').children) k.style.outlineOffset = '2px'; },
  artok(v) {
    const n = +v, k = $('#aK').value.trim(), art = $('#aArt').value, von = $('#aVon').value, bis = $('#aBis').value, p = $('#aPause').value.trim();
    if (!k) return toast('Bitte ein Kürzel eintragen.');
    if (S.arten.some((a, i) => i !== n && a.k.toUpperCase() === k.toUpperCase())) return toast('Dieses Kürzel gibt es schon.');
    if (art === 'arbeit' && (!von || !bis || von === bis)) return toast('Bitte Anfang und Ende eintragen.');
    const alt = n >= 0 ? S.arten[n] : {}, a = Object.assign({}, alt, { k, name: $('#aName').value.trim() || 'Dienst ' + k, art, farbe: $('#aFarbe').dataset.f });
    if (art === 'arbeit') Object.assign(a, { von, bis, pause: p === '' ? '' : lesZahl(p) }); else { delete a.von; delete a.bis; delete a.pause; }
    // Umbenanntes Kürzel auch in schon eingetragenen Diensten mitziehen
    if (n >= 0) { S.arten[n] = a; if (alt.k !== k) for (const t in S.tage) for (const d of S.tage[t]) if (d.k === alt.k) d.k = k; } else S.arten.splice(S.arten.filter(x => x.art === 'arbeit').length, 0, a);
    sichern();
    if (scan) { for (const t of scan.r.tage) if (t.eintrag && t.eintrag.unbekannt) { const e = Plan.deute(t.eintrag.roh, S.arten); if (e) t.eintrag = e; } return pruefen(); }
    schliesse(); zeichne();
  },
  artweg(v) { S.arten.splice(+v, 1); sichern(); schliesse(); zeichne(); },
  zu() { if (zweck === 'lohn' && schritt != null) { if (LESER) LESER.aufraeumen(); zweck = 'plan'; fund = null; lauf++; return assistent(true); } if (ed && ed.scan != null) { scan = ed.stand; ed = null; return pruefen(); } if (scan && $('#aK')) return pruefen(); schliesse(); zeichne(); },
  kamera() { $('#fKamera').value = ''; $('#fKamera').click(); }, bild() { $('#fBild').value = ''; $('#fBild').click(); },
  pdf() { $('#fPdf').value = ''; $('#fPdf').click(); }, seite(v) { pdfSeite(+v); },
  einrichten() { schritt = 0; assistent(true); },
  zurueck() { schritt--; assistent(true); }, spaeter: eingerichtet,
  weiter() {
    if (schritt === 1 && !lohnDa()) return toast(S.e.lohnart === 'fest' ? 'Bitte trag dein Monatsgehalt ein.' : 'Bitte trag deinen Stundenlohn ein.');
    if (schritt < SCHRITTE.length - 1) { schritt++; return assistent(true); }
    eingerichtet(); toast('Fertig. Tippe unten auf „Foto“, um deinen Dienstplan einzulesen.');
  },
  design(v) { S.e.design = v; sichern(); thema(); zeichne(); },
  installieren() { W3.installieren(); },
  update() { toast('Ich schaue nach …'); N.updateSuchen(); }, apk() { N.apkHolen(); },
  zettel: lohnStart, lohnOk,
  nochmal() { if (zweck === 'lohn') return lohnStart(); schliesse(); scanStart(); },
  async zeile(v) { scan.zeile = scan.r.zeilen[+v].y; await auswerten(lauf); },
  andere() { scan.r.brauchtZeile = true; pruefen(); },
  lerne(v) { artEditor(-1, { k: v }); },
  uebernehmen,
  export() { const n = 'JustWork-' + heute() + '.json', t = JSON.stringify(S); if (N) return toast(N.exportFile(n, t) ? 'Gespeichert unter Dokumente/JustWork.' : 'Speichern hat nicht geklappt.'); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([t])); a.download = n; a.click(); },
  import() { $('#fDaten').value = ''; $('#fDaten').click(); },
  leeren() { const n = Object.values(S.tage).reduce((s, l) => s + l.length, 0); blatt(titel('Alle Dienste löschen?') + `<p style="margin-bottom:14px">${n} eingetragene Dienste werden gelöscht. Lohn, Steuer und Dienstarten bleiben.</p><button class="knopf" data-a="leerenJa">Dienste löschen</button><button class="knopf hell" data-a="zu">Abbrechen</button>`); },
  leerenJa() { S.tage = {}; sichern(); schliesse(); zeichne(); toast('Alle Dienste gelöscht.'); }
};
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b && !b.disabled) A[b.dataset.a](b.dataset.v, b); });
document.addEventListener('toggle', e => { if (e.target.dataset && e.target.dataset.d) offen[e.target.dataset.d] = e.target.open; }, true);
const setz = (k, v) => { const p = k.split('.'), l = p.pop(); p.reduce((o, x) => o[x], S.e)[l] = v; };
document.addEventListener('input', e => { if (e.target.dataset.n) { S.e.name = e.target.value.trim(); sichern(); } });
document.addEventListener('change', e => {
  const t = e.target, d = t.dataset;
  if (t.id === 'fKamera' || t.id === 'fBild') { if (t.files[0]) lies(t.files[0]); return; }
  if (t.id === 'fPdf') { if (t.files[0]) lesePdf(t.files[0]); return; }
  if (d.az) { const [i, k] = d.az.split('.'), a = S.arten[i]; if (t.value && t.value !== a[k === 'von' ? 'bis' : 'von']) { a[k] = t.value; sichern(); } else { t.value = a[k]; toast('Anfang und Ende müssen verschieden sein.'); } return; }
  if (t.id === 'fDaten') { if (t.files[0]) t.files[0].text().then(x => { const n = JSON.parse(x); if (!n.e || !n.tage) throw 0; S = ergaenze(n); sichern(); thema(); zeichne(); toast('Sicherung geladen.'); }).catch(() => toast('Das ist keine JustWork-Sicherung.')); return; }
  if (t.id === 'pLeer') { scan.leerFrei = t.checked; return pruefen(); }
  if (t.id === 'wStart') { if (t.value) { scan.r.start = t.value; scan.r.startSicher = true; } return pruefen(); }
  if (t.id === 'wErste') { scan.r.woche1 = +t.value; return pruefen(); }
  if (t.id === 'wDauer') { scan.r.dauer = t.value; return pruefen(); }
  if (t.id === 'pMonat') { [scan.j, scan.m] = t.value.split('-').map(Number); return pruefen(); }
  if (d.p != null) {
    const x = scan.r.tage[+d.p], a = artVon(t.value);
    if (t.value === '+') { ed = { scan: +d.p, stand: scan, kopf: scan.r.typ === 'wochen' ? `${WT7[x.wt]}, ${x.woche + 1}. Woche` : datumLang(Lohn.iso(revTag(x))), i: -1, d: Object.assign({ k: '', art: 'arbeit', von: '', bis: '', pause: '' }, x.eintrag && x.eintrag.dienste[0]) }; return editor(); }
    if (t.value === '?' || t.value === '*') return;
    x.geaendert = true; x.eintrag = a ? { roh: '', dienste: [{ k: a.k, art: a.art, von: a.von, bis: a.bis, pause: a.pause }] } : { roh: '', dienste: [], frei: true }; return pruefen();
  }
  if (d.z) setz(d.z, lesZahl(t.value)); else if (d.w) setz(d.w, d.w === 'stkl' ? +t.value : t.value); else if (d.s) setz(d.s, t.checked); else if (d.t) { if (t.value) setz(d.t, t.value); } else if (d.kasse != null) S.e.kasse = t.value; else return;
  sichern(); thema();
  // Nach Texteingaben nicht neu aufbauen, sonst verliert das nächste Feld den Cursor
  const text = d.z || d.t;
  if (schritt != null) { if (!text) assistent(); return; }
  if (!text) return zeichne();
  const neu = document.createElement('div'); neu.innerHTML = einstellungen();
  neu.querySelectorAll('details').forEach(x => { const a = document.querySelector(`details[data-d="${x.dataset.d}"] summary`); if (a) a.innerHTML = x.querySelector('summary').innerHTML; });
});
window.justshiftBack = () => { if ($('#blatt').classList.contains('auf')) { if (schritt != null && zweck !== 'lohn') { if (schritt) { A.zurueck(); return true; } if (!S.eingerichtet) return false; } A.zu(); return true; } if (sicht !== 'kalender') { sicht = 'kalender'; zeichne(true); return true; } return false; };
// Aufgerufen von MainActivity.kt
window.justworkUpdate = (s, vonHand) => {
  if (s === 'apk') { neueApk = true; if (sicht === 'einstellungen' && !$('#blatt').classList.contains('auf')) zeichne(); }
  if (vonHand) toast({ aktuell: 'Du hast schon die neueste Version.', apk: 'Es gibt eine neue Version zum Herunterladen.' }[s] || 'Gerade nicht möglich. Hast du Internet?');
};
window.justworkFrei = () => !$('#blatt').classList.contains('auf');
thema(); zeichne(); if (!S.eingerichtet) A.einrichten();
window.justworkLaeuft = true;
