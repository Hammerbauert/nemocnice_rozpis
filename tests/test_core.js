/*
 * Testy jádra (src/core.js) – běží v gjs (GNOME JavaScript), bez prohlížeče:
 *     gjs tests/test_core.js            (spouštět z kořenové složky projektu)
 * Data: tests/fixture.json (z Nepřítomnost.xlsx, viz make_fixture.py)
 *       ukazka/sluzby_listopad2026.txt (služby z listopadového rozpisu)
 */
const GLib = imports.gi.GLib;
const System = imports.system;

const ROOT = (typeof ARGV !== 'undefined' && ARGV[0]) || GLib.get_current_dir();
function read(p) { const [, bytes] = GLib.file_get_contents(ROOT + '/' + p); return new TextDecoder().decode(bytes); }
(0, eval)(read('src/defaults.js'));
(0, eval)(read('src/core.js'));
const C = globalThis.RozpisCore;
const FIX = JSON.parse(read('tests/fixture.json'));
const SERVICES_TXT = read('ukazka/sluzby_listopad2026.txt');

let passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed++; print('  ok   ' + name); } catch (e) { failed++; print('  FAIL ' + name + '\n       ' + e.message + (e.stack ? '\n' + e.stack.split('\n').slice(0, 3).join('\n') : '')); }
}
function eq(a, b, msg) {
  const sa = JSON.stringify(a), sb = JSON.stringify(b);
  if (sa !== sb) throw new Error((msg || 'eq') + ': ' + sa + ' !== ' + sb);
}
function ok(v, msg) { if (!v) throw new Error(msg || 'expected truthy'); }

function novemberMonth(S) {
  const M = C.newMonth(2026, 11);
  M.sheet = FIX.sheets.listopad26;
  M.sheetNext = FIX.sheets.prosinec26;
  const ctx0 = C.makeContext(S, M);
  M.services = C.parseServicesText(SERVICES_TXT, ctx0).services;
  return M;
}

/** Nezávislá kontrola pravidel zadání (nepoužívá checkMonth). */
function verifyRules(ctx, opts) {
  opts = opts || {};
  const errs = [];
  const S = ctx.S, M = ctx.M;
  for (const c of ctx.cal) {
    const dA = M.assign[c.day] || {};
    if (!c.working) {
      for (const k in dA) if (k === 'ODD' ? dA.ODD.ids.length : (dA[k].AM || dA[k].PM)) errs.push(c.day + ': obsazeno o víkendu/svátku ' + k);
      continue;
    }
    const slots = C.daySlots(ctx, c);
    const jipIds = new Set();
    const svcToday = [(M.services[c.day] || {}).ST, (M.services[c.day] || {}).ML];
    const J = M.jipJunior;
    for (const h of C.HALVES) {
      const seen = new Set();
      const jip = [];
      for (const s of slots.filter(s => s.half === h)) {
        if (dA[s.key] && dA[s.key].closed) continue;
        const id = dA[s.key] && dA[s.key][h];
        if (!id) { if (s.mandatory && !(opts.ignoreClinics && s.kind === 'CLINIC')) errs.push(c.day + ' ' + h + ': neobsazeno ' + s.key); continue; }
        const e = ctx.byId[id];
        if (s.kind === 'POS' && s.pos.noService && svcToday.indexOf(id) >= 0) errs.push(c.day + ' ' + h + ': ' + id + ' má službu a je na ' + s.key);
        if (J && id === J && !(s.kind === 'POS' && s.pos.usual === C.JUNIOR)) errs.push(c.day + ' ' + h + ': JIP mladší měsíce na ' + s.key);
        if (seen.has(id)) errs.push(c.day + ' ' + h + ': ' + id + ' dvakrát');
        seen.add(id);
        if (!C.canDo(e, s)) errs.push(c.day + ' ' + h + ': ' + id + ' bez kompetence na ' + s.key);
        if (C.isAbsentHalf(ctx, id, c.day, h)) errs.push(c.day + ' ' + h + ': ' + id + ' nepřítomen');
        if (C.isPostService(ctx, id, c.day)) errs.push(c.day + ' ' + h + ': ' + id + ' po službě');
        if (!C.worksOn(e, c)) errs.push(c.day + ' ' + h + ': ' + id + ' nepracuje v tento den');
        if (s.group === 'JIP') { jip.push(e); jipIds.add(id); }
      }
      if (jip.length < S.jipMin) errs.push(c.day + ' ' + h + ': JIP jen ' + jip.length);
      if (!jip.some(e => C.hasComp(e, 'JIP_ST'))) errs.push(c.day + ' ' + h + ': JIP bez staršího');
    }
    for (const id of (dA.ODD && dA.ODD.ids) || []) {
      if (jipIds.has(id)) errs.push(c.day + ': ' + id + ' na oddělení i JIP');
      if (J && id === J) errs.push(c.day + ': JIP mladší měsíce na oddělení');
    }
  }
  return errs;
}

print('Kalendář');
test('listopad 2026: víkendy a 17. 11. jsou nepracovní (jako šedé řádky ve výstupu)', () => {
  const cal = C.buildCalendar(2026, 11, {});
  eq(cal.filter(c => !c.working).map(c => c.day), [1, 7, 8, 14, 15, 17, 21, 22, 28, 29]);
  eq(cal[0].dowName, 'ne');
  eq(cal[16].holiday, 'Den boje za svobodu a demokracii');
});
test('Velikonoce 2026 a 2027', () => {
  const H26 = C.czechHolidays(2026), H27 = C.czechHolidays(2027);
  eq([H26['4-3'], H26['4-6']], ['Velký pátek', 'Velikonoční pondělí']);
  eq([H27['3-26'], H27['3-29']], ['Velký pátek', 'Velikonoční pondělí']);
});
test('ruční změna dne (volno / pracovní)', () => {
  const cal = C.buildCalendar(2026, 11, { 2: 'off', 7: 'work' });
  eq([cal[1].working, cal[6].working], [false, true]);
});

print('Listy a jména');
test('rozpoznání měsíce z názvu listu', () => {
  eq(C.sheetMonth('listopad26'), { month: 11, year: 2026 });
  eq(C.sheetMonth('duben2026'), { month: 4, year: 2026 });
  eq(C.sheetMonth('červenec26'), { month: 7, year: 2026 });
  eq(C.sheetMonth('červen26'), { month: 6, year: 2026 });
  eq(C.sheetMonth('srpen26q'), { month: 8, year: 2026 });
  eq(C.sheetMonth('Sheet18'), null);
  eq(C.findMonthSheet(FIX.sheetNames, 2026, 11), 'listopad26');
  eq(C.findMonthSheet(FIX.sheetNames, 2027, 4), 'duben27');
  eq(C.findMonthSheet(FIX.sheetNames, 2026, 4), 'duben2026');
  eq(C.guessSheetName(2026, 12), 'prosinec26');
});
test('porovnání jmen (titul, diakritika, zkratka, jiné jméno)', () => {
  const S = C.defaultSettings();
  S.employees.find(e => e.id === 'hajkova').aliases = ['Ceé'];
  const m = C.buildMatcher(S);
  eq(m('Dr. Mušínská').id, 'musinska');
  eq(m('MUDr. Fialová').id, 'fialova');
  eq(m('fia').id, 'fialova');
  eq(m('Ei').id, 'eichlova');
  eq(m('Ceé').id, 'hajkova');
  eq(m('Neznámý'), null);
});

print('Nepřítomnosti (list listopad26)');
const S0 = C.defaultSettings();
const P = C.parseAbsenceSheet(FIX.sheets.listopad26, S0);
const days = id => Object.keys(P.absences[id] || {}).map(Number);
test('všechna jména z tabulky jsou známá', () => eq(P.unknownNames, []));
test('text i samotná barva = nepřítomnost; šedé víkendy ne', () => {
  eq(days('zanova'), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16]);
  eq(days('eichlova'), [12, 13, 24, 25, 26, 27, 28, 29, 30]);
  eq(P.absences.eichlova[13], { label: '', colored: true });
  eq(P.absences.eichlova[12].label, 'Kurz');
  eq(days('fialova'), [16, 18, 19, 20, 23]);
  eq(days('trnena'), [24, 25, 26]);
  eq(days('nemec'), [1, 25, 26, 27]);
  eq(P.absences.simerova[16], { label: 'dov', colored: true });
});
test('ignorované texty („Zákaz dovolených“) nejsou nepřítomnost', () => {
  const model = { name: 't', rows: [[{ v: 'x' }, { v: 'Jíra' }, { v: 'Eichlová' }], [{ v: '1' }, { v: 'Zákaz ' }, { v: 'Dovolených ' }], [{ v: '2' }, { v: 'Dov' }]] };
  const r = C.parseAbsenceSheet(model, S0);
  eq(r.absences, { jira: { 2: { label: 'Dov', colored: false } } });
});
test('neznámé jméno v záhlaví se nahlásí', () => {
  const r = C.parseAbsenceSheet(FIX.sheets.prosinec26, S0);
  eq(r.unknownNames, ['Nemcová', 'Ceé', 'Sykáčková']);
});

print('Sloupec „Stáže, dovolená“');
test('úseky přes víkendy, barvy, navázání na další měsíc', () => {
  const M = novemberMonth(S0);
  const sum = C.absenceSummary(C.makeContext(S0, M));
  const expect = {
    1: ['Něm 1.'], 2: ['Záň 2-16.'], 3: ['Jí 3-4. Prim'], 5: ['Mar 5-10.'], 6: ['Pil 6. NV', 'Jeh 6.'],
    10: ['Jeh 10-12.'], 12: ['Ei 12-13. kurz'], 16: ['Fia 16-23.', 'Šim 16.', 'Erb 16-20.'],
    19: ['Jí 19-20.'], 20: ['Háj 20-23.'], 23: ['Pil 23.'], 24: ['Ei 24-30. (do 6.12.)', 'Trn 24.'],
    25: ['Jí 25-27. čsns', 'Pil 25-26.', 'Něm 25-27. kongres', 'Trn 25-26. kongres'],
  };
  eq(sum, expect);
});
test('ruční úprava: přítomen / jen odpoledne', () => {
  const M = novemberMonth(S0);
  M.absOverrides = { jehlarova: { 6: 'NONE' }, hajkova: { 20: 'PM' } };
  const ctx = C.makeContext(S0, M);
  eq(C.absenceOf(ctx, 'jehlarova', 6), null);
  eq(C.isAbsentHalf(ctx, 'hajkova', 20, 'AM'), false);
  eq(C.isAbsentHalf(ctx, 'hajkova', 20, 'PM'), true);
  const sum = C.absenceSummary(ctx);
  ok(!(sum[6] || []).some(t => t.startsWith('Jeh')), 'Jeh 6. zmizí');
  ok(sum[20].indexOf('Háj 20. (odp.)') >= 0, JSON.stringify(sum[20]));
});

print('Služby');
test('vložení služeb z textu (s datem, dnem v týdnu a záhlavím)', () => {
  const ctx = C.makeContext(S0, C.newMonth(2026, 11));
  const r = C.parseServicesText(SERVICES_TXT, ctx);
  eq(r.problems, []);
  eq(Object.keys(r.services).length, 30);
  eq(r.services[1], { ST: 'fialova', ML: 'musinska' });
  eq(r.services[27], { ST: 'havlikova', ML: 'peprlova' });
});
test('vložení bez data, se zkratkami a prázdným řádkem', () => {
  const ctx = C.makeContext(S0, C.newMonth(2026, 11));
  const r = C.parseServicesText('Fia\tMuš\n\t\nPil;Háj\nXyz\tNěm\n', ctx);
  eq(r.services[1], { ST: 'fialova', ML: 'musinska' });
  eq(r.services[2], { ST: null, ML: null });
  eq(r.services[3], { ST: 'pilarova', ML: 'hajkova' });
  eq(r.services[4], { ST: null, ML: 'nemec' });
  eq(r.problems.length, 1);
});
test('listopadové služby z obrázku jsou podle pravidel v pořádku', () => {
  const M = novemberMonth(S0);
  const probs = C.checkMonth(C.makeContext(S0, M)).filter(p => p.key && p.key.startsWith('S:'));
  eq(probs, []);
});
test('kontrola služeb najde chyby', () => {
  const M = novemberMonth(S0);
  M.services[2] = { ST: 'fialova', ML: 'zanova' };   // Fia 1. i 2.; Záň nepřítomna; Fia ST i ML ne
  M.services[3] = { ST: 'nemec', ML: 'nemec' };      // Něm bez ST; stejný lékař
  const msgs = C.checkMonth(C.makeContext(S0, M)).filter(p => p.key && p.key.startsWith('S:')).map(p => p.day + ' ' + p.msg);
  ok(msgs.some(m => m.startsWith('2 ') && m.includes('předchozí den')), msgs.join('|'));
  ok(msgs.some(m => m.startsWith('2 ') && m.includes('nepřítomen')), msgs.join('|'));
  ok(msgs.some(m => m.startsWith('3 ') && m.includes('nemá kompetenci')), msgs.join('|'));
  ok(msgs.some(m => m.startsWith('3 ') && m.includes('starší i mladší')), msgs.join('|'));
});
test('doplnění prázdných služeb splní pravidla', () => {
  const M = novemberMonth(S0);
  for (const d of [3, 4, 5, 14, 15, 24, 25]) M.services[d] = { ST: null, ML: null };
  const ctx = C.makeContext(S0, M);
  const r = C.fillServices(ctx, { seed: 1 });
  M.services = r.services;
  eq(r.filled.length, 14);
  eq(C.checkMonth(C.makeContext(S0, M)).filter(p => p.key && p.key.startsWith('S:')), []);
});
test('doplnění celého měsíce od nuly respektuje max. počet služeb', () => {
  const S = C.defaultSettings();
  S.employees.find(e => e.id === 'havlikova').maxServices = 2;
  const M = novemberMonth(S);
  M.services = {};
  const r = C.fillServices(C.makeContext(S, M), { seed: 3 });
  M.services = r.services;
  eq(C.checkMonth(C.makeContext(S, M)).filter(p => p.key && p.key.startsWith('S:')), []);
  const hav = Object.values(M.services).filter(s => s.ST === 'havlikova').length;
  ok(hav <= 2, 'Havlíková ' + hav);
});

print('Maďarská metoda');
test('optimální přiřazení', () => {
  eq(C.hungarian([[4, 1, 3], [2, 0, 5], [3, 2, 2]]), [1, 0, 2]);
  eq(C.hungarian([[1, 2, 3, 4], [2, 4, 6, 8]]), [1, 0]);
});

print('Návrh denního provozu');
test('listopad: vše povinné obsazeno a pravidla splněna (ambulance bez kompetencí)', () => {
  const M = novemberMonth(S0);
  M.assign = C.proposeDaily(C.makeContext(S0, M), {});
  const ctx = C.makeContext(S0, M);
  eq(verifyRules(ctx, { ignoreClinics: true }), []);
  const errs = C.checkMonth(ctx).filter(p => p.sev === 'error' && !(p.key || '').startsWith('C:'));
  eq(errs, []);
});
const SC = C.defaultSettings();
const addComp = (id, ...codes) => { const e = SC.employees.find(x => x.id === id); e.comp.push(...codes); };
addComp('simerova', 'A:Sono', 'ODD'); addComp('kralik', 'A:EMG', 'A:Sono'); addComp('smutny', 'A:EXPY', 'A:Hlavy');
addComp('mauerova', 'A:Hlavy', 'A:Sono'); addComp('fialova', 'A:Sono'); addComp('nemec', 'A:EMG');
SC.clinics.find(a => a.id === 'a3').usual = 'kralik';
SC.clinicSubstitute = true;
test('s kompetencemi a povoleným zástupem: bez chyb, ambulance obsazené, obvyklý lékař dodržen', () => {
  const M = novemberMonth(SC);
  M.assign = C.proposeDaily(C.makeContext(SC, M), {});
  const ctx = C.makeContext(SC, M);
  eq(verifyRules(ctx), []);
  eq(C.checkMonth(ctx).filter(p => p.sev === 'error'), []);
  eq(M.assign[3]['C:a3'].AM, 'kralik');
});
test('varianty (seed 1–6) jsou také platné', () => {
  for (let seed = 1; seed <= 6; seed++) {
    const M = novemberMonth(SC);
    M.assign = C.proposeDaily(C.makeContext(SC, M), { seed });
    eq(verifyRules(C.makeContext(SC, M)), [], 'seed ' + seed);
  }
});
test('JIP 1 (nepovinné) není zbytečně rozdělené na půldny (seed 0–8)', () => {
  for (let seed = 0; seed <= 8; seed++) {
    const M = novemberMonth(SC);
    M.assign = C.proposeDaily(C.makeContext(SC, M), { seed });
    for (const d in M.assign) {
      const v = M.assign[d].JIP1;
      if (v && !!v.AM !== !!v.PM) throw new Error('seed ' + seed + ', den ' + d + ': ' + JSON.stringify(v));
    }
  }
});
test('ručně zamčené buňky se zachovají a lékař se nepoužije jinde', () => {
  const M = novemberMonth(SC);
  M.assign = { 2: { K1: { AM: 'erbertova', PM: 'hajkova', lock: true }, JIP2: { AM: 'jira', PM: 'jira', lock: true } } };
  M.assign = C.proposeDaily(C.makeContext(SC, M), {});
  eq(M.assign[2].K1, { AM: 'erbertova', PM: 'hajkova', lock: true });
  eq(M.assign[2].JIP2, { AM: 'jira', PM: 'jira', lock: true });
  const ctx = C.makeContext(SC, M);
  eq(verifyRules(ctx), []);
});
test('lékař na zamčeném oddělení nedostane JIP', () => {
  const M = novemberMonth(SC);
  M.assign = { 2: { ODD: { ids: ['marackova'], lock: true } } };
  M.assign = C.proposeDaily(C.makeContext(SC, M), {});
  const d = M.assign[2];
  ok(!['JIP1', 'JIP2', 'JIP3'].some(k => d[k].AM === 'marackova' || d[k].PM === 'marackova'), JSON.stringify(d));
});
test('kontrola: ambulance + konz ve stejném půldni, oddělení + JIP, málo JIP', () => {
  const M = novemberMonth(SC);
  M.assign = C.proposeDaily(C.makeContext(SC, M), {});
  const d = M.assign[3]; // úterý: EMG dop.
  const emg = d['C:a3'].AM;
  d.K1 = { AM: emg, PM: d.K1.PM, lock: true };
  d.JIP3 = { AM: 'lubianova', PM: 'lubianova', lock: true }; // jen mladší
  d.ODD = { ids: ['lubianova'], lock: true };
  d.JIP1 = { AM: null, PM: null, lock: true };
  d.JIP2 = { AM: null, PM: d.JIP2.PM, lock: true };
  const msgs = C.checkMonth(C.makeContext(SC, M)).filter(p => p.day === 3).map(p => p.msg);
  ok(msgs.some(m => m.includes('v době ambulance')), msgs.join('|'));
  ok(msgs.some(m => m.startsWith('Oddělení') && m.includes('má ten den JIP')), msgs.join('|'));
  ok(msgs.some(m => m.startsWith('JIP (dop.): obsazeno 1')), msgs.join('|'));
  ok(msgs.some(m => m.startsWith('JIP (dop.): chybí')), msgs.join('|'));
});
test('víkend: denní provoz se neobsazuje', () => {
  const M = novemberMonth(SC);
  M.assign = C.proposeDaily(C.makeContext(SC, M), {});
  eq(M.assign[7] || {}, {});
  eq(M.assign[17] || {}, {});
});
test('model tabulky: sloupce, rozdělený den pod sebou, služby bez „Dr.“', () => {
  const M = novemberMonth(SC);
  M.assign = C.proposeDaily(C.makeContext(SC, M), {});
  M.assign[2].K1 = { AM: 'erbertova', PM: 'musinska', lock: true };
  const ctx = C.makeContext(SC, M);
  const model = C.rosterModel(ctx, C.checkMonth(ctx));
  eq(model.cols.map(c => c.label), ['Datum', 'Den', 'Služba ST', 'Služba ML', 'Konz 1', 'Konz 2', 'JIP 1', 'JIP 2', 'JIP 3',
    'Oddělení', 'Sono dop.', 'Sono odp.', 'EMG dop.', 'EXPY odp.', 'Hlavy odp.', 'Stáže, dovolená']);
  const r2 = model.rows[1];
  eq(r2.cells.K1.text, 'Erb\nMuš');
  eq(r2.cells['S:ST'].text, 'Řeháčková');
  eq(model.rows[0].cells.K1.na, true);
  eq(r2.cells['CC:EMG|AM'].na, true);
  eq(model.rows[2].cells['CC:EMG|AM'].text, 'Krá');
  eq(model.rows[23].cells.NOTE.text, 'Ei 24-30. (do 6.12.), Trn 24.');
});
test('statistiky', () => {
  const M = novemberMonth(SC);
  M.assign = C.proposeDaily(C.makeContext(SC, M), {});
  const st = C.computeStats(C.makeContext(SC, M));
  eq([st.fialova.ST, st.fialova.WE, st.nemec.ML], [5, 2, 5]);
  ok(st.zanova.ABS === 11, 'Záň ABS ' + st.zanova.ABS); // pracovní dny 2.–16. 11.
});

print('Úpravy 28. 11. 2026');
const workHalves = ctx => ctx.cal.filter(c => c.working).flatMap(c => C.HALVES.map(h => ({ c, h })));
test('Konz 1 nikdy nemá lékař, který má ten den službu (návrh i kontrola)', () => {
  const M = novemberMonth(SC);
  M.assign = C.proposeDaily(C.makeContext(SC, M), {});
  let ctx = C.makeContext(SC, M);
  eq(verifyRules(ctx), []);
  for (const { c, h } of workHalves(ctx)) {
    const id = M.assign[c.day].K1[h];
    ok(id && C.servicePeople(ctx, c.day).indexOf(id) < 0, c.day + ' ' + h + ': ' + id);
  }
  const svc = M.services[3].ML; // Hájková má 3. 11. službu mladší
  M.assign[3].K1 = { AM: svc, PM: svc, lock: true };
  ctx = C.makeContext(SC, M);
  const msgs = C.checkMonth(ctx).filter(p => p.day === 3 && p.key === 'K1').map(p => p.msg);
  ok(msgs.some(m => m === 'Konz 1 (dop.): Háj – má ten den službu'), msgs.join('|'));
});
test('JIP mladší měsíce: na JIP 3 vždy, když může, a nikde jinde', () => {
  const M = novemberMonth(SC);
  M.jipJunior = 'musinska';
  M.assign = C.proposeDaily(C.makeContext(SC, M), {});
  let ctx = C.makeContext(SC, M);
  eq(verifyRules(ctx), []);
  eq(C.checkMonth(ctx).filter(p => p.sev === 'error'), []);
  let n = 0;
  for (const { c, h } of workHalves(ctx)) {
    const free = C.dailyBlockers(ctx, ctx.byId.musinska, c, h).length === 0;
    const on = M.assign[c.day].JIP3[h] === 'musinska';
    if (free !== on) throw new Error(c.day + ' ' + h + ': volná ' + free + ', JIP 3 = ' + M.assign[c.day].JIP3[h]);
    if (on) n++;
  }
  ok(n >= 30, 'Muš na JIP 3: ' + n + ' půldnů');
  // ruční porušení: Muš na Konz 2 a na oddělení, JIP 3 má někdo jiný
  const d = ctx.cal.find(c => c.working && M.assign[c.day].JIP3.AM === 'musinska' && M.assign[c.day].JIP3.PM === 'musinska').day;
  M.assign[d].JIP3 = { AM: 'marackova', PM: 'marackova', lock: true };
  M.assign[d].K2 = { AM: 'musinska', PM: null, lock: true };
  M.assign[d].ODD = { ids: ['musinska'], lock: true };
  ctx = C.makeContext(SC, M);
  const msgs = C.checkMonth(ctx).filter(p => p.day === d).map(p => p.sev + ' ' + p.msg);
  ok(msgs.indexOf('error Konz 2 (dop.): Muš – JIP mladší měsíce – smí jen na JIP 3') >= 0, msgs.join('|'));
  ok(msgs.indexOf('error Oddělení: Muš je JIP mladší měsíce – smí jen na JIP 3') >= 0, msgs.join('|'));
  ok(msgs.indexOf('warn JIP mladší měsíce Muš je volný, ale není na JIP 3 (odp.)') >= 0, msgs.join('|'));
});
test('přednostní lékaři: Ei na JIP 1, Fia na JIP 2, kdykoli můžou', () => {
  const M = novemberMonth(S0);
  M.jipJunior = 'musinska';
  M.assign = C.proposeDaily(C.makeContext(S0, M), {});
  const ctx = C.makeContext(S0, M);
  eq(verifyRules(ctx, { ignoreClinics: true }), []);
  for (const [id, key] of [['eichlova', 'JIP1'], ['fialova', 'JIP2']]) {
    for (const { c, h } of workHalves(ctx)) {
      if (C.dailyBlockers(ctx, ctx.byId[id], c, h).length) continue;
      eq(M.assign[c.day][key][h], id, c.day + '. ' + h + ' ' + key);
    }
  }
});
test('JIP 1 je obsazená, kdykoli je volný lékař s kompetencí (varianty 0–4)', () => {
  for (let seed = 0; seed <= 4; seed++) {
    const M = novemberMonth(SC);
    M.jipJunior = 'musinska';
    M.assign = C.proposeDaily(C.makeContext(SC, M), { seed });
    const ctx = C.makeContext(SC, M);
    for (const { c, h } of workHalves(ctx)) {
      const dA = M.assign[c.day];
      if (dA.JIP1[h]) continue;
      const slots = C.daySlots(ctx, c);
      const s1 = slots.find(s => s.key === 'JIP1' && s.half === h);
      const busy = new Set(slots.filter(s => s.half === h).map(s => dA[s.key] && dA[s.key][h]).filter(Boolean));
      const free = SC.employees.filter(e => C.isActive(e) && C.canDo(e, s1) && !busy.has(e.id) &&
        !C.dailyBlockers(ctx, e, c, h).length && !C.slotBlockers(ctx, e, c, s1).length);
      eq(free.map(e => e.id), [], 'seed ' + seed + ', ' + c.day + '. ' + h + ': JIP 1 prázdná');
    }
  }
});
test('ambulance bez obvyklého lékaře zůstane neobsazená („neobsazeno“, jen upozornění)', () => {
  const S = C.defaultSettings();
  for (const id of ['simerova', 'fialova']) S.employees.find(e => e.id === id).comp.push('A:Sono');
  S.clinics.find(a => a.id === 'a1').usual = 'simerova'; // Sono po dop.; Sono po odp. bez obvyklého
  const M = novemberMonth(S);
  M.assign = C.proposeDaily(C.makeContext(S, M), {});
  const ctx = C.makeContext(S, M);
  eq([2, 9, 16, 23, 30].map(d => M.assign[d]['C:a1'].AM), ['simerova', 'simerova', null, 'simerova', 'simerova']); // 16. dovolená
  eq([2, 9, 16, 23, 30].map(d => M.assign[d]['C:a2'].PM), [null, null, null, null, null]);
  const probs = C.checkMonth(ctx).filter(p => p.key === 'C:a2' || p.key === 'C:a1');
  ok(probs.every(p => p.sev === 'warn'), JSON.stringify(probs));
  ok(probs.some(p => p.day === 2 && p.msg === 'Sono (odp.): neobsazeno – ambulance nemá obvyklého lékaře (Nastavení)'), JSON.stringify(probs));
  const model = C.rosterModel(ctx, C.checkMonth(ctx));
  eq([model.rows[1].cells['CC:Sono|AM'].text, model.rows[1].cells['CC:Sono|PM'].text, model.rows[1].cells['CC:Sono|PM'].vacant], ['Šim', 'neobsazeno', true]);
});
test('zavřená ambulance: návrh ji nechá, kontrola ji neřeší, v rozpisu „zavřeno“', () => {
  const M = novemberMonth(SC);
  M.assign = { 3: { 'C:a3': { AM: null, PM: null, lock: true, closed: true } } }; // EMG út 3. 11.
  M.assign = C.proposeDaily(C.makeContext(SC, M), {});
  eq(M.assign[3]['C:a3'], { AM: null, PM: null, lock: true, closed: true });
  const ctx = C.makeContext(SC, M);
  eq(C.checkMonth(ctx).filter(p => p.day === 3 && p.key === 'C:a3'), []);
  eq(M.assign[10]['C:a3'].AM, 'kralik');
  const cell = C.rosterModel(ctx, []).rows[2].cells['CC:EMG|AM'];
  eq([cell.text, cell.closed, cell.locked], ['zavřeno', true, false]);
});
test('zobrazení půldnů: samostatné sloupce dop./odp. a „Erb/Muš“', () => {
  const S = C.clone(SC);
  const M = novemberMonth(S);
  M.assign = C.proposeDaily(C.makeContext(S, M), {});
  M.assign[2].K1 = { AM: 'erbertova', PM: 'musinska', lock: true };
  S.halfView = 'cols';
  let model = C.rosterModel(C.makeContext(S, M), []);
  eq(model.cols.slice(4, 8).map(c => c.label), ['Konz 1 dop.', 'Konz 1 odp.', 'Konz 2 dop.', 'Konz 2 odp.']);
  eq([model.rows[1].cells['K1|AM'].text, model.rows[1].cells['K1|PM'].text], ['Erb', 'Muš']);
  S.halfView = 'slash';
  model = C.rosterModel(C.makeContext(S, M), []);
  eq(model.rows[1].cells.K1.text, 'Erb/Muš');
});
test('nastavení ze zálohy verze 1 dostane nová pravidla', () => {
  const v1 = C.clone(globalThis.ROZPIS_DEFAULTS);
  v1.version = 1;
  v1.positions = v1.positions.map(p => ({ id: p.id, label: p.label, req: p.req, mandatory: p.mandatory }));
  delete v1.halfView; delete v1.clinicSubstitute;
  const S = C.normalizeSettings(v1);
  eq(S.positions.map(p => [p.id, p.usual, p.noService]),
    [['K1', null, true], ['K2', null, false], ['JIP1', 'eichlova', false], ['JIP2', 'fialova', false], ['JIP3', '@jipml', false]]);
  eq([S.version, S.halfView, S.clinicSubstitute], [2, 'lines', false]);
});

print('Google (gviz)');
test('převod odpovědi gviz na model listu', () => {
  const h = { table: { rows: [{ c: [{ v: 'listopad26' }, { v: 'Jíra' }, null, { v: 'Fialová' }] }] } };
  const d = { table: { rows: [{ c: [{ v: 1, f: '1' }, null, null, { v: 'x' }] }] } };
  const model = C.modelFromGviz('listopad26', h, d);
  eq(model.rows[1], [{ v: '1', fill: null }, { v: '', fill: null }, { v: '', fill: null }, { v: 'x', fill: null }]);
  eq(C.parseAbsenceSheet(model, S0).absences, { fialova: { 1: { label: 'x', colored: false } } });
});

print('\n' + passed + ' prošlo, ' + failed + ' selhalo');
System.exit(failed ? 1 : 0);
