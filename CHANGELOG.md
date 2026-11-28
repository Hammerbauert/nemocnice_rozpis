# Změny (changelog)

Podstatné změny aplikace Rozpis, nejnovější nahoře.

## Verze 2.1 – 28. 11. 2026 – nový vzhled

- **Rozložení jako aplikace.** Místo tmavé horní lišty je vlevo postranní panel s ikonami:
  kroky měsíce *1 Nepřítomnosti → 2 Služby → 3 Rozpis* (hotový krok má zelenou fajfku,
  počet chyb rozpisu je u kroku 3 červeně), pod nimi *Přehled, Nastavení, Nápověda*
  a dole *Uložit zálohu / Načíst zálohu*. Panel lze zúžit na ikony (*Zúžit panel*);
  na obrazovce užší než 1100 px je zúžený sám.
- **Záhlaví stránky** s názvem a popisem kroku, výběrem měsíce (‹ ›) a stavem kontroly.
  V kroku Rozpis jsou tu také *Export do Excelu* a *Tisk / PDF*.
- **Tabulky** mají záhlaví, které při posouvání zůstává nahoře (tabulka se posouvá ve svém
  rámečku); po úpravě buňky zůstane tabulka na stejném místě. Víkendy a svátky jsou
  světle šedomodré, buňka rozpisu pod myší se zvýrazní.
- **Tlačítka s ikonami**, jednotná pole formulářů, nové dialogy a oznámení (nejvýš 4 najednou),
  legenda pod rozpisem, souhrn kontroly pravidel se štítky chyb a upozornění.
- Nastavení → *Obecné* má popisky nad poli.
- Tisk a export do Excelu se nezměnily.

## Verze 2 – 28. 11. 2026

### Nová pravidla návrhu a kontroly

- **JIP mladší měsíce.** V záložce *3 Rozpis* se pro každý měsíc vybere jeden lékař
  s kompetencí JIP mladší. Návrh ho dá na JIP 3, kdykoli to dovolí nepřítomnosti a služby.
  Jinou pozici ani oddělení nedostane. Kontrola hlásí chybu, když je jinde, a upozornění,
  když je volný a na JIP 3 není.
- **Přednostní lékaři pozic** (Nastavení → Pozice → *Přednostně*):
  Eichlová na JIP 1, Fialová na JIP 2, JIP 3 pro JIP mladšího měsíce. Když JIP mladší
  měsíce chybí, dostane JIP 3 přednostně jiný lékař s kompetencí JIP mladší.
- **JIP: obsazují se všechny 3 pozice, pokud to jde.** JIP 1 zůstává nepovinná
  (prázdná není chyba), ale návrh ji obsadí, kdykoli je volný lékař s kompetencí.
  Dříve ji dostal jen lékař s preferencí JIP.
- **Konz 1 nesmí mít lékař, který má ten den službu** (starší nebo mladší).
  Nastavitelné u každé pozice: Nastavení → Pozice → *Ne v den služby*.
- **Zrušená ambulance („zavřeno“).** Kliknutím na buňku ambulance v rozpisu → *Zavřeno*.
  Ambulance se ten den neobsazuje ani nekontroluje a v rozpisu je napsáno „zavřeno“.
  Nový návrh ji nechá zavřenou. Tlačítko *Otevřít* ji vrátí.
- **Ambulance bez obvyklého lékaře zůstane „neobsazeno“.** Návrh na ambulanci dá jen
  jejího obvyklého lékaře (Nastavení → Ambulance → *Obvykle*). Když ho ambulance nemá
  nebo lékař nemůže, je v rozpisu „neobsazeno“ (upozornění, ne chyba). Dřívější chování,
  kdy návrh hledal zástup s kompetencí, lze zapnout zaškrtnutím pod tabulkou ambulancí.

### Rozpis, tisk a export

- **Dopoledne a odpoledne rozděleně.** Když má pozici dopoledne jiný lékař než odpoledne,
  jsou v buňce dvě zkratky pod sebou: nahoře dopoledne, dole odpoledne.
  Pod tabulkou je vysvětlivka (i v tisku a v Excelu).
  Nastavení → Obecné nabízí i samostatné sloupce dop./odp. u každé pozice,
  nebo původní zápis „Erb/Muš“.
- **Bez „Dr.“** ve sloupcích Služba ST / ML (obrazovka, tisk, export) a v listu *Přehled*.
  Sloupce služeb jsou užší.

### Záloha

- Tlačítka **Uložit zálohu** a **Načíst zálohu** jsou nově v horní liště, vždy po ruce.
- Zálohu (.json) lze také **přetáhnout do okna** aplikace. Přetažený .xlsx se načte
  jako tabulka nepřítomností.
- **Při prvním spuštění** v novém prohlížeči aplikace nabídne načtení zálohy ze souboru.
- Srozumitelnější hlášení, když vybraný soubor není záloha aplikace Rozpis.
- Záloha z verze 1 dostane při načtení nová pravidla automaticky: Konz 1 *Ne v den služby*,
  JIP 1 Eichlová, JIP 2 Fialová, JIP 3 JIP mladší měsíce. Lze je změnit v Nastavení.

### Soubor Rozpis.html

- Dlouhý nečitelný blok uvnitř `Rozpis.html` je knihovna ExcelJS (čtení a zápis .xlsx),
  nejsou to data. Je nově až na konci souboru s vysvětlujícím komentářem, takže kód
  aplikace je na začátku.

### Pro správce

- Váhy návrhu jsou na jednom místě: `WEIGHTS` a `SERVICE_WEIGHTS` v `src/core.js`.
  Návod k úpravám je v `CHEATSHEET.md`.
- Testy: 37 testů logiky (`gjs tests/test_core.js`), 42 kontrol v prohlížeči
  (`tests/e2e_firefox.py`).

## Verze 1 – 15. 11. 2026

První verze: jednosouborová aplikace `Rozpis.html`.

- Načtení nepřítomností z xlsx staženého z Google disku nebo přes Google odkaz.
- Vložení služeb ze schránky nebo z xlsx, *Doplnit prázdné služby*.
- Návrh denního provozu (Konz 1–2, JIP 1–3, ambulance, oddělení) a kontrola pravidel.
- Ruční úpravy buněk, varianty návrhu, sloupec *Stáže, dovolená*.
- Export do Excelu, tisk / PDF, ukládání v prohlížeči a záloha do souboru.
