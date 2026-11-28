# Rozpis služeb a denního provozu

Aplikace pro sestavení měsíčního rozpisu lékařů:

- **služby** – služba starší (ST) a služba mladší (ML) na každý den,
- **denní provoz** v pracovní dny – Konz 1, Konz 2, JIP 1–3, oddělení,
- **ambulance** podle pevného týdenního rozpisu (dopoledne / odpoledne),
- sloupec **Stáže, dovolená**, který se vyplní sám z tabulky nepřítomností.

Vstupem je tabulka nepřítomností (z Google disku) a služby, které si lékaři domluví mezi sebou.
Aplikace hlídá pravidla (kompetence, volno po službě, JIP, ambulance, …), navrhne obsazení
denního provozu a výsledek vyexportuje do Excelu nebo vytiskne / uloží do PDF.

---

## Instalace a spuštění (Windows)

1. Stáhněte si repozitář z GitHubu (zelené tlačítko **Code → Download ZIP**) a rozbalte ho.

Nic se neinstaluje. Celá aplikace je jediný soubor **`Rozpis.html`**.

1. Zkopírujte `Rozpis.html` kamkoli: na plochu, do sdílené složky nebo na USB.
2. Otevřete ho dvojklikem. Spustí se ve výchozím prohlížeči (Microsoft Edge, Chrome nebo Firefox).
   - Když se soubor otevře v jiném programu: pravé tlačítko → **Otevřít v programu** → **Microsoft Edge**.
3. Internet není potřeba. Výjimkou je jen volitelné načítání tabulky přímo z Google odkazu.

Python ani nic jiného není ke spuštění potřeba (Python slouží jen k úpravám aplikace, viz konec).

Při prvním otevření v novém prohlížeči aplikace nabídne **načtení zálohy** (.json).
Kdo už zálohu má, obnoví tím nastavení i rozpracované měsíce.

---

## Postup každý měsíc

Vlevo je postranní panel s kroky 1–3 (hotový krok má zelenou fajfku, chyby v rozpisu červené číslo)
a s tlačítky zálohy. Panel lze zúžit na ikony tlačítkem *Zúžit panel* (na menších obrazovkách je zúžený sám).

1. **Měsíc** – vpravo nahoře šipkami ‹ › vyberte měsíc (výchozí je příští měsíc).
2. **1 Nepřítomnosti**
   - Na Google disku otevřete tabulku nepřítomností → *Soubor → Stáhnout → Microsoft Excel (.xlsx)*.
   - Stažený soubor přetáhněte do aplikace (nebo klikněte a vyberte ho).
   - List pro vybraný měsíc (např. `listopad26`) se najde sám. Najde se i list dalšího měsíce,
     aby šlo napsat např. „Ei 24-30. (do 6.12.)“.
   - Kliknutím na buňku lze nepřítomnost upravit: *celý den → jen dopoledne → jen odpoledne → přítomen → původní*.
     Úprava platí jen v aplikaci, tabulku na Google disku nemění.
3. **2 Služby**
   - V tabulce služeb označte řádky (den, služba starší, služba mladší), zkopírujte je (Ctrl+C),
     vložte do pole (Ctrl+V) a klikněte na **Načíst vložené služby**. Služby jde také vybrat ručně v tabulce.
   - Konflikty se ukážou hned (lékař má dovolenou, službu den předem, chybí mu kompetence…).
   - **Doplnit prázdné služby** navrhne lékaře pro dny, které nikdo nevzal.
4. **3 Rozpis**
   - V liště nad tabulkou vyberte **JIP mladší měsíce** (lékař, který je tento měsíc pevně na JIP 3).
   - **Navrhnout denní provoz** obsadí Konz, JIP, ambulance a oddělení ve všech pracovních dnech.
   - Kliknutím na buňku ji upravíte. Ručně upravená buňka má modrý roh a nový návrh ji nezmění.
   - Ambulance, která se ten den ruší: klik na buňku → **Zavřeno**. V rozpisu bude „zavřeno“.
   - **Jiná varianta** = jiný návrh podle stejných pravidel.
   - Červené buňky porušují pravidlo. Seznam problémů je nad tabulkou (kliknutím přejdete na den).
   - Hotový rozpis: **Export do Excelu** nebo **Tisk / PDF** (vpravo nahoře).

Na zkoušku: zvolte listopad 2026, přetáhněte `Nepřítomnost.xlsx` a do Služeb vložte obsah
souboru `ukazka/sluzby_listopad2026.txt` (služby z listopadového rozpisu).

---

## První nastavení (jednou) – záložka Nastavení

> **Výchozí nastavení je odhad z listopadového rozpisu (`vystup.jpeg`). Zkontrolujte ho.**

- **Zaměstnanci a kompetence** – zaškrtněte, co kdo smí dělat:
  služba starší / mladší, JIP starší / mladší, Konz, Oddělení a jednotlivé ambulance.
  - *Zkratka* se používá v rozpisu (Fia, Ei, Jí…).
  - *Jiná jména v tabulkách* jsou pro případ, že je lékař v tabulce zapsán jinak.
  - *Pracovní dny* slouží pro zkrácené úvazky (např. Řezníčková jen v pátek – také odhad).
  - *Preferuje* určuje skupinu pozic, kam návrh lékaře dává přednostně (např. stálí lékaři JIP: Ei, Fia, Mar).
  - *Max. služeb* je strop pro „Doplnit prázdné služby“ (např. externisté).
  - Lékaři Šimerová, Králík, Smutný, Mauerová, Vykydalová, Dienelt a Zelený v listopadovém rozpisu
    nefigurují, takže zatím nemají žádnou kompetenci. Pravděpodobně patří k ambulancím.
- **Ambulance** – týdenní rozpis: název, den, dopoledne/odpoledne a **obvyklý lékař**.
  Výchozí řádky (Sono, EMG, EXPY, Hlavy) jsou **jen ukázka ze zadání** – nastavte skutečné dny.
  Ke každé ambulanci zaškrtněte lékařům kompetenci (sloupce s názvem ambulance v tabulce zaměstnanců).
  - Návrh dá na ambulanci jen jejího obvyklého lékaře. Bez obvyklého lékaře (nebo když nemůže)
    zůstane ambulance v rozpisu „neobsazeno“. Je to upozornění, ne chyba. Ručně ji lze obsadit kliknutím.
  - Zaškrtnutím *navrhnout zástup* pod tabulkou bude návrh hledat i jiného lékaře s kompetencí.
- **Pozice denního provozu** – názvy sloupců, požadovaná kompetence a další volby:
  - *Povinná*: povinná pozice se obsadí vždy. Nepovinná (JIP 1) se obsadí, kdykoli je volný lékař
    s kompetencí. Když zůstane prázdná, není to chyba.
  - *Přednostně*: lékař, kterého návrh na pozici dá, kdykoli může. Výchozí: JIP 1 Eichlová,
    JIP 2 Fialová, JIP 3 „★ JIP mladší měsíce“ (lékař vybraný v záložce Rozpis).
  - *Ne v den služby*: pozici nesmí mít lékař, který má ten den službu. Výchozí: Konz 1.
- **Dopoledne / odpoledne v rozpisu** (Obecné): dvě zkratky pod sebou (výchozí), samostatné
  sloupce dop./odp., nebo zápis „Erb/Muš“.
- **Texty nepřítomností** – jak se texty z tabulky přepíšou do sloupce „Stáže, dovolená“
  (např. `Csns = čsns`, `x =` → jen jméno a dny).

---

## Tabulka nepřítomností – co aplikace čte

- Každý měsíc je jeden list. Název listu obsahuje měsíc a rok (`listopad26`, `duben2026`, i `srpen26q`).
- 1. řádek obsahuje jména (příjmení) a 1. sloupec den v měsíci.
- **Nepřítomnost = jakýkoli text v buňce** (x, Dov, Kurz, NV, kongres…) **nebo barevná výplň bez textu**
  (např. červená). Šedé víkendové řádky se ignorují.
- Víkendy a státní svátky (včetně Velikonoc) si aplikace počítá sama. Na šedé řádky v tabulce
  se nespoléhá, protože například v prosinci jsou posunuté o den.
- Text „Zákaz dovolených“ se za nepřítomnost nepovažuje (Nastavení → Ignorovat).
- Jméno ze záhlaví, které aplikace nezná (např. `Nemcová`, `Ceé`, `Sykáčková` v jiných měsících),
  se ukáže v záložce 1. Lze ho přiřadit existujícímu lékaři, přidat jako nového nebo ignorovat.

### Načtení přímo z Google odkazu (bez stahování)

V záložce 1 vložte odkaz na tabulku, zkontrolujte název listu a klikněte na **Načíst z Google**.

- Tabulka musí být sdílená **„Kdokoli s odkazem může zobrazit“**. Pozor: kdo má odkaz, uvidí
  nepřítomnosti všech. Zvažte, zda je to u vás přípustné.
- **Omezení: přes odkaz se nenačtou barvy buněk**, jen texty. Nepřítomnost vyznačená jen barvou
  (v listopadu např. Eichlová 13. a 24.–30. 11.) by chyběla. Řešení: stáhnout xlsx, nebo do buněk
  vždy něco napsat (stačí „x“).
- Důvod: Google nedovolí stránce otevřené ze souboru (`file://`) stáhnout celý xlsx. Kdyby aplikace
  běžela z webového serveru (např. intranet, `http://…`), stáhne se přes odkaz celý xlsx i s barvami.

---

## Formát služeb pro vložení

Stačí zkopírovat řádky z libovolné tabulky. Aplikace pozná:

```
1.11.   ne   Dr. Fialová     Dr. Mušinská      ← den, (den v týdnu), starší, mladší
2       Řeháčková            Maráčková         ← stačí příjmení
Fia     Muš                                    ← bez dne = postupně od 1., zkratky jsou v pořádku
```

Sloupce mohou být oddělené tabulátorem (kopie z Excelu / Google tabulek), středníkem nebo čárkou.
Záhlaví se přeskočí. Nerozpoznaná jména aplikace vypíše.
Služby lze načíst i ze souboru xlsx (tlačítko „Ze souboru xlsx…“).

---

## Pravidla, která aplikace hlídá

1. Každý den je obsazená služba starší i mladší, každá lékařem s odpovídající kompetencí.
2. Nikdo nemá službu starší i mladší ve stejný den.
3. **Den po službě** nemá lékař žádnou pozici, ani další službu. Služba z posledního dne
   předchozího měsíce se bere z uloženého předchozího měsíce nebo se zadá v záložce Služby.
4. Nepřítomný lékař nedostane nic. Nepřítomnost jen dopoledne/odpoledne blokuje jen ten půlden.
5. **JIP**: každý půlden aspoň 2 lékaři (nastavitelné), z toho aspoň jeden s kompetencí JIP starší.
   Pokud to jde, obsadí se všechny tři pozice JIP.
6. **JIP mladší měsíce** je na JIP 3, kdykoli může, a jinou pozici ani oddělení nedostane.
7. Konz 1 a Konz 2 jsou obsazené vždy. **Konz 1 nesmí mít lékař, který má ten den službu.**
8. Ambulance se obsazují podle týdenního rozpisu obvyklým lékařem. Jinak „neobsazeno“ (upozornění),
   zrušená ambulance „zavřeno“.
9. **V době ambulance** lékař nemůže dělat JIP, Konz ani jinou ambulanci. Obecně nikdo nemá dvě
   pozice ve stejném půldni.
10. Na **oddělení** nesmí být lékař, který má ten den JIP.
11. Každá pozice vyžaduje odpovídající kompetenci.
12. O víkendech a svátcích se obsazují jen služby.

Upozornění (žlutě, nejsou to chyby): neobsazená ambulance, málo lékařů na oddělení, lékař přidělený
v den, kdy podle nastavení nepracuje, JIP mladší měsíce volný, ale ne na JIP 3, apod.

### Jak vzniká návrh

Každý půlden se řeší jako optimální přiřazení lékařů na místa (maďarská metoda). Nepovolené
kombinace jsou vyloučené (kompetence, nepřítomnost, den po službě, kolize). Mezi povolenými
návrh upřednostňuje:

- JIP mladšího měsíce na JIP 3 a přednostní lékaře pozic (Ei na JIP 1, Fia na JIP 2),
- stejného lékaře celý den,
- stálé lékaře JIP a kontinuitu JIP z předchozího dne,
- obvyklého lékaře ambulance,
- rovnoměrné rozdělení Konz v měsíci.

Jak tyto přednosti a náhodu výběru upravit v kódu, popisuje [CHEATSHEET.md](CHEATSHEET.md).

Na oddělení jdou zbývající lékaři s kompetencí „Oddělení“, kteří ten den nemají JIP.
Ručně nastavené buňky zůstávají beze změny.

---

## Ukládání dat a zálohy

- Vše se ukládá průběžně a automaticky **do prohlížeče na tomto počítači** (localStorage):
  nastavení, načtené nepřítomnosti, služby, rozpis a ruční úpravy.
- Jiný počítač nebo jiný prohlížeč data nevidí. Smazání dat prohlížeče je smaže.
- **Uložit zálohu** (vlevo dole v postranním panelu) uloží všechno do souboru `.json`.
  **Načíst zálohu** ho obnoví, i na jiném počítači. Soubor zálohy lze také přetáhnout myší do okna.
- **Nastavení → Stáhnout jen nastavení** se hodí ke sdílení kompetencí a ambulancí s kolegou.
- Tabulky na Google disku aplikace nikdy nemění.

## Tisk a export

- **Export do Excelu** vytvoří `Rozpis_RRRR-MM_měsíc.xlsx` se třemi listy:
  - *Rozpis* – vzhled jako dosavadní papírový rozpis, nastavený na tisk na 1 stránku.
    Služby jen příjmením (bez „Dr.“). Dělený den = dvě zkratky pod sebou (nahoře dopoledne).
  - *Přehled* – počty služeb a pozic na lékaře,
  - *Kontrola* – zbývající problémy.
- **Tisk / PDF** otevře tiskový dialog prohlížeče. Doporučené volby: orientace **na šířku**,
  vypnout **Záhlaví a zápatí**, případně cíl **Uložit jako PDF**.

---

## Předpoklady, které můžete chtít změnit

Zadání některé věci neříká. Rozhodl jsem je takto (většinu lze změnit v Nastavení):

- Konz a JIP se obsazují po půldnech. Dělený den se zapisuje dvěma zkratkami pod sebou
  (nahoře dopoledne, dole odpoledne), nebo podle Nastavení.
- Lékař, který má ten den službu, může přes den normálně pracovat (jako v listopadovém rozpisu).
- JIP a Konz nemůže mít jeden lékař ve stejném půldni (obdobně jako u ambulance).
- Oddělení = všichni zbývající přítomní lékaři s kompetencí „Oddělení“ mimo JIP. Minimum je 2 (nastavitelné).
- Kompetence, preference a pracovní dny jsou odhadnuté z listopadového rozpisu.
  Havlíková a Peprlová jsou mezi zaměstnanci jen kvůli službám (v tabulce nepřítomností nejsou).
- Nepřítomnost se do sloupce „Stáže, dovolená“ píše u prvního pracovního dne úseku.
  Úsek pokračuje přes víkend a svátek. Dovolená (x, Dov) se píše bez popisku.
- Týdenní výjezdy typu „TU – Muš“ (úterý) nebo „Frý – Pil“ (čtvrtek) lze zadat jako ambulanci
  na celý den (dva řádky: dopoledne + odpoledne), nebo jako ruční poznámku dne (klik na buňku Stáže).

---

## Pro správce: úpravy aplikace

```
Rozpis.html            ← hotová aplikace (sestavená, needitovat ručně;
                         dlouhý blok na konci = knihovna ExcelJS)
build.py               ← sestaví Rozpis.html ze složky src/
CHEATSHEET.md          ← kde v kódu upravit výběr služeb a pozic (váhy, náhoda)
CHANGELOG.md           ← přehled změn
src/index.html         ← kostra stránky (funguje i samostatně pro vývoj)
src/style.css          ← vzhled (včetně tiskového)
src/core.js            ← logika: čtení tabulek, kalendář, pravidla, návrh, texty
src/app.js             ← uživatelské rozhraní, načítání souborů/Google, export, tisk
src/defaults.js        ← výchozí nastavení (zaměstnanci, kompetence, ambulance…)
src/vendor/exceljs.min.js ← knihovna ExcelJS 4.4.0 (MIT) pro čtení/zápis xlsx
tests/                 ← testy
ukazka/                ← ukázková data (služby listopad 2026)
```

Po úpravě souborů v `src/` spusťte (stačí Python 3 bez dalších balíčků):

```
python build.py
```

Testy (vývoj probíhal na Linuxu):

- `gjs tests/test_core.js` – testy logiky (37 testů; potřebuje `gjs`, je součástí GNOME).
  Data bere z `tests/fixture.json` (vytvoří `tests/make_fixture.py` z `Nepřítomnost.xlsx`, potřebuje `openpyxl`)
  a z `ukazka/sluzby_listopad2026.txt`.
- `python tests/e2e_firefox.py [složka_screenshotů]` – test celé aplikace v headless Firefoxu
  (načtení xlsx, služby, návrh, editace, export, ukládání a načtení zálohy). Potřebuje Firefox a `pip install marionette_driver`.

Změna výchozího nastavení pro nové počítače: upravte `src/defaults.js` a spusťte `build.py`.
Kdo už aplikaci používá, má nastavení uložené v prohlížeči. Změny mu předáte zálohou nastavení.

## Možná rozšíření

- Přímý import vaší **tabulky služeb** v jejím skutečném formátu (pošlete ukázku).
- Plně automatický **návrh služeb** podle pravidel a přání lékařů (zatím je jen „Doplnit prázdné služby“).
- Spuštění z **intranetu/webu** – pak se z Google odkazu načtou i barvy.
- Varianta jako **Google Apps Script** přímo v tabulce na Google disku (menu „Vytvořit rozpis“).



# Výsledek z Claudu:
Pro koho: README je psané pro koordinátora, který aplikaci spouští a používá na Windows. Poslední část je pro správce, který ji bude upravovat.

Aplikace je hotová. Je to jeden soubor Rozpis.html: stačí ho zkopírovat na Windows PC a otevřít dvojklikem v Edge nebo Chrome. Nic se neinstaluje a internet není potřeba. Instalace i používání jsou popsané v README.md.

Jak se s ní pracuje

Nepřítomnosti: přetáhnete xlsx stažený z Google disku (nebo zadáte odkaz) a list daného měsíce se najde sám.
Služby: zkopírujete řádky ze své tabulky služeb a vložíte je. Konflikty se ukážou hned.
Rozpis: tlačítko „Navrhnout denní provoz“ obsadí Konz, JIP, ambulance a oddělení podle všech pravidel ze zadání. Každou buňku jde kliknutím upravit a ruční úpravy nový návrh nepřepíše. Hotový rozpis vyexportujete do Excelu nebo vytisknete.
Co jsem ověřil

Prošlo všech 29 testů logiky a 31 kontrol přímo ve Firefoxu.
Služby z vašeho listopadového obrázku projdou všemi pravidly.
Automatický návrh pro listopad obsadí všechny povinné pozice bez porušení pravidel. Výjimkou jsou ambulance, ke kterým zatím nikdo nemá kompetenci.
Sloupec „Stáže, dovolená“ se vyplní sám a odpovídá obrázku, např. „Ei 24-30. (do 6.12.)“. Započítá i nepřítomnosti vyznačené v tabulce jen červenou barvou.
Exportovaný xlsx jsem otevřel v LibreOffice. Tisk vyjde na jednu A4 na šířku.
Co ověřené není

Testoval jsem jen ve Firefoxu na Linuxu, ne v Edge ani Chrome na Windows.
Načítání přes Google odkaz jsem zkoušel jen na veřejné ukázkové tabulce Googlu, ne na vaší.
Na co si dát pozor

Kompetence, preference a pracovní dny jsem odhadl z listopadového rozpisu (např. Řezníčková jen v pátek). Zkontrolujte je v Nastavení.
Ambulance jsou zatím jen ukázka ze zadání. Doplňte skutečné dny a kompetence.
Přes Google odkaz se nenačtou barvy buněk. Google stránce otevřené ze souboru nedovolí stáhnout xlsx. Nepřítomnost vyznačená jen barvou by proto chyběla, a výchozí cestou je tak stažený xlsx.
Data se ukládají do prohlížeče na daném počítači. Na přenos jinam slouží Nastavení → Stáhnout zálohu.
Předpoklady, které prosím potvrďte

„Erb/Muš“ v obrázku znamená dopoledne Erb, odpoledne Muš.
Jeden lékař nemůže mít JIP a Konz ve stejném půldni.
Lékař, který má ten den službu, přes den normálně pracuje.
Na oddělení jdou všichni zbývající přítomní lékaři s kompetencí Oddělení, kteří nemají JIP.
Možnosti, jak pokračovat

Pošlete ukázku své tabulky služeb a udělám přímý import v jejím formátu. Zatím funguje vložení přes schránku nebo xlsx se sloupci den / starší / mladší.
Aplikace by mohla navrhovat i celé služby podle přání lékařů. Zatím umí jen „Doplnit prázdné služby“.
Když aplikaci umístíte na intranet nebo web, načtou se z Google odkazu i barvy.
Další varianta je Google Apps Script přímo v tabulce na Google disku.
Aplikace se upravuje ve složce src/ a pak se znovu sestaví příkazem python build.py.


