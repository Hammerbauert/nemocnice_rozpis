/*
 * Rozpis služeb a denního provozu – uživatelské rozhraní.
 * Logika (kontroly, návrh, texty) je v core.js; zde je jen obsluha obrazovek,
 * načítání/ukládání souborů a export.
 */
(function () {
  'use strict';
  const C = window.RozpisCore;
  if (!C) { document.body.textContent = 'Chyba: nenačetlo se jádro aplikace (core.js).'; return; }

  // =================================================================== úložiště
  const KEY_SETTINGS = 'rozpis.settings.v1';
  const KEY_UI = 'rozpis.ui.v1';
  const KEY_MONTH = 'rozpis.month.';
  let storageWarned = false;

  function lsGet(k) {
    try { const s = localStorage.getItem(k); return s ? JSON.parse(s) : null; } catch (e) { return null; }
  }
  function lsSet(k, v) {
    try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) {
      if (!storageWarned) {
        storageWarned = true;
        toast('Data nelze uložit do prohlížeče (' + e.message + '). Ukládejte zálohu do souboru (Nastavení).', 'error', 9000);
      }
      return false;
    }
  }
  function lsDel(k) { try { localStorage.removeItem(k); } catch (e) { /* nic */ } }
  function lsKeys() {
    try { const out = []; for (let i = 0; i < localStorage.length; i++) out.push(localStorage.key(i)); return out; } catch (e) { return []; }
  }

  // ======================================================================= stav
  const today = new Date();
  const defMonth = C.nextMonth(today.getFullYear(), today.getMonth() + 1);
  const uiSaved = lsGet(KEY_UI) || {};
  // první spuštění v tomto prohlížeči → nabídnout načtení zálohy
  const firstRun = lsGet(KEY_SETTINGS) == null && !lsKeys().some(k => k.indexOf(KEY_MONTH) === 0);
  const state = {
    S: C.normalizeSettings(lsGet(KEY_SETTINGS) || C.defaultSettings()),
    tab: uiSaved.tab || 'abs',
    M: null,
    wb: null, wbName: '', wbSheets: [],
    oddShowAll: false,
  };
  state.M = loadMonth(uiSaved.y || defMonth.y, uiSaved.m || defMonth.m);

  function loadMonth(y, m) {
    const M = Object.assign(C.newMonth(y, m), lsGet(KEY_MONTH + C.monthKey(y, m)) || {});
    M.year = y; M.month = m;
    if (!M.prevLast || (!M.prevLast.ST && !M.prevLast.ML)) {
      const p = C.prevMonth(y, m);
      const P = lsGet(KEY_MONTH + C.monthKey(p.y, p.m));
      const last = P && P.services && P.services[C.daysInMonth(p.y, p.m)];
      if (last) M.prevLast = { ST: last.ST || null, ML: last.ML || null, auto: true };
    }
    return M;
  }

  let saveTimer = null;
  function save() { clearTimeout(saveTimer); saveTimer = setTimeout(saveNow, 200); }
  function saveNow() {
    clearTimeout(saveTimer);
    lsSet(KEY_SETTINGS, state.S);
    lsSet(KEY_MONTH + C.monthKey(state.M.year, state.M.month), state.M);
    lsSet(KEY_UI, { y: state.M.year, m: state.M.month, tab: state.tab });
  }
  window.addEventListener('beforeunload', saveNow);
  window.addEventListener('pagehide', saveNow);

  function ctx() { return C.makeContext(state.S, state.M); }

  // ====================================================================== DOM
  const $ = sel => document.querySelector(sel);
  function h(tag, attrs) {
    const el = document.createElement(tag);
    if (attrs) {
      for (const k in attrs) {
        const v = attrs[k];
        if (v == null || v === false) continue;
        if (k === 'class') el.className = v;
        else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
        else if (k.slice(0, 2) === 'on' && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
        else if (k === 'value' && (tag === 'input' || tag === 'textarea')) el.value = v;
        else if (k === 'checked') el.checked = !!v;
        else if (v === true) el.setAttribute(k, '');
        else el.setAttribute(k, v);
      }
    }
    for (let i = 2; i < arguments.length; i++) append(el, arguments[i]);
    return el;
  }
  function append(el, kid) {
    if (kid == null || kid === false) return;
    if (Array.isArray(kid)) { kid.forEach(k => append(el, k)); return; }
    el.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
  }
  function card(title, ...kids) { return h('section', { class: 'card' }, title ? h('h2', null, title) : null, kids); }
  function btn(label, onclick, cls, title) { return h('button', { type: 'button', class: 'btn ' + (cls || ''), onclick, title }, label); }
  function selectEl(options, value, onchange, placeholder) {
    const s = h('select', { onchange: e => onchange(e.target.value) });
    if (placeholder != null) s.append(h('option', { value: '' }, placeholder));
    for (const o of options) s.append(h('option', { value: o.value }, o.label));
    s.value = value == null ? '' : value;
    return s;
  }
  function addGroup(sel, label, items) {
    if (!items.length) return;
    const g = h('optgroup', { label });
    for (const it of items) g.append(h('option', { value: it.value }, it.label));
    sel.append(g);
  }
  function plural(n, one, few, many) { return n === 1 ? one : (n >= 2 && n <= 4 ? few : many); }
  function fmtDateTime(iso) {
    try { return new Date(iso).toLocaleString('cs-CZ', { day: 'numeric', month: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' }); } catch (e) { return iso; }
  }
  function dayTitle(cd) { return cd.dowName + ' ' + cd.day + '. ' + state.M.month + '.'; }

  function toast(msg, kind, ms) {
    const t = h('div', { class: 'toast ' + (kind || '') }, msg);
    $('#toasts').append(t);
    setTimeout(() => t.remove(), ms || (kind === 'error' ? 7000 : 3500));
  }

  function downloadBlob(blob, name) {
    const a = h('a', { href: URL.createObjectURL(blob), download: name });
    document.body.append(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
  }

  // ==================================================================== dialog
  function openDialog(title, body, buttons) {
    const dlg = $('#dlg');
    // dialog se zavře před akcí, aby akce mohla otevřít další dialog (např. hlášení problémů)
    const actions = (buttons || [{ label: 'Zavřít' }]).filter(Boolean).map(b => h('button', {
      type: 'button', class: b.primary ? 'primary' : '', title: b.title,
      onclick: () => { dlg.close(); if (b.onclick) b.onclick(); },
    }, b.label));
    dlg.replaceChildren(h('div', { class: 'dlg' }, h('h3', null, title), h('div', { class: 'dlg-body' }, body), h('div', { class: 'dlg-actions' }, actions)));
    dlg.showModal();
  }
  function messageDialog(title, lines) {
    openDialog(title, h('ul', { class: 'msglist' }, lines.map(l => h('li', null, l))));
  }
  function field(label, control) { return h('label', { class: 'field' }, h('span', null, label), control); }

  // ===================================================================== render
  const TABS = [
    { id: 'abs', label: '1 Nepřítomnosti' },
    { id: 'svc', label: '2 Služby' },
    { id: 'roster', label: '3 Rozpis' },
    { id: 'stats', label: 'Přehled' },
    { id: 'settings', label: 'Nastavení' },
    { id: 'help', label: 'Nápověda' },
  ];

  function setTab(id) { state.tab = id; save(); render(); window.scrollTo(0, 0); }

  function render() {
    const c = ctx();
    const problems = C.checkMonth(c);
    $('#monthLabel').textContent = C.monthTitle(state.M.year, state.M.month);
    $('#tabs').replaceChildren(...TABS.map(t => h('button', { type: 'button', class: 'tab' + (state.tab === t.id ? ' active' : ''), onclick: () => setTab(t.id) }, t.label)));
    const nErr = problems.filter(p => p.sev === 'error').length, nWarn = problems.length - nErr;
    const started = Object.values(state.M.services).some(s => s && (s.ST || s.ML)) || Object.keys(state.M.assign || {}).length > 0;
    $('#status').replaceChildren(started ? h('button', {
      type: 'button', class: 'pill ' + (nErr ? 'bad' : nWarn ? 'meh' : 'good'), title: 'Kontrola pravidel – zobrazit v rozpisu',
      onclick: () => setTab('roster'),
    }, nErr ? nErr + ' ' + plural(nErr, 'chyba', 'chyby', 'chyb') : '✔ bez chyb', nWarn ? ' · ' + nWarn + ' upozornění' : '')
      : h('span', { class: 'pill neutral', title: 'Zadejte služby (záložka 2) a navrhněte rozpis (záložka 3)' }, 'rozpis zatím prázdný'));
    const views = { abs: viewAbsences, svc: viewServices, roster: viewRoster, stats: viewStats, settings: viewSettings, help: viewHelp };
    const y = window.scrollY;
    $('#main').replaceChildren((views[state.tab] || viewAbsences)(c, problems));
    window.scrollTo(0, y);
  }

  function changeMonth(delta) {
    saveNow();
    const t = delta < 0 ? C.prevMonth(state.M.year, state.M.month) : C.nextMonth(state.M.year, state.M.month);
    state.M = loadMonth(t.y, t.m);
    if (state.wb && !state.M.sheet) applyWorkbook(true);
    save();
    render();
  }
  $('#prevMonth').addEventListener('click', () => changeMonth(-1));
  $('#nextMonth').addEventListener('click', () => changeMonth(1));
  $('#saveBackup').addEventListener('click', () => exportBackup(true));
  $('#loadBackup').addEventListener('click', () => pickBackup());
  // soubor upuštěný kamkoli do okna: .json = záloha, .xlsx = nepřítomnosti
  // (bez toho by ho prohlížeč „otevřel“ místo aplikace)
  window.addEventListener('dragover', e => e.preventDefault());
  window.addEventListener('drop', e => {
    e.preventDefault();
    const f = e.dataTransfer && e.dataTransfer.files[0];
    if (f) openFile(f);
  });

  const backupInput = h('input', {
    type: 'file', accept: '.json,application/json', style: { display: 'none' },
    onchange: e => { const f = e.target.files[0]; if (f) importBackup(f); e.target.value = ''; },
  });
  document.body.append(backupInput);
  function pickBackup() { backupInput.click(); }

  function openFile(f) {
    const n = f.name.toLowerCase();
    if (n.endsWith('.json')) return importBackup(f);
    if (n.endsWith('.xlsx')) { if (state.tab !== 'abs') setTab('abs'); return loadWorkbookFile(f); }
    else toast('Soubor „' + f.name + '“ neznám. Přetáhněte zálohu (.json) nebo tabulku nepřítomností (.xlsx).', 'warn', 6000);
  }

  function welcome() {
    openDialog('Vítejte v aplikaci Rozpis', [
      h('p', null, 'V tomto prohlížeči zatím nejsou žádná data.'),
      h('p', null, 'Máte zálohu (soubor .json z tlačítka „Uložit zálohu“)? Načtěte ji. Obnoví nastavení (zaměstnance, kompetence, ambulance) i rozpracované měsíce.'),
      h('p', { class: 'muted' }, 'Bez zálohy začnete s ukázkovým nastavením a upravíte ho v záložce Nastavení. Zálohu lze načíst kdykoli tlačítkem „Načíst zálohu“ nahoře nebo přetažením souboru .json do okna.'),
    ], [
      { label: 'Načíst zálohu ze souboru…', primary: true, onclick: pickBackup },
      { label: 'Začít s ukázkovým nastavením' },
    ]);
  }

  // ============================================================ načítání xlsx
  async function loadWorkbookFile(file) {
    if (typeof ExcelJS === 'undefined') { toast('Chybí knihovna ExcelJS – soubor nelze načíst.', 'error'); return; }
    try {
      const wb = new ExcelJS.Workbook();
      await wb.xlsx.load(await file.arrayBuffer());
      state.wb = wb; state.wbName = file.name; state.wbSheets = wb.worksheets.map(w => w.name);
      applyWorkbook(false);
    } catch (e) {
      toast('Soubor se nepodařilo načíst: ' + e.message, 'error');
    }
  }

  function applyWorkbook(quiet) {
    const name = C.findMonthSheet(state.wbSheets, state.M.year, state.M.month);
    if (!name) {
      if (!quiet) toast('V souboru není list pro ' + C.monthTitle(state.M.year, state.M.month) + ' – vyberte list ručně.', 'warn', 6000);
      render();
      return;
    }
    useSheet(name, quiet);
  }

  function useSheet(name, quiet) {
    const ws = state.wb.getWorksheet(name);
    if (!ws) return;
    state.M.sheet = C.modelFromExcelJS(ws);
    const nx = C.nextMonth(state.M.year, state.M.month);
    const nn = C.findMonthSheet(state.wbSheets, nx.y, nx.m);
    state.M.sheetNext = nn ? C.modelFromExcelJS(state.wb.getWorksheet(nn)) : null;
    state.M.source = { kind: 'file', name: state.wbName, sheet: name, at: new Date().toISOString() };
    save();
    render();
    if (!quiet) toast('Načten list „' + name + '“', 'ok');
  }

  // ================================================ načítání z Google tabulky
  function sheetIdFromUrl(url) {
    const m = String(url || '').match(/\/spreadsheets\/d\/([a-zA-Z0-9_-]+)/);
    if (m) return m[1];
    return /^[a-zA-Z0-9_-]{25,}$/.test(String(url || '').trim()) ? String(url).trim() : null;
  }

  /** Google Visualization API přes JSONP (funguje i u stránky otevřené ze souboru). */
  function gviz(id, sheet, range) {
    return new Promise((resolve, reject) => {
      const cb = '__rozpis_gviz_' + Math.random().toString(36).slice(2);
      const s = document.createElement('script');
      let done = false;
      const finish = (fn, arg) => { if (done) return; done = true; clearTimeout(timer); delete window[cb]; s.remove(); fn(arg); };
      const timer = setTimeout(() => finish(reject, new Error('Google neodpověděl (vypršel čas).')), 20000);
      window[cb] = resp => {
        if (resp && resp.status === 'error') {
          const er = (resp.errors && resp.errors[0]) || {};
          finish(reject, new Error(er.detailed_message || er.message || 'chyba Google'));
        } else finish(resolve, resp);
      };
      s.onerror = () => finish(reject, new Error('Tabulku nelze načíst – je sdílená „Kdokoli s odkazem“?'));
      s.onload = () => setTimeout(() => finish(reject, new Error('Tabulku nelze načíst – je sdílená „Kdokoli s odkazem“?')), 50);
      s.src = 'https://docs.google.com/spreadsheets/d/' + encodeURIComponent(id) + '/gviz/tq?tqx=out:json;responseHandler:' + cb +
        '&headers=0&sheet=' + encodeURIComponent(sheet) + '&range=' + range;
      document.head.append(s);
    });
  }

  async function gvizSheet(id, sheet) {
    const hdr = await gviz(id, sheet, 'A1:BZ1');
    const data = await gviz(id, sheet, 'A2:BZ70');
    return C.modelFromGviz(sheet, hdr, data);
  }

  async function loadFromGoogle(url, sheet, button) {
    const id = sheetIdFromUrl(url);
    if (!id) { toast('Zadejte odkaz na Google tabulku (https://docs.google.com/spreadsheets/d/…).', 'error'); return; }
    state.S.googleUrl = url; save();
    if (button) { button.disabled = true; button.textContent = 'Načítám…'; }
    try {
      // Stránka na http(s): zkusit celý xlsx (zachová barvy buněk).
      if (/^https?:$/.test(location.protocol) && typeof ExcelJS !== 'undefined') {
        try {
          const r = await fetch('https://docs.google.com/spreadsheets/d/' + id + '/export?format=xlsx');
          if (r.ok) {
            const wb = new ExcelJS.Workbook();
            await wb.xlsx.load(await r.arrayBuffer());
            state.wb = wb; state.wbName = 'Google tabulka'; state.wbSheets = wb.worksheets.map(w => w.name);
            if (state.wbSheets.indexOf(sheet) >= 0) useSheet(sheet); else applyWorkbook(false);
            return;
          }
        } catch (e) { /* pokračujeme přes gviz */ }
      }
      const model = await gvizSheet(id, sheet);
      const a1 = model.rows[0] && model.rows[0][0] ? model.rows[0][0].v : '';
      const sm = C.sheetMonth(a1);
      if (sm && sm.month !== state.M.month) {
        throw new Error('List „' + sheet + '“ v tabulce není (Google vrátil list „' + a1 + '“). Zkontrolujte název listu.');
      }
      const M = state.M;
      M.sheet = model;
      M.sheetNext = null;
      const nx = C.nextMonth(M.year, M.month);
      try {
        const nextName = C.guessSheetName(nx.y, nx.m);
        const nm = await gvizSheet(id, nextName);
        const n1 = nm.rows[0] && nm.rows[0][0] ? C.sheetMonth(nm.rows[0][0].v) : null;
        if (n1 && n1.month === nx.m) M.sheetNext = nm;
      } catch (e) { /* další měsíc není povinný */ }
      M.source = { kind: 'google', name: 'Google tabulka', sheet, at: new Date().toISOString(), unverified: !sm };
      save();
      render();
      toast('Načten list „' + sheet + '“ z Google tabulky' + (sm ? '' : ' (název listu nešlo ověřit)'), sm ? 'ok' : 'warn');
    } catch (e) {
      toast(e.message, 'error', 9000);
    } finally {
      if (button) { button.disabled = false; button.textContent = 'Načíst z Google'; }
    }
  }

  // ===================================================== 1. nepřítomnosti
  function viewAbsences(c) {
    const S = state.S, M = state.M;
    const out = h('div', { class: 'view' });

    const fileIn = h('input', {
      type: 'file', accept: '.xlsx', style: { display: 'none' },
      onchange: e => { const f = e.target.files[0]; if (f) loadWorkbookFile(f); e.target.value = ''; },
    });
    const drop = h('div', { class: 'dropzone', onclick: () => fileIn.click(), title: 'Vybrat soubor' },
      h('strong', null, 'Přetáhněte sem soubor .xlsx'), ' nebo klikněte a vyberte ho',
      h('div', { class: 'muted' }, 'Tabulka nepřítomností stažená z Google disku: Soubor → Stáhnout → Microsoft Excel (.xlsx)'));
    ['dragenter', 'dragover'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.add('over'); }));
    ['dragleave', 'drop'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.remove('over'); }));
    drop.addEventListener('drop', e => { e.stopPropagation(); const f = e.dataTransfer.files[0]; if (f) openFile(f); });

    const urlIn = h('input', { type: 'text', class: 'grow', placeholder: 'https://docs.google.com/spreadsheets/d/…', value: S.googleUrl || '' });
    const sheetIn = h('input', { type: 'text', class: 'w-sm', value: (M.source && M.source.kind === 'google' && M.source.sheet) || C.guessSheetName(M.year, M.month), title: 'Název listu v Google tabulce' });
    const gBtn = btn('Načíst z Google', () => loadFromGoogle(urlIn.value.trim(), sheetIn.value.trim(), gBtn));

    let status;
    const src = M.source;
    if (src && M.sheet) {
      status = h('div', { class: 'srcinfo' },
        '✔ Načteno: list „', h('b', null, src.sheet), '“ ', src.kind === 'google' ? 'z Google tabulky' : 'ze souboru ' + src.name,
        ' (' + fmtDateTime(src.at) + ') · ', c.parsed.columns.length + ' sloupců se jmény · ',
        c.parsed.days + ' dní', M.sheetNext ? ' · navazující list pro další měsíc nalezen' : '');
    } else {
      status = h('div', { class: 'srcinfo none' }, 'Pro ' + C.monthTitle(M.year, M.month) + ' zatím nejsou načtené nepřítomnosti.');
    }
    const sheetPick = state.wb ? h('div', { class: 'row', style: { marginTop: '8px' } },
      h('span', null, 'Soubor ' + state.wbName + ' – list:'),
      selectEl(state.wbSheets.map(n => ({ value: n, label: n })), (src && src.kind === 'file' && src.name === state.wbName) ? src.sheet : '', v => v && useSheet(v), '— vyberte —')) : null;

    out.append(card('Tabulka nepřítomností',
      fileIn, drop,
      h('div', { class: 'row', style: { marginTop: '12px' } }, h('b', null, 'nebo Google tabulka:'), urlIn, h('span', null, 'list'), sheetIn, gBtn),
      h('p', { class: 'muted small' }, 'Odkaz funguje jen u tabulky sdílené „Kdokoli s odkazem může zobrazit“. Přes odkaz se nenačtou barvy buněk – nepřítomnost vyznačenou jen barvou (bez textu) použijte ze staženého xlsx.'),
      src && src.kind === 'google' ? h('div', { class: 'callout' }, 'Data jsou z Google odkazu: buňky označené jen barvou (bez textu) nejsou zahrnuté.') : null,
      status, sheetPick));

    // neznámá jména
    const unknown = c.parsed.unknownNames;
    if (unknown.length) {
      const rows = unknown.map(name => {
        const sel = selectEl([{ value: '__new', label: '➕ přidat jako nového zaměstnance' }, { value: '__ignore', label: '✕ ignorovat sloupec' }]
          .concat(S.employees.map(e => ({ value: e.id, label: 'je to: ' + C.fullName(e) }))), '__new', () => {});
        return h('div', { class: 'row' }, h('b', { style: { minWidth: '140px' } }, '„' + name + '“'), sel,
          btn('Použít', () => resolveUnknown(name, sel.value), 'primary small'));
      });
      out.append(card('Neznámá jména v tabulce', h('p', { class: 'muted' }, 'Tato jména ze záhlaví tabulky neodpovídají nikomu v Nastavení. Jejich nepřítomnosti se nepoužijí, dokud je nepřiřadíte.'), rows));
    }

    // mřížka
    const emps = S.employees;
    const thead = h('thead', null, h('tr', null, h('th', { class: 'sticky-col' }, 'Den'), emps.map(e => h('th', { title: C.fullName(e) }, e.abbr))));
    const tbody = h('tbody');
    for (const cd of c.cal) {
      const tr = h('tr', { class: cd.working ? '' : 'off' }, h('th', { class: 'sticky-col', title: cd.holiday || '' }, cd.day + '. ' + cd.dowName));
      for (const e of emps) {
        const a = C.absenceOf(c, e.id, cd.day);
        const raw = c.absRaw[e.id] && c.absRaw[e.id][cd.day];
        const ov = M.absOverrides[e.id] && M.absOverrides[e.id][cd.day];
        let cls = '', txt = '';
        if (a) {
          cls = 'abs-' + a.kind;
          txt = a.kind === 'AM' ? 'dop' : a.kind === 'PM' ? 'odp' : (raw && raw.label ? raw.label.slice(0, 5) : (raw && raw.colored ? '■' : '✕'));
        } else if (ov === 'NONE') { cls = 'present'; txt = '✓'; }
        if (ov) cls += ' manual';
        const desc = a ? 'nepřítomen' + (a.kind !== 'D' ? ' – ' + C.HALF_WORD[a.kind] : '') + (a.label ? ' (' + a.label + ')' : '') : 'přítomen';
        const title = C.fullName(e) + ', ' + cd.day + '. ' + M.month + '.: ' + desc + (ov ? ' – ručně upraveno' : '') +
          (raw ? '\nV tabulce: ' + (raw.label || 'jen barva') : '') + '\nKliknutím změníte.';
        tr.append(h('td', { class: cls, title, onclick: () => cycleAbsence(e.id, cd.day, !!raw) }, txt));
      }
      tbody.append(tr);
    }
    const nOv = Object.values(M.absOverrides).reduce((n, o) => n + Object.keys(o).length, 0);
    out.append(card('Přehled nepřítomností',
      h('p', { class: 'muted' }, 'Kliknutím na buňku ji upravíte: celý den → jen dopoledne → jen odpoledne → přítomen → původní stav. Úpravy platí jen v této aplikaci, tabulku na Google disku nemění.'),
      h('div', { class: 'scroll' }, h('table', { class: 'grid abs-grid' }, thead, tbody)),
      h('div', { class: 'legend' },
        h('span', null, h('i', { style: { background: 'var(--abs)' } }), 'nepřítomen (text z tabulky, ■ = jen barva)'),
        h('span', null, h('i', { style: { background: 'var(--abs-half)' } }), 'jen dopoledne / odpoledne'),
        h('span', null, h('i', { style: { background: 'var(--present)' } }), 'ručně označen jako přítomen'),
        h('span', null, h('i', { style: { outline: '2px dashed var(--accent)', outlineOffset: '-3px' } }), 'ruční úprava')),
      nOv ? h('div', { class: 'row', style: { marginTop: '8px' } }, btn('Zrušit všechny ruční úpravy (' + nOv + ')', () => {
        if (confirm('Zrušit všechny ruční úpravy nepřítomností v tomto měsíci?')) { M.absOverrides = {}; save(); render(); }
      }, 'small')) : null));
    return out;
  }

  function cycleAbsence(empId, day, hasRaw) {
    const M = state.M;
    const o = M.absOverrides[empId] = M.absOverrides[empId] || {};
    const seq = hasRaw ? ['', 'AM', 'PM', 'NONE'] : ['', 'D', 'AM', 'PM'];
    const next = seq[(seq.indexOf(o[day] || '') + 1) % seq.length];
    if (next) o[day] = next; else delete o[day];
    if (!Object.keys(o).length) delete M.absOverrides[empId];
    save();
    render();
  }

  function resolveUnknown(name, how) {
    const S = state.S;
    if (how === '__new') {
      const e = C.newEmployee(S, name);
      S.employees.push(e);
      toast('Přidán zaměstnanec ' + e.surname + ' – doplňte mu v Nastavení kompetence.', 'ok', 6000);
    } else if (how === '__ignore') {
      S.ignoreColumns.push(name);
    } else {
      const e = S.employees.find(x => x.id === how);
      if (e) { e.aliases.push(name); toast('„' + name + '“ = ' + C.fullName(e), 'ok'); }
    }
    save();
    render();
  }

  // ============================================================ 2. služby
  function serviceSelect(c, cd, type, value, onchange) {
    const groups = { ok: [], blocked: [], nocomp: [] };
    for (const e of state.S.employees) {
      if (!C.isActive(e) && e.id !== value) continue;
      const bl = C.serviceBlockers(c, e, cd.day, type).filter(b => b !== 'nemá kompetenci');
      const label = e.surname + ' (' + e.abbr + ')' + (bl.length ? ' – ' + bl.join(', ') : '');
      (C.hasComp(e, type) ? (bl.length ? groups.blocked : groups.ok) : groups.nocomp).push({ value: e.id, label });
    }
    const sel = h('select', { class: value ? '' : 'empty', onchange: ev => onchange(ev.target.value || null) });
    sel.append(h('option', { value: '' }, '—'));
    addGroup(sel, 'K dispozici', groups.ok);
    addGroup(sel, 'S konfliktem', groups.blocked);
    addGroup(sel, 'Bez kompetence', groups.nocomp);
    if (value && !c.byId[value]) sel.append(h('option', { value }, '?' + value));
    sel.value = value || '';
    return sel;
  }

  function setService(day, type, id) {
    const sv = state.M.services[day] = state.M.services[day] || { ST: null, ML: null };
    sv[type] = id;
    save();
    render();
  }

  function importServicesText(text) {
    const r = C.parseServicesText(text, ctx());
    const n = Object.keys(r.services).length;
    if (!n) { toast('Nenašel jsem žádné řádky se službami.', 'warn'); return false; }
    Object.assign(state.M.services, r.services);
    save();
    render();
    toast('Načteny služby pro ' + n + ' ' + plural(n, 'den', 'dny', 'dní') + (r.problems.length ? ' · ' + r.problems.length + ' problémů' : ''), r.problems.length ? 'warn' : 'ok');
    if (r.problems.length) messageDialog('Problémy při načítání služeb', r.problems);
    return true;
  }

  async function importServicesFile(file) {
    try {
      const wb = new ExcelJS.Workbook();
      await wb.xlsx.load(await file.arrayBuffer());
      const names = wb.worksheets.map(w => w.name);
      const guess = C.findMonthSheet(names, state.M.year, state.M.month) || names[0];
      const sel = selectEl(names.map(n => ({ value: n, label: n })), guess, () => {});
      openDialog('Služby ze souboru ' + file.name, [
        field('List se službami', sel),
        h('p', { class: 'muted' }, 'Na každém řádku: den (nepovinně), služba starší, služba mladší. Řádky bez rozpoznaného jména (záhlaví) se přeskočí.'),
      ], [
        { label: 'Načíst', primary: true, onclick: () => {
          const model = C.modelFromExcelJS(wb.getWorksheet(sel.value));
          importServicesText(model.rows.map(r => r.map(x => x.v).join('\t')).join('\n'));
        } },
        { label: 'Zrušit' },
      ]);
    } catch (e) { toast('Soubor se nepodařilo načíst: ' + e.message, 'error'); }
  }

  function viewServices(c, problems) {
    const M = state.M, S = state.S;
    const out = h('div', { class: 'view' });

    const ta = h('textarea', { rows: 5, placeholder: 'Sem vložte (Ctrl+V) řádky zkopírované z tabulky služeb, např.:\n1.11.\tne\tDr. Fialová\tDr. Mušinská\n2.11.\tpo\tDr. Řeháčková\tDr. Maráčková' });
    const fileIn = h('input', { type: 'file', accept: '.xlsx', style: { display: 'none' }, onchange: e => { const f = e.target.files[0]; if (f) importServicesFile(f); e.target.value = ''; } });
    out.append(h('div', { class: 'cols2' },
      card('Načíst služby',
        h('p', { class: 'muted' }, 'V tabulce služeb označte řádky (den, služba starší, služba mladší), zkopírujte je (Ctrl+C) a vložte sem. Jména stačí příjmením nebo zkratkou, „Dr.“ nevadí.'),
        ta,
        h('div', { class: 'row', style: { marginTop: '8px' } },
          btn('Načíst vložené služby', () => { if (importServicesText(ta.value)) ta.value = ''; }, 'primary'),
          btn('Ze souboru xlsx…', () => fileIn.click()), fileIn)),
      card('Úpravy',
        h('div', { class: 'row' }, h('span', null, 'Služba v posledním dni předchozího měsíce (kvůli volnu 1. den):')),
        h('div', { class: 'row' },
          h('span', null, 'starší'), prevSelect('ST'), h('span', null, 'mladší'), prevSelect('ML'),
          M.prevLast && M.prevLast.auto ? h('span', { class: 'muted small' }, '(z uloženého předchozího měsíce)') : null),
        h('div', { class: 'row', style: { marginTop: '14px' } },
          btn('Doplnit prázdné služby', () => {
            const r = C.fillServices(ctx(), { seed: Math.floor(Math.random() * 1e6) + 1 });
            M.services = r.services; save(); render();
            toast(r.filled.length ? 'Doplněno ' + r.filled.length + ' služeb – zkontrolujte je.' : 'Není co doplnit (nebo nikdo nemůže).', r.filled.length ? 'ok' : 'warn');
          }, '', 'Návrh pro prázdné dny: lékař s kompetencí, přítomný, bez služby den předem a den poté, rovnoměrně'),
          btn('Vymazat všechny služby', () => { if (confirm('Vymazat všechny služby v tomto měsíci?')) { M.services = {}; save(); render(); } }, 'danger')),
        h('p', { class: 'muted small' }, 'Sloupec „Volno“ označuje dny bez denního provozu (víkendy a svátky se nastaví samy; zaškrtnutím přidáte např. ředitelské volno).'))));

    const thead = h('thead', null, h('tr', null, ['Datum', 'Den', 'Volno', 'Služba starší', 'Služba mladší', 'Kontrola'].map(t => h('th', null, t))));
    const tbody = h('tbody');
    for (const cd of c.cal) {
      const sv = M.services[cd.day] || {};
      const auto = !cd.weekend && !cd.holiday;
      const off = h('input', {
        type: 'checkbox', checked: !cd.working, title: cd.holiday || (cd.weekend ? 'víkend' : ''),
        onchange: e => {
          const wantOff = e.target.checked;
          if (wantOff === !auto) delete M.dayOverrides[cd.day]; else M.dayOverrides[cd.day] = wantOff ? 'off' : 'work';
          save(); render();
        },
      });
      const probs = problems.filter(p => p.day === cd.day && p.key && p.key.indexOf('S:') === 0);
      tbody.append(h('tr', { class: cd.working ? '' : 'off' },
        h('td', null, cd.day + '. ' + M.month + '.'), h('td', { title: cd.holiday || '' }, cd.dowName), h('td', { style: { textAlign: 'center' } }, off),
        h('td', null, serviceSelect(c, cd, 'ST', sv.ST, id => setService(cd.day, 'ST', id))),
        h('td', null, serviceSelect(c, cd, 'ML', sv.ML, id => setService(cd.day, 'ML', id))),
        h('td', { class: 'msgs' }, probs.filter(p => !/neobsazeno$/.test(p.msg)).map(p => h('div', { class: p.sev === 'error' ? 'msg-err' : 'msg-warn' }, p.msg)))));
    }
    out.append(card('Služby – ' + C.monthTitle(M.year, M.month), h('div', { class: 'scroll' }, h('table', { class: 'grid svc-grid' }, thead, tbody))));

    // počty
    const st = C.computeStats(c);
    const rows = S.employees.filter(e => C.hasComp(e, 'ST') || C.hasComp(e, 'ML') || st[e.id].ST || st[e.id].ML)
      .map(e => h('tr', null, h('td', null, C.fullName(e)), h('td', null, st[e.id].ST || ''), h('td', null, st[e.id].ML || ''), h('td', null, st[e.id].WE || ''), h('td', null, e.maxServices || '')));
    out.append(card('Počty služeb', h('table', { class: 'grid stats' }, h('thead', null, h('tr', null, ['Lékař', 'Starší', 'Mladší', 'Víkend/svátek', 'Max.'].map(t => h('th', null, t)))), h('tbody', null, rows))));
    return out;

    function prevSelect(type) {
      const v = M.prevLast ? M.prevLast[type] : null;
      return selectEl(S.employees.filter(e => C.hasComp(e, type) || e.id === v).map(e => ({ value: e.id, label: C.fullName(e) })), v, val => {
        M.prevLast = Object.assign({}, M.prevLast, { [type]: val || null, auto: false });
        save(); render();
      }, '—');
    }
  }

  // ============================================================ 3. rozpis
  function viewRoster(c, problems) {
    const M = state.M, S = state.S;
    const out = h('div', { class: 'view' });
    const model = C.rosterModel(c, problems);

    const nSvc = Object.values(M.services).filter(s => s && (s.ST || s.ML)).length;
    const jp = C.juniorPositions(S);
    const juniorOpts = S.employees.filter(e => (C.isActive(e) && C.hasComp(e, 'JIP_ML')) || e.id === M.jipJunior)
      .map(e => ({ value: e.id, label: e.surname + ' (' + e.abbr + ')' }));
    out.append(h('div', { class: 'toolbar no-print' },
      h('label', { class: 'junior', title: 'Lékař s kompetencí JIP mladší, který je tento měsíc pevně na ' + C.juniorLabel(S) + '. Návrh ho tam dá, kdykoli může, a jinam ho nedá.' },
        'JIP mladší měsíce' + (jp.length ? ' (' + C.juniorLabel(S) + ')' : '') + ':',
        selectEl(juniorOpts, M.jipJunior || '', v => { M.jipJunior = v || null; save(); render(); }, '— nevybráno —')),
      h('span', { class: 'sep' }),
      btn('Navrhnout denní provoz', () => propose(0), 'primary', 'Obsadí Konz, JIP, ambulance a oddělení ve všech pracovních dnech. Ručně nastavené buňky (modrý roh) zůstanou.'),
      btn('Jiná varianta', () => propose((M.seed || 0) + 1), '', 'Jiný návrh se stejnými pravidly'),
      btn('Vymazat neuzamčené', () => { clearAssign(false); }, '', 'Smaže automaticky navržené buňky, ručně nastavené ponechá'),
      btn('Vymazat vše', () => { if (confirm('Smazat celý denní provoz včetně ručních úprav?')) clearAssign(true); }, 'danger'),
      h('span', { class: 'sep' }),
      btn('Export do Excelu', exportXlsx, 'primary'),
      btn('Tisk / PDF', printRoster),
      !M.sheet ? h('span', { class: 'note-warn' }, '⚠ nejsou načtené nepřítomnosti') : null,
      !nSvc ? h('span', { class: 'note-warn' }, '⚠ nejsou zadané služby') : null));

    // přehled problémů (seskupený podle textu)
    const groups = new Map();
    for (const p of problems) {
      const k = p.sev + '|' + p.msg;
      if (!groups.has(k)) groups.set(k, { sev: p.sev, msg: p.msg, days: [] });
      const g = groups.get(k);
      if (g.days.indexOf(p.day) < 0) g.days.push(p.day);
    }
    const list = Array.from(groups.values()).sort((a, b) => (a.sev === b.sev ? a.days[0] - b.days[0] : (a.sev === 'error' ? -1 : 1)));
    const nErr = problems.filter(p => p.sev === 'error').length, nWarn = problems.length - nErr;
    if (problems.length) {
      out.append(h('details', { class: 'card problems-box no-print', open: nErr ? true : null },
        h('summary', null, 'Kontrola pravidel: ', nErr ? h('span', { class: 'msg-err' }, nErr + ' ' + plural(nErr, 'chyba', 'chyby', 'chyb')) : 'bez chyb',
          nWarn ? [' · ', h('span', { class: 'msg-warn' }, nWarn + ' upozornění')] : null),
        h('ul', { class: 'problems' }, list.map(g => h('li', { class: g.sev, onclick: () => flashRow(g.days[0]), title: 'Přejít na den' },
          h('b', null, g.days.map(d => d + '.').join(', ') + ' ' + M.month + '. '), g.msg)))));
    } else {
      out.append(h('div', { class: 'card no-print', style: { color: 'var(--ok)' } }, '✔ Všechna pravidla jsou splněna.'));
    }

    const thead = h('thead', null, h('tr', null, model.cols.map(col => h('th', { class: 'c-' + col.kind }, col.label))));
    const tbody = h('tbody');
    for (const r of model.rows) {
      const tr = h('tr', { id: 'r-' + r.c.day, class: r.c.working ? '' : 'off', title: r.c.holiday || null });
      for (const col of model.cols) {
        const cell = r.cells[col.key];
        const cls = ['c-' + col.kind];
        if (cell.na) cls.push('na');
        if (cell.sev === 'error') cls.push('err'); else if (cell.sev === 'warn') cls.push('warn');
        if (cell.locked) cls.push('locked');
        if (cell.closed) cls.push('closed');
        if (cell.vacant) cls.push('vacant');
        // dopoledne / odpoledne pod sebou
        const parts = cell.text.split('\n');
        if (parts.length > 1) cls.push('halves');
        tr.append(h('td', {
          class: cls.join(' '), title: cell.msgs.length ? cell.msgs.join('\n') : null,
          onclick: () => openCellEditor(col, r),
        }, parts.length > 1 ? parts.map(t => h('div', null, t)) : cell.text));
      }
      tbody.append(tr);
    }
    const halfNote = { lines: 'Dvě zkratky v buňce: nahoře dopoledne, dole odpoledne.', slash: '„Erb/Muš“ = dopoledne Erb, odpoledne Muš.', cols: '' }[S.halfView] || '';
    out.append(h('section', { class: 'card' },
      h('div', { class: 'print-only print-title' }, 'Služby lékařů ' + S.department),
      h('div', { class: 'print-only print-month' }, C.monthTitle(M.year, M.month)),
      h('div', { class: 'scroll' }, h('table', { class: 'grid roster' }, thead, tbody)),
      halfNote ? h('p', { class: 'print-only print-note' }, halfNote) : null,
      h('p', { class: 'muted small no-print' }, 'Kliknutím na buňku ji upravíte. Modrý roh = ručně nastaveno (návrh ji nezmění). ' + halfNote +
        ' Ambulanci, která se ten den ruší, označte v jejím dialogu jako „zavřeno“. Červeně = porušené pravidlo, žlutě = upozornění (podrobnosti po najetí myší).')));
    return out;
  }

  function flashRow(day) {
    const tr = document.getElementById('r-' + day);
    if (!tr) return;
    tr.scrollIntoView({ block: 'center', behavior: 'smooth' });
    tr.classList.remove('flash');
    void tr.offsetWidth;
    tr.classList.add('flash');
  }

  function propose(seed) {
    const M = state.M;
    const hasSvc = Object.values(M.services).some(s => s && (s.ST || s.ML));
    if (!M.sheet && !confirm('Nejsou načtené nepřítomnosti – návrh nebude vědět o dovolených. Pokračovat?')) return;
    if (!hasSvc && !confirm('Nejsou zadané služby – návrh nebude hlídat volno po službě. Pokračovat?')) return;
    M.assign = C.proposeDaily(ctx(), { seed });
    M.seed = seed;
    save();
    render();
    const errs = C.checkMonth(ctx()).filter(p => p.sev === 'error' && !(p.key || '').startsWith('S:')).length;
    toast(seed ? 'Varianta ' + seed + ' hotová' : 'Návrh hotový', errs ? 'warn' : 'ok');
  }

  function clearAssign(all) {
    const A = state.M.assign;
    if (all) state.M.assign = {};
    else {
      for (const d in A) {
        for (const k in A[d]) if (!A[d][k] || !A[d][k].lock) delete A[d][k];
        if (!Object.keys(A[d]).length) delete A[d];
      }
    }
    save();
    render();
  }

  // ---------------------------------------------------- editace buněk rozpisu
  function openCellEditor(col, r) {
    const cd = r.c, c = ctx();
    if (col.kind === 'SVC') return editService(c, cd, col.type);
    if (!cd.working || r.cells[col.key].na) return;
    if (col.kind === 'POS') return editPosition(c, cd, col.pos);
    if (col.kind === 'CLIN') return editClinic(c, cd, col);
    if (col.kind === 'ODD') return editOdd(c, cd);
    if (col.kind === 'NOTE') return editNote(c, cd);
  }

  function commit() { save(); render(); }
  function dayAssign(day) { return (state.M.assign[day] = state.M.assign[day] || {}); }

  function candidateSelect(c, cd, slot, value) {
    const dA = state.M.assign[cd.day] || {};
    const slots = C.daySlots(c, cd);
    const odd = (dA.ODD && dA.ODD.ids) || [];
    const groups = { ok: [], busy: [], blocked: [], nocomp: [] };
    for (const e of state.S.employees) {
      if (!C.isActive(e) && e.id !== value) continue;
      const comp = C.canDo(e, slot);
      const bl = C.dailyBlockers(c, e, cd, slot.half).concat(C.slotBlockers(c, e, cd, slot));
      const busy = slots.filter(s => s.half === slot.half && s.key !== slot.key && dA[s.key] && dA[s.key][s.half] === e.id).map(s => s.label);
      if (slot.group === 'JIP' && odd.indexOf(e.id) >= 0) busy.push('oddělení');
      const notes = bl.concat(busy.map(b => 'má ' + b));
      const label = e.abbr + ' – ' + e.surname + (notes.length ? ' (' + notes.join(', ') + ')' : '');
      groups[!comp ? 'nocomp' : bl.length ? 'blocked' : busy.length ? 'busy' : 'ok'].push({ value: e.id, label });
    }
    const sel = h('select');
    sel.append(h('option', { value: '' }, '— neobsazeno —'));
    addGroup(sel, 'Volní', groups.ok);
    addGroup(sel, 'Mají jinou pozici', groups.busy);
    addGroup(sel, 'Nedostupní', groups.blocked);
    addGroup(sel, 'Bez kompetence', groups.nocomp);
    if (value && !c.byId[value]) sel.append(h('option', { value }, '?' + value));
    sel.value = value || '';
    return sel;
  }

  function editPosition(c, cd, pos) {
    const dA = dayAssign(cd.day);
    const cur = dA[pos.id] || { AM: null, PM: null, lock: false };
    const base = { key: pos.id, kind: 'POS', pos, group: C.posGroup(pos), label: pos.label };
    const selAM = candidateSelect(c, cd, Object.assign({ half: 'AM' }, base), cur.AM);
    const selPM = candidateSelect(c, cd, Object.assign({ half: 'PM' }, base), cur.PM);
    const same = h('input', { type: 'checkbox', checked: cur.AM === cur.PM });
    const sync = () => { if (same.checked) selPM.value = selAM.value; selPM.disabled = same.checked; };
    selAM.addEventListener('change', sync);
    same.addEventListener('change', sync);
    sync();
    openDialog(pos.label + ' – ' + dayTitle(cd), [
      field('Dopoledne', selAM),
      h('label', { class: 'check' }, same, 'stejný lékař celý den'),
      field('Odpoledne', selPM),
      h('p', { class: 'muted small' }, 'Uložená buňka je ručně nastavená – nový návrh ji nezmění. „Odemknout“ ji vrátí návrhu.'),
    ], [
      { label: 'Uložit', primary: true, onclick: () => { dA[pos.id] = { AM: selAM.value || null, PM: (same.checked ? selAM.value : selPM.value) || null, lock: true }; commit(); } },
      { label: 'Vymazat', onclick: () => { dA[pos.id] = { AM: null, PM: null, lock: true }; commit(); } },
      cur.lock ? { label: 'Odemknout', onclick: () => { cur.lock = false; dA[pos.id] = cur; commit(); } } : null,
      { label: 'Zrušit' },
    ]);
  }

  function editClinic(c, cd, col) {
    const dA = dayAssign(cd.day);
    const slots = C.daySlots(c, cd).filter(s => s.kind === 'CLINIC' && s.clinic.name === col.name && s.half === col.half);
    const sels = slots.map(s => ({ s, sel: candidateSelect(c, cd, s, dA[s.key] && dA[s.key][s.half]) }));
    const closed = slots.every(s => C.isClosed(dA, s));
    const locked = !closed && slots.some(s => dA[s.key] && dA[s.key].lock);
    const usual = slots.map(s => s.clinic.usual && c.byId[s.clinic.usual]).filter(Boolean).map(e => e.surname);
    openDialog(col.label + ' – ' + dayTitle(cd), (closed ? [h('div', { class: 'callout' }, 'Ambulance je tento den zavřená (zrušená). Uložením lékaře ji znovu otevřete.')] : [])
      .concat(sels.map((x, i) => field(sels.length > 1 ? 'Lékař ' + (i + 1) : 'Lékař', x.sel)), [
        h('p', { class: 'muted small' }, 'Obvykle: ' + (usual.length ? usual.join(', ') : 'nikdo (Nastavení → Ambulance)') +
          '. Lékař s ambulancí nemůže mít ve stejném půldni JIP, Konz ani jinou ambulanci. „Zavřeno“ = ambulance se ten den ruší a neobsazuje.'),
      ]), [
      { label: 'Uložit', primary: true, onclick: () => { for (const x of sels) dA[x.s.key] = { AM: null, PM: null, [x.s.half]: x.sel.value || null, lock: true }; commit(); } },
      closed ? { label: 'Otevřít', title: 'Ambulance se koná – návrh ji znovu obsadí', onclick: () => { for (const x of sels) delete dA[x.s.key]; commit(); } }
        : { label: 'Zavřeno', title: 'Ambulance se tento den ruší', onclick: () => { for (const x of sels) dA[x.s.key] = { AM: null, PM: null, lock: true, closed: true }; commit(); } },
      locked ? { label: 'Odemknout', onclick: () => { for (const x of sels) if (dA[x.s.key]) dA[x.s.key].lock = false; commit(); } } : null,
      { label: 'Zrušit' },
    ]);
  }

  function editOdd(c, cd) {
    const dA = dayAssign(cd.day);
    const cur = new Set((dA.ODD && dA.ODD.ids) || []);
    const jip = new Set();
    for (const s of C.daySlots(c, cd)) if (s.group === 'JIP' && dA[s.key] && dA[s.key][s.half]) jip.add(dA[s.key][s.half]);
    const listBox = h('div', { class: 'checklist' });
    const boxes = [];
    const fill = () => {
      listBox.replaceChildren();
      boxes.length = 0;
      for (const e of state.S.employees) {
        if (!C.isActive(e)) continue;
        if (!state.oddShowAll && !C.hasComp(e, 'ODD') && !cur.has(e.id)) continue;
        const why = [];
        if (jip.has(e.id)) why.push('má JIP');
        else if (e.id === C.jipJunior(c)) why.push('JIP mladší měsíce');
        const bl = C.HALVES.map(hh => C.dailyBlockers(c, e, cd, hh));
        if (bl[0].length && bl[1].length) why.push(bl[0].join(', '));
        if (!C.hasComp(e, 'ODD')) why.push('bez kompetence');
        const cb = h('input', { type: 'checkbox', checked: cur.has(e.id), onchange: ev => { if (ev.target.checked) cur.add(e.id); else cur.delete(e.id); } });
        boxes.push(cb);
        listBox.append(h('label', null, cb, h('span', null, e.abbr + ' – ' + e.surname, why.length ? h('span', { class: 'why' }, ' (' + why.join(', ') + ')') : null)));
      }
    };
    fill();
    const all = h('input', { type: 'checkbox', checked: state.oddShowAll, onchange: ev => { state.oddShowAll = ev.target.checked; fill(); } });
    openDialog('Oddělení – ' + dayTitle(cd), [
      listBox,
      h('label', { class: 'check muted' }, all, 'zobrazit i lékaře bez kompetence „Oddělení“'),
      h('p', { class: 'muted small' }, 'Lékař, který má ten den JIP, nesmí být na oddělení.'),
    ], [
      { label: 'Uložit', primary: true, onclick: () => { dA.ODD = { ids: state.S.employees.filter(e => cur.has(e.id)).map(e => e.id), lock: true }; commit(); } },
      dA.ODD && dA.ODD.lock ? { label: 'Odemknout', onclick: () => { dA.ODD.lock = false; commit(); } } : null,
      { label: 'Zrušit' },
    ]);
  }

  function editNote(c, cd) {
    const auto = (C.absenceSummary(c)[cd.day] || []).join(', ');
    const ta = h('textarea', { rows: 3, value: state.M.notes[cd.day] || '', placeholder: 'např. Frý – Pil, Jeh UZV' });
    openDialog('Stáže, dovolená – ' + dayTitle(cd), [
      field('Automaticky z tabulky nepřítomností', h('div', null, auto || h('span', { class: 'muted' }, '(nic)'))),
      field('Vlastní poznámka (připojí se za automatický text)', ta),
    ], [
      { label: 'Uložit', primary: true, onclick: () => { const v = ta.value.trim(); if (v) state.M.notes[cd.day] = v; else delete state.M.notes[cd.day]; commit(); } },
      { label: 'Zrušit' },
    ]);
  }

  function editService(c, cd, type) {
    const cur = (state.M.services[cd.day] || {})[type] || null;
    let val = cur;
    const sel = serviceSelect(c, cd, type, cur, v => { val = v; });
    openDialog(C.SERVICE_LABEL[type] + ' – ' + dayTitle(cd), [field('Lékař', sel)], [
      { label: 'Uložit', primary: true, onclick: () => setService(cd.day, type, val) },
      { label: 'Zrušit' },
    ]);
  }

  // ============================================================ přehled
  function viewStats(c) {
    const st = C.computeStats(c);
    const cols = [['ST', 'Služby starší'], ['ML', 'Služby mladší'], ['WE', 'z toho víkend/svátek'], ['JIP', 'JIP (dny)'], ['KONZ', 'Konz (dny)'],
      ['CLIN', 'Ambulance (půldny)'], ['ODD', 'Oddělení (dny)'], ['ABS', 'Nepřítomen (prac. dny)'], ['POST', 'Volno po službě (prac. dny)']];
    const rows = state.S.employees.map(e => h('tr', { class: C.isActive(e) ? '' : 'inactive' },
      h('td', null, C.fullName(e) + ' (' + e.abbr + ')'),
      cols.map(([k]) => h('td', null, st[e.id][k] ? String(st[e.id][k]).replace('.', ',') : ''))));
    return h('div', { class: 'view' }, card('Přehled – ' + C.monthTitle(state.M.year, state.M.month),
      h('p', { class: 'muted' }, 'Počty podle aktuálního rozpisu. Pomůže zkontrolovat rovnoměrné rozložení služeb a pozic.'),
      h('div', { class: 'scroll' }, h('table', { class: 'grid stats' },
        h('thead', null, h('tr', null, h('th', null, 'Lékař'), cols.map(([, l]) => h('th', null, l)))), h('tbody', null, rows)))));
  }

  // ============================================================ nastavení
  function bindText(obj, key, onChange) {
    return h('input', { type: 'text', value: obj[key] == null ? '' : obj[key], oninput: e => { obj[key] = e.target.value; save(); if (onChange) onChange(); } });
  }
  function bindNumber(obj, key, min, max, allowEmpty) {
    return h('input', {
      type: 'number', min, max, value: obj[key] == null ? '' : obj[key],
      oninput: e => { const v = e.target.value; obj[key] = v === '' ? (allowEmpty ? null : min) : Number(v); save(); },
    });
  }
  function bindCheck(obj, key, onChange) {
    return h('input', { type: 'checkbox', checked: !!obj[key], onchange: e => { obj[key] = e.target.checked; save(); if (onChange) onChange(); } });
  }
  function toggleIn(arr, val, on) {
    const i = arr.indexOf(val);
    if (on && i < 0) arr.push(val);
    if (!on && i >= 0) arr.splice(i, 1);
  }

  function viewSettings() {
    const S = state.S;
    const out = h('div', { class: 'view settings' });

    const usualPosOpts = [{ value: C.JUNIOR, label: '★ JIP mladší měsíce' }]
      .concat(S.employees.map(e => ({ value: e.id, label: e.surname + ' (' + e.abbr + ')' })));
    out.append(h('div', { class: 'cols2' },
      card('Obecné', h('div', { class: 'form-grid' },
        h('span', null, 'Oddělení (nadpis rozpisu)'), bindText(S, 'department'),
        h('span', null, 'Min. lékařů na JIP (každý půlden)'), bindNumber(S, 'jipMin', 1, 6),
        h('span', null, 'Min. lékařů na oddělení'), bindNumber(S, 'oddMin', 0, 30),
        h('span', null, 'Zobrazit sloupec Oddělení'), bindCheck(S, 'showOdd'),
        h('span', null, 'Dopoledne / odpoledne v rozpisu'),
        selectEl(C.HALF_VIEWS.map(o => ({ value: o.code, label: o.label })), S.halfView, v => { S.halfView = v; save(); }))),
      card('Pozice denního provozu',
        h('div', { class: 'scroll' }, h('table', { class: 'grid pos-grid' }, h('thead', null, h('tr', null,
          h('th', null, 'Název sloupce'), h('th', null, 'Požadovaná kompetence'), h('th', null, 'Povinná'),
          h('th', { title: 'Lékař, kterého návrh na tuto pozici dává přednostně' }, 'Přednostně'),
          h('th', { title: 'Pozici nesmí dostat lékař, který má ten den službu (starší nebo mladší)' }, 'Ne v den služby'))),
          h('tbody', null, S.positions.map(p => h('tr', null,
            h('td', null, bindText(p, 'label')),
            h('td', null, selectEl(C.REQ_OPTIONS.map(o => ({ value: o.code, label: o.label })), p.req, v => { p.req = v; save(); })),
            h('td', { style: { textAlign: 'center' } }, bindCheck(p, 'mandatory')),
            h('td', null, selectEl(usualPosOpts, p.usual || '', v => { p.usual = v || null; save(); }, '—')),
            h('td', { style: { textAlign: 'center' } }, bindCheck(p, 'noService'))))))),
        h('p', { class: 'muted small' }, 'Pravidlo JIP: každý půlden aspoň ' + S.jipMin + ' lékaři, z toho aspoň jeden s kompetencí JIP starší. ' +
          'Nepovinná pozice se obsadí, kdykoli je volný lékař s kompetencí; zůstane-li prázdná, není to chyba. ' +
          'Přednostně: lékař, kterého návrh na pozici dá, kdykoli může. „★ JIP mladší měsíce“ = lékař vybraný pro daný měsíc v záložce Rozpis; ten smí jen na tuto pozici.'))));

    // zaměstnanci
    const clinicNames = [];
    for (const a of S.clinics) if (a.name && clinicNames.indexOf(a.name) < 0) clinicNames.push(a.name);
    const comps = C.BASE_COMPS.map(x => ({ code: x.code, label: x.short, title: x.label, clinic: false }))
      .concat(clinicNames.map(n => ({ code: C.clinicComp(n), label: n, title: 'Ambulance ' + n, clinic: true })));
    const DAYS = [1, 2, 3, 4, 5];
    const head = h('tr', null,
      ['Příjmení', 'Titul', 'Zkratka', 'Jiná jména v tabulkách', 'Pracovní dny', 'Preferuje', 'Max. služeb', 'Aktivní'].map(t => h('th', null, t)),
      comps.map(cp => h('th', { class: 'comp' + (cp.clinic ? ' clinic' : ''), title: cp.title }, cp.label)),
      h('th', null, ''));
    const body = S.employees.map(e => {
      const tr = h('tr', { class: C.isActive(e) ? '' : 'inactive' });
      const aliases = h('input', { type: 'text', value: (e.aliases || []).join(', '), placeholder: 'oddělte čárkou', onchange: ev => { e.aliases = ev.target.value.split(',').map(s => s.trim()).filter(Boolean); save(); } });
      const wd = h('span', { class: 'wd' }, DAYS.map(d => h('label', null, C.ISO_DOW_LABEL[d], h('input', { type: 'checkbox', checked: e.workdays.indexOf(d) >= 0, onchange: ev => { toggleIn(e.workdays, d, ev.target.checked); e.workdays.sort(); save(); } }))));
      append(tr, [
        h('td', { class: 'c-surname' }, bindText(e, 'surname')),
        h('td', { class: 'c-title' }, bindText(e, 'title')),
        h('td', { class: 'c-abbr' }, bindText(e, 'abbr')),
        h('td', { class: 'c-alias' }, aliases),
        h('td', null, wd),
        h('td', null, selectEl(C.PREF_OPTIONS.map(o => ({ value: o.code, label: o.label })), e.pref || '', v => { e.pref = v; save(); })),
        h('td', null, h('input', { type: 'number', class: 'w-xs', min: 0, max: 31, value: e.maxServices == null ? '' : e.maxServices, oninput: ev => { e.maxServices = ev.target.value === '' ? null : Number(ev.target.value); save(); } })),
        h('td', { class: 'chk' }, bindCheck(e, 'active', () => tr.classList.toggle('inactive', !e.active))),
        comps.map(cp => h('td', { class: 'chk', title: e.surname + ': ' + cp.title }, h('input', { type: 'checkbox', checked: C.hasComp(e, cp.code), onchange: ev => { toggleIn(e.comp, cp.code, ev.target.checked); save(); } }))),
        h('td', null, btn('✕', () => {
          if (confirm('Odstranit zaměstnance ' + C.fullName(e) + '? (V uložených rozpisech zůstane jako neznámý.)')) {
            S.employees.splice(S.employees.indexOf(e), 1); save(); render();
          }
        }, 'small danger', 'Odstranit'))]);
      return tr;
    });
    out.append(card('Zaměstnanci a kompetence',
      h('p', { class: 'muted' }, 'Zaškrtněte, co kdo smí dělat. Jméno se páruje s tabulkami podle příjmení, zkratky nebo „jiných jmen“ (bez ohledu na diakritiku a titul). Pracovní dny: kdy lékař chodí do práce (zkrácené úvazky). Preferuje: kam ho návrh dává přednostně (např. stálí lékaři JIP). Výchozí kompetence jsou odhadnuté z listopadového rozpisu – zkontrolujte je.'),
      h('div', { class: 'scroll' }, h('table', { class: 'grid emp-grid' }, h('thead', null, head), h('tbody', null, body))),
      h('div', { class: 'row', style: { marginTop: '8px' } }, btn('+ Přidat zaměstnance', () => {
        const name = prompt('Příjmení nového zaměstnance:');
        if (name && name.trim()) { S.employees.push(C.newEmployee(S, name.trim())); save(); render(); }
      }))));

    // ambulance
    const usualOpts = S.employees.map(e => ({ value: e.id, label: C.fullName(e) }));
    const clinicRows = S.clinics.map(a => h('tr', null,
      h('td', null, h('input', { type: 'text', value: a.name, onchange: ev => renameClinic(a, ev.target.value.trim()) })),
      h('td', null, selectEl([1, 2, 3, 4, 5].map(d => ({ value: String(d), label: C.ISO_DOW_LABEL[d] })), String(a.dow), v => { a.dow = Number(v); save(); })),
      h('td', null, selectEl([{ value: 'AM', label: 'dopoledne' }, { value: 'PM', label: 'odpoledne' }], a.half, v => { a.half = v; save(); render(); })),
      h('td', null, selectEl(usualOpts, a.usual || '', v => { a.usual = v || null; save(); }, '—')),
      h('td', null, btn('✕', () => { S.clinics.splice(S.clinics.indexOf(a), 1); save(); render(); }, 'small danger', 'Odstranit'))));
    out.append(card('Ambulance (pevný týdenní rozpis)',
      h('p', { class: 'muted' }, 'Každý řádek = jedna ambulance v daný den a půlden, obsazená jedním lékařem s kompetencí stejného názvu (sloupce v tabulce zaměstnanců). Potřebuje-li ambulance dva lékaře, přidejte řádek dvakrát. ' +
        '„Obvykle“ = lékař, kterého návrh na ambulanci dá. Ambulance bez obvyklého lékaře (nebo když obvyklý lékař nemůže) zůstane v rozpisu „neobsazeno“; ručně ji lze obsadit kliknutím na buňku. ' +
        'Zrušenou ambulanci označíte v rozpisu kliknutím na buňku → „Zavřeno“.'),
      h('table', { class: 'grid' }, h('thead', null, h('tr', null, ['Ambulance', 'Den', 'Půlden', 'Obvykle', ''].map(t => h('th', null, t)))), h('tbody', null, clinicRows)),
      h('div', { class: 'row', style: { marginTop: '8px' } }, btn('+ Přidat ambulanci', () => {
        S.clinics.push({ id: 'a' + Date.now().toString(36), name: 'Nová ambulance', dow: 1, half: 'AM', usual: null }); save(); render();
      })),
      h('label', { class: 'check', style: { marginTop: '10px' } }, bindCheck(S, 'clinicSubstitute'),
        'Když obvyklý lékař chybí nebo nemůže, navrhnout zástup (jiného lékaře s kompetencí pro ambulanci)')));

    // texty nepřítomností
    const labelsTa = h('textarea', { rows: 8, value: S.absenceLabels.map(l => l.from + ' = ' + l.to).join('\n'),
      onchange: ev => {
        S.absenceLabels = ev.target.value.split(/\r?\n/).map(line => { const i = line.indexOf('='); return i < 0 ? null : { from: line.slice(0, i).trim(), to: line.slice(i + 1).trim() }; }).filter(x => x && x.from);
        save();
      } });
    const ignoreTa = h('textarea', { rows: 3, value: S.ignoreTexts.join('\n'), onchange: ev => { S.ignoreTexts = ev.target.value.split(/\r?\n/).map(s => s.trim()).filter(Boolean); save(); } });
    const ignoreColTa = h('textarea', { rows: 2, value: S.ignoreColumns.join('\n'), onchange: ev => { S.ignoreColumns = ev.target.value.split(/\r?\n/).map(s => s.trim()).filter(Boolean); save(); } });
    out.append(h('div', { class: 'cols2' },
      card('Texty nepřítomností → sloupec „Stáže, dovolená“',
        h('p', { class: 'muted' }, 'Jeden převod na řádek: „text v tabulce = text ve výstupu“. Prázdná pravá strana = jen jméno a dny (dovolená). Ostatní texty se převezmou beze změny.'),
        labelsTa),
      card('Ignorovat',
        h('p', { class: 'muted' }, 'Texty v buňkách, které nejsou nepřítomnost (stačí začátek textu, jeden na řádek):'), ignoreTa,
        h('p', { class: 'muted' }, 'Sloupce tabulky, které nejsou zaměstnanci (jméno v záhlaví):'), ignoreColTa)));

    // záloha
    const bkIn = h('input', { type: 'file', accept: '.json', style: { display: 'none' }, onchange: e => { const f = e.target.files[0]; if (f) importBackup(f); e.target.value = ''; } });
    out.append(card('Záloha a přenos na jiný počítač',
      h('p', { class: 'muted' }, 'Nastavení i rozpracované měsíce se ukládají jen v tomto prohlížeči na tomto počítači. Pro přenos nebo zálohu použijte soubor .json (tlačítka zde nebo nahoře v liště; zálohu lze také přetáhnout do okna).'),
      h('div', { class: 'row' },
        btn('Stáhnout zálohu (vše)', () => exportBackup(true), 'primary'),
        btn('Stáhnout jen nastavení', () => exportBackup(false)),
        btn('Načíst zálohu ze souboru .json…', () => bkIn.click()), bkIn),
      h('div', { class: 'row' },
        btn('Smazat data měsíce ' + C.monthTitle(state.M.year, state.M.month), () => {
          if (confirm('Smazat nepřítomnosti, služby a rozpis pro ' + C.monthTitle(state.M.year, state.M.month) + '?')) {
            lsDel(KEY_MONTH + C.monthKey(state.M.year, state.M.month));
            state.M = C.newMonth(state.M.year, state.M.month); save(); render();
          }
        }, 'danger'),
        btn('Obnovit výchozí nastavení', () => {
          if (confirm('Vrátit nastavení (zaměstnanci, kompetence, ambulance…) do výchozího stavu?')) { state.S = C.defaultSettings(); save(); render(); }
        }, 'danger'))));
    return out;
  }

  function renameClinic(a, name) {
    const S = state.S;
    const old = a.name;
    if (!name || name === old) return;
    const others = S.clinics.filter(x => x !== a && x.name === old).length;
    a.name = name;
    if (!others) {
      for (const e of S.employees) {
        const i = e.comp.indexOf(C.clinicComp(old));
        if (i >= 0) e.comp[i] = C.clinicComp(name);
      }
    }
    save();
    render();
  }

  function exportBackup(withMonths) {
    saveNow();
    const months = {};
    if (withMonths) for (const k of lsKeys()) if (k.indexOf(KEY_MONTH) === 0) months[k.slice(KEY_MONTH.length)] = lsGet(k);
    const data = { app: 'rozpis', version: 1, exported: new Date().toISOString(), settings: state.S, months };
    const d = new Date();
    const stamp = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    downloadBlob(new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' }), (withMonths ? 'rozpis-zaloha-' : 'rozpis-nastaveni-') + stamp + '.json');
  }

  async function importBackup(file) {
    try {
      let data;
      try { data = JSON.parse(await file.text()); } catch (e) { throw new Error('soubor ' + file.name + ' není platný JSON'); }
      if (!data || data.app !== 'rozpis' || !data.settings) throw new Error('soubor ' + file.name + ' není záloha aplikace Rozpis');
      const n = Object.keys(data.months || {}).length;
      if (!confirm('Načíst zálohu ' + file.name + ' z ' + fmtDateTime(data.exported) + '? Přepíše nastavení' + (n ? ' a ' + n + ' ' + plural(n, 'uložený měsíc', 'uložené měsíce', 'uložených měsíců') : '') + ' v tomto prohlížeči.')) return;
      state.S = C.normalizeSettings(data.settings);
      for (const k in data.months || {}) lsSet(KEY_MONTH + k, data.months[k]);
      lsSet(KEY_SETTINGS, state.S);
      state.M = loadMonth(state.M.year, state.M.month);
      render();
      toast('Záloha načtena: nastavení' + (n ? ' + ' + n + ' ' + plural(n, 'měsíc', 'měsíce', 'měsíců') : ''), 'ok');
    } catch (e) { toast('Zálohu nelze načíst: ' + e.message, 'error', 9000); }
  }

  // ============================================================ nápověda
  function viewHelp() {
    const li = t => h('li', null, t);
    return h('div', { class: 'view help' }, card('Jak na to',
      h('ol', null,
        li('Nahoře vyberte měsíc (◀ ▶).'),
        li('Záložka 1 Nepřítomnosti: přetáhněte tabulku nepřítomností (.xlsx stažený z Google disku) nebo zadejte odkaz na Google tabulku. List pro daný měsíc se najde sám. Kliknutím na buňku lze nepřítomnost upravit (např. jen dopoledne).'),
        li('Záložka 2 Služby: vložte služby starší/mladší zkopírované z tabulky služeb (Ctrl+C → Ctrl+V), nebo je vyberte ručně. Konflikty se ukážou hned.'),
        li('Záložka 3 Rozpis: vyberte „JIP mladší měsíce“ a klikněte na „Navrhnout denní provoz“. Návrh obsadí Konz, JIP, ambulance a oddělení. Každou buňku pak můžete kliknutím upravit – ruční úpravy (modrý roh) nový návrh nepřepíše. Zrušenou ambulanci označte v jejím dialogu jako „Zavřeno“.'),
        li('Až je vše zelené, „Export do Excelu“ nebo „Tisk / PDF“.')),
      h('h3', null, 'Pravidla, která aplikace hlídá'),
      h('ul', null,
        li('Každý den služba starší i mladší, každá lékařem s odpovídající kompetencí; nikdo nemá obě služby v jednom dni.'),
        li('Den po službě nemá lékař žádnou pozici (ani další službu). Služba posledního dne minulého měsíce se bere ze záložky Služby.'),
        li('Nepřítomný lékař (dovolená, kurz, …) nedostane nic; nepřítomnost jen dopoledne/odpoledne blokuje jen ten půlden.'),
        li('JIP: každý půlden aspoň ' + state.S.jipMin + ' lékaři, z toho aspoň jeden s kompetencí JIP starší. Pokud to jde, obsadí se všechny pozice JIP.'),
        li('JIP mladší měsíce (vybírá se v záložce Rozpis) je na ' + C.juniorLabel(state.S) + ', kdykoli může, a jinou pozici ani oddělení nedostane.'),
        li('Přednostní lékaři pozic (Nastavení → Pozice), např. Ei na JIP 1 a Fia na JIP 2.'),
        li('Konz 1 a Konz 2 jsou obsazené vždy. ' + (state.S.positions.filter(p => p.noService).map(p => p.label).join(', ') || 'Žádnou pozici') + ' nesmí mít lékař, který má ten den službu.'),
        li('Ambulance podle týdenního rozpisu (dopoledne/odpoledne). Návrh na ni dá obvyklého lékaře; bez něj zůstane „neobsazeno“ (upozornění, ne chyba). Zrušená ambulance = „zavřeno“.'),
        li('V době ambulance nemůže lékař dělat JIP, Konz ani jinou ambulanci; nikdo nemá dvě pozice ve stejném půldni.'),
        li('Na oddělení nesmí být lékař, který má ten den JIP.'),
        li('O víkendech a svátcích se obsazují jen služby.')),
      h('h3', null, 'Ukládání a záloha'),
      h('p', null, 'Vše se ukládá průběžně do prohlížeče na tomto počítači. Pro přenos na jiný počítač: tlačítko „Uložit zálohu“ nahoře stáhne soubor .json, „Načíst zálohu“ ho obnoví (soubor lze také přetáhnout do okna). Tabulky na Google disku aplikace nikdy nemění.')));
  }

  // ================================================================= export
  async function exportXlsx() {
    if (typeof ExcelJS === 'undefined') { toast('Chybí knihovna ExcelJS.', 'error'); return; }
    try {
      const wb = await buildWorkbook();
      const buf = await wb.xlsx.writeBuffer();
      const M = state.M;
      downloadBlob(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
        'Rozpis_' + C.monthKey(M.year, M.month) + '_' + C.MONTHS[M.month - 1] + '.xlsx');
    } catch (e) { toast('Export se nezdařil: ' + e.message, 'error'); }
  }

  /** Sestaví sešit ExcelJS: list Rozpis (vzhled podle papírového rozpisu), Přehled, Kontrola. */
  async function buildWorkbook() {
    const c = ctx(), S = state.S, M = state.M;
    const problems = C.checkMonth(c);
    const model = C.rosterModel(c, problems);
    const wb = new ExcelJS.Workbook();
    wb.creator = 'Rozpis služeb';
    wb.created = new Date();
    const thin = { style: 'thin', color: { argb: 'FF000000' } };
    const border = { top: thin, left: thin, bottom: thin, right: thin };
    const solid = argb => ({ type: 'pattern', pattern: 'solid', fgColor: { argb }, bgColor: { argb } });
    const ncol = model.cols.length;

    const ws = wb.addWorksheet('Rozpis', { views: [{ state: 'frozen', ySplit: 4 }] });
    const widths = { DATE: 7.5, DOW: 5, SVC: 13, POS: 8, ODD: 20, CLIN: 10, NOTE: 44 };
    ws.columns = model.cols.map(col => ({ width: col.kind === 'POS' && col.half ? 6.5 : (widths[col.kind] || 10) }));
    ws.mergeCells(1, 1, 1, ncol);
    const title = ws.getCell(1, 1);
    title.value = 'Služby lékařů ' + S.department;
    title.font = { bold: true, size: 14 };
    title.alignment = { horizontal: 'center' };
    ws.mergeCells(2, 1, 2, 2);
    ws.getCell(2, 1).value = C.MONTHS[M.month - 1];
    ws.getCell(2, 3).value = M.year;
    for (let i = 1; i <= 3; i++) {
      const cell = ws.getCell(2, i);
      cell.fill = solid('FFFFF2CC'); cell.border = border; cell.font = { bold: true };
      cell.alignment = { horizontal: 'center' };
    }
    const hr = ws.getRow(4);
    model.cols.forEach((col, i) => {
      const cell = hr.getCell(i + 1);
      cell.value = col.label;
      cell.font = { bold: true };
      cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
      cell.border = border;
    });
    hr.height = 30;
    let anyTwoLines = false;
    model.rows.forEach((r, ri) => {
      const row = ws.getRow(5 + ri);
      let twoLines = false;
      model.cols.forEach((col, i) => {
        const v = r.cells[col.key];
        const cell = row.getCell(i + 1);
        cell.value = v.text || null;
        cell.border = border;
        const lines = v.text.indexOf('\n') >= 0;
        if (lines) twoLines = true;
        const wrap = col.kind === 'NOTE' || col.kind === 'ODD' || lines;
        cell.alignment = { horizontal: col.kind === 'NOTE' ? 'left' : 'center', vertical: 'middle', wrapText: wrap };
        cell.font = { bold: !r.c.working && (col.kind === 'DATE' || col.kind === 'DOW' || col.kind === 'SVC'), size: col.kind === 'NOTE' ? 9 : 11 };
        if (v.closed || v.vacant) cell.font = { italic: true, size: 9, color: { argb: 'FF666666' } };
        if (!r.c.working) cell.fill = solid('FFD9D9D9');
        else if (v.na) cell.fill = solid('FFF2F2F2');
      });
      if (twoLines) { row.height = 28; anyTwoLines = true; }
    });
    if (anyTwoLines) {
      const note = ws.getCell(5 + model.rows.length + 1, 1);
      note.value = 'Dvě zkratky v buňce: nahoře dopoledne, dole odpoledne.';
      note.font = { italic: true, size: 9 };
    }
    ws.pageSetup = {
      paperSize: 9, orientation: ncol > 11 ? 'landscape' : 'portrait',
      fitToPage: true, fitToWidth: 1, fitToHeight: 1, horizontalCentered: true,
      margins: { left: 0.3, right: 0.3, top: 0.4, bottom: 0.4, header: 0.2, footer: 0.2 },
    };

    // přehled
    const st = C.computeStats(c);
    const ws2 = wb.addWorksheet('Přehled');
    const heads = [['Lékař', 24], ['Služby starší', 9], ['Služby mladší', 9], ['Víkend/svátek', 9], ['JIP (dny)', 9], ['Konz (dny)', 9], ['Ambulance (půldny)', 11], ['Oddělení (dny)', 9], ['Nepřítomen (prac. dny)', 11], ['Volno po službě', 9]];
    ws2.columns = heads.map(([, w]) => ({ width: w }));
    const h2 = ws2.getRow(1);
    heads.forEach(([l], i) => { const cell = h2.getCell(i + 1); cell.value = l; cell.font = { bold: true }; cell.alignment = { wrapText: true, horizontal: 'center', vertical: 'middle' }; cell.border = border; });
    h2.height = 32;
    S.employees.forEach((e, i) => {
      const s = st[e.id];
      const vals = [e.surname, s.ST, s.ML, s.WE, s.JIP, s.KONZ, s.CLIN, s.ODD, s.ABS, s.POST];
      const row = ws2.getRow(2 + i);
      vals.forEach((v, j) => { const cell = row.getCell(j + 1); cell.value = j === 0 ? v : (v || null); cell.border = border; if (j) cell.alignment = { horizontal: 'center' }; });
    });

    // kontrola
    if (problems.length) {
      const ws3 = wb.addWorksheet('Kontrola');
      ws3.columns = [{ width: 8 }, { width: 12 }, { width: 90 }];
      ws3.getRow(1).values = ['Den', 'Závažnost', 'Popis'];
      ws3.getRow(1).font = { bold: true };
      problems.slice().sort((a, b) => a.day - b.day).forEach((p, i) => {
        ws3.getRow(2 + i).values = [p.day + '. ' + M.month + '.', p.sev === 'error' ? 'chyba' : 'upozornění', p.msg];
      });
    }
    return wb;
  }

  // ================================================================== tisk
  function printRoster() {
    const c = ctx();
    const ncol = C.rosterModel(c, []).cols.length;
    $('#page-style').textContent = '@page { size: A4 ' + (ncol > 11 ? 'landscape' : 'portrait') + '; margin: 8mm; }';
    if (state.tab !== 'roster') { state.tab = 'roster'; render(); }
    setTimeout(() => window.print(), 50);
  }

  // ========================================================= pro testování
  window.RozpisApp = {
    state, render, ctx, buildWorkbook, importServicesText, importServicesFile, propose, setTab, loadFromGoogle,
    importBackup, openFile, firstRun,
    loadWorkbookBuffer: async (buf, name) => {
      const wb = new ExcelJS.Workbook();
      await wb.xlsx.load(buf);
      state.wb = wb; state.wbName = name; state.wbSheets = wb.worksheets.map(w => w.name);
      applyWorkbook(true);
    },
    changeMonth,
  };

  render();
  if (firstRun) welcome();
})();
