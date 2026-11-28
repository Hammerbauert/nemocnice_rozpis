/*
 * Výchozí nastavení aplikace Rozpis.
 *
 * Zaměstnanci jsou převzati z tabulky nepřítomností (list listopad26) a kompetence
 * jsou ODHADNUTÉ z listopadového rozpisu (vystup.jpeg) – v aplikaci je zkontrolujte
 * a doplňte (Nastavení → Zaměstnanci a kompetence).
 * Ambulance jsou jen ukázka ze zadání – nastavte skutečné dny a kompetence.
 *
 * Kódy kompetencí: ST = služba starší, ML = služba mladší, JIP_ST = JIP starší,
 * JIP_ML = JIP mladší, KONZ = konziliář, ODD = oddělení, „A:<název>“ = ambulance.
 * workdays: dny v týdnu, kdy lékař chodí do práce (1 = pondělí … 5 = pátek).
 * pref: preferovaná pozice (JIP / KONZ / ODD) – návrh ji upřednostní.
 *
 * Pozice: usual = přednostní lékař (id zaměstnance), nebo '@jipml' = „JIP mladší
 * měsíce“ (vybírá se v záložce Rozpis pro každý měsíc). noService = pozici nesmí
 * dostat lékař, který má ten den službu (Konz 1).
 */
(function (root) {
  'use strict';
  const E = (id, surname, abbr, comp, extra) => Object.assign({
    id, surname, title: 'Dr.', abbr, aliases: [], comp, workdays: [1, 2, 3, 4, 5],
    pref: '', maxServices: null, active: true,
  }, extra || {});

  root.ROZPIS_DEFAULTS = {
    version: 2,
    department: 'NEUROLOGIE',
    jipMin: 2,
    oddMin: 2,
    showOdd: true,
    halfView: 'lines',        // zobrazení půldnů v rozpisu: 'lines' | 'cols' | 'slash'
    clinicSubstitute: false,  // ambulanci bez obvyklého lékaře nechat neobsazenou
    googleUrl: '',
    positions: [
      { id: 'K1', label: 'Konz 1', req: 'KONZ', mandatory: true, noService: true, usual: null },
      { id: 'K2', label: 'Konz 2', req: 'KONZ', mandatory: true, noService: false, usual: null },
      { id: 'JIP1', label: 'JIP 1', req: 'JIP_ST', mandatory: false, noService: false, usual: 'eichlova' },
      { id: 'JIP2', label: 'JIP 2', req: 'JIP_ST', mandatory: true, noService: false, usual: 'fialova' },
      { id: 'JIP3', label: 'JIP 3', req: 'JIP', mandatory: true, noService: false, usual: '@jipml' },
    ],
    employees: [
      E('jira', 'Jíra', 'Jí', ['ST', 'JIP_ST']),
      E('eichlova', 'Eichlová', 'Ei', ['ST', 'JIP_ST', 'KONZ'], { pref: 'JIP' }),
      E('fialova', 'Fialová', 'Fia', ['ST', 'JIP_ST'], { pref: 'JIP' }),
      E('rehackova', 'Řeháčková', 'Řeh', ['ST', 'JIP_ST']),
      E('simerova', 'Šimerová', 'Šim', []),
      E('kralik', 'Králík', 'Krá', []),
      E('pilarova', 'Pilařová', 'Pil', ['ST', 'KONZ']),
      E('lubianova', 'Lubianová', 'Lub', ['ML', 'JIP_ML', 'KONZ', 'ODD']),
      E('smutny', 'Smutný', 'Smu', []),
      E('jehlarova', 'Jehlářová', 'Jeh', ['ML', 'JIP_ML', 'KONZ', 'ODD']),
      E('nemec', 'Němec', 'Něm', ['ML', 'JIP_ML', 'KONZ', 'ODD']),
      E('zanova', 'Záňová', 'Záň', ['ML', 'KONZ', 'ODD']),
      E('hajkova', 'Hájková', 'Háj', ['ML', 'JIP_ML', 'KONZ', 'ODD']),
      E('musinska', 'Mušinská', 'Muš', ['ML', 'JIP_ML', 'KONZ', 'ODD']),
      E('marackova', 'Maráčková', 'Mar', ['ML', 'JIP_ML', 'ODD'], { pref: 'JIP' }),
      E('mauerova', 'Mauerová', 'Mau', []),
      E('vykydalova', 'Vykydalová', 'Vyk', []),
      E('knittelova', 'Knittelová', 'Kni', ['ST']),
      E('trnena', 'Trněná', 'Trn', ['ST', 'JIP_ST', 'KONZ']),
      E('reznickova', 'Řezníčková', 'Řez', ['KONZ'], { workdays: [5] }),
      E('dienelt', 'Dienelt', 'Die', []),
      E('erbertova', 'Erbertová', 'Erb', ['KONZ', 'ODD']),
      E('zeleny', 'Zelený', 'Zel', []),
      E('havlikova', 'Havlíková', 'Hav', ['ST']),
      E('peprlova', 'Peprlová', 'Pep', ['ML']),
    ],
    clinics: [
      { id: 'a1', name: 'Sono', dow: 1, half: 'AM', usual: null },
      { id: 'a2', name: 'Sono', dow: 1, half: 'PM', usual: null },
      { id: 'a3', name: 'EMG', dow: 2, half: 'AM', usual: null },
      { id: 'a4', name: 'EXPY', dow: 3, half: 'PM', usual: null },
      { id: 'a5', name: 'Hlavy', dow: 4, half: 'PM', usual: null },
    ],
    absenceLabels: [
      { from: 'x', to: '' }, { from: 'dov', to: '' }, { from: 'dov.', to: '' },
      { from: 'dovolená', to: '' }, { from: 'dovolena', to: '' },
      { from: 'kurz', to: 'kurz' }, { from: 'kongres', to: 'kongres' }, { from: 'kong.', to: 'kongres' },
      { from: 'csns', to: 'čsns' }, { from: 'nv', to: 'NV' },
      { from: 'studijní', to: 'stud.' }, { from: 'studijni', to: 'stud.' },
    ],
    ignoreTexts: ['zákaz', 'dovolených'],
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
