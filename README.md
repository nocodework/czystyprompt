<div align="center">

# CzystyPrompt

**Ukryj dane osobowe, zanim wkleisz tekst do AI. Potem przywróć je w odpowiedzi — w poprawnej odmianie.**

Strona w jednym pliku HTML (bez instalacji) albo wtyczka do przeglądarki. Działa bez internetu. Open source (MIT).

![licencja: MIT](https://img.shields.io/badge/licencja-MIT-9E30DE.svg)
![zależności: 0](https://img.shields.io/badge/zależności-0-22C55E)
![jeden plik](https://img.shields.io/badge/jeden%20plik-HTML-3B82F6)
![połączenia sieciowe: 0](https://img.shields.io/badge/połączenia%20sieciowe-0-22C55E)

**[czystyprompt.nocodework.io](https://czystyprompt.nocodework.io)**

![CzystyPrompt — zrzut ekranu](screenshot.png)

</div>

## Po co

Chcesz, żeby ChatGPT, Claude albo Copilot pomógł ci z notatką z rozmowy okresowej, opinią o pracowniku czy mailem do kandydata. Ale w tekście są nazwiska, PESEL-e i telefony. CzystyPrompt podmienia je na zmyślone dane, ty wysyłasz do AI wersję z zamienionymi nazwiskami i numerami, a odpowiedź wklejasz z powrotem — CzystyPrompt wstawia prawdziwe nazwiska tam, gdzie AI użyło zmyślonych.

Czym różni się od innych anonimizatorów:

- **Odmiana przez przypadki.** Polskie nazwiska się odmieniają. Jeśli AI napisze „porozmawiaj z Adamem Lewandowskim”, CzystyPrompt wstawi „porozmawiaj z Janem Kowalskim”, a nie „z Jan Kowalski”.
- **Lista „Twoi ludzie”.** Wklejasz listę osób (np. z kadr) i te osoby są ukrywane zawsze: w każdej odmianie, w zdrobnieniach (Katarzyna, Kasia, Kasi, z Kasią), z samym nazwiskiem albo inicjałem.
- **Naturalne pseudonimy.** Zamiast `[OSOBA-1]` AI dostaje zmyślone imię i nazwisko tej samej płci i podobnego wzoru odmiany, więc pisze naturalnie i nie gubi kontekstu. Znaczniki `[OSOBA-1]` też są do wyboru.
- **Tabele z Excela.** Wklejasz tabelę (np. eksport z kadr) i klikasz, które kolumny ukryć — imię, nazwisko, wiek, wynagrodzenie zamieniają się na znaczniki `[WIEK-1]`, `[WYNAGRODZENIE-2]`, a dział czy stanowisko zostają, żeby AI mogło coś z nimi zrobić. Kolumny z danymi osobowymi są zaznaczone z góry.
- **Ręczne poprawki.** Zaznacz słowo, które automat przepuścił, i kliknij „Ukryj”. Kliknij podświetlenie, które jest zbędne (dział „Orlik” wzięty za nazwisko), i wybierz „Nie ukrywaj”.
- **Zero sieci.** Kod strony niczego nie wysyła, a blokada (Content Security Policy) nie pozwala na zapytania sieciowe, obrazy z zewnątrz ani formularze. Blokada nie obejmuje przejścia pod inny adres ani WebRTC, ale kod z nich nie korzysta. Otwórz kartę Sieć w narzędziach przeglądarki i sprawdź.
- **Nic na dysku.** Na stronie tekst, lista osób i słownik są tylko w pamięci karty i znikają po jej zamknięciu albo odświeżeniu (od wersji 0.3.1).

## Jak używać

1. Wejdź na [czystyprompt.nocodework.io](https://czystyprompt.nocodework.io) albo otwórz [`index.html`](index.html) z dysku (link „Pobierz na dysk” na dole strony) — działa też bez internetu.
2. Opcjonalnie wklej listę osób i słowa do ukrycia (np. `Transbud = Firma`).
3. Wklej tekst albo tabelę w kroku 1, popraw ręcznie, jeśli trzeba (zaznacz → „Ukryj”, kliknij podświetlenie → „Nie ukrywaj”), i kliknij **Kopiuj do AI** (albo `Ctrl/⌘ + Enter`).
4. Odpowiedź AI wklej w kroku 2 i skopiuj wersję z prawdziwymi danymi.

Słownik podmian jest tylko w pamięci karty i znika po jej zamknięciu albo odświeżeniu. Jeśli odpowiedź z AI przyjdzie później, zapisz sesję do pliku i wczytaj ją, gdy będzie potrzebna. Ten plik zawiera prawdziwe dane, więc trzymaj go u siebie.

## Wtyczka do przeglądarki

Ten sam CzystyPrompt w panelu bocznym Chrome, Edge i Firefoksa — obok czatu z AI.

![Wtyczka: zaznacz tekst → Ukryj dane osobowe](ext/store/zrzut-1-ukryj.png)

1. Zaznacz tekst na dowolnej stronie (mail, notatka, system kadrowy).
2. Prawy przycisk → **CzystyPrompt → Ukryj dane osobowe** albo `Alt+Shift+U`. Panel boczny pokaże tekst bez danych.
3. Kliknij **Kopiuj do AI** i wklej do czatu.
4. Odpowiedź AI zaznacz i wybierz **Przywróć dane** (`Alt+Shift+P`).

Wtyczka nie ma stałego dostępu do stron. Zaznaczenie czyta dopiero po twoim kliknięciu w menu albo skrócie (uprawnienie `activeTab`). Panel ma zablokowane połączenia z siecią, a słownik zamian znika po zamknięciu przeglądarki. Szczegóły: [prywatność](https://czystyprompt.nocodework.io/prywatnosc.html).

Sklepy z wtyczkami: w przygotowaniu. Do tego czasu możesz ją wczytać ręcznie: `npm run build`, potem w Chrome `chrome://extensions` → „Tryb dewelopera” → „Załaduj rozpakowane” → folder `dist/chrome`.

## Co rozpoznaje

| Rodzaj | Jak |
|---|---|
| Osoby z twojej listy | wszystkie formy odmiany, zdrobnienia, samo nazwisko, inicjał, nazwiska dwuczłonowe |
| Inne imiona i nazwiska | ok. 1,6 tys. imion i 35 tys. nazwisk z rejestru PESEL (ok. 87% populacji), tytuły („pan”, „dr”), typowe końcówki (-ski, -wicz, -czyk) |
| PESEL, NIP, numer konta, karta, dowód osobisty | wzorzec + suma kontrolna (przypadkowe liczby nie są brane za PESEL) |
| REGON | numer stojący po słowie „REGON” |
| Wiek | „34-letni”, „35-latka”, „wiek: 52”, „Kowalski, lat 45”, „ma 29 lat” (staż w rodzaju „12 lat w firmie” zostaje) |
| Kolumny tabeli | wklejonej z Excela / Arkuszy Google albo CSV ze średnikiem — wybierasz, które kolumny ukryć |
| E-mail, telefon, adres, kod pocztowy, data urodzenia, linki do profili | wzorce |
| Kwoty, wszystkie daty | do włączenia w ustawieniach |
| Dane o zdrowiu, wyznaniu, związkach zawodowych, karalności | **tylko ostrzeżenie** — to treść, nie identyfikator; decyzja należy do ciebie |

## Jak dobrze działa

Pomiar na syntetycznych zdaniach (`node scripts/bench.mjs 5000`), imiona i nazwiska losowane z rejestru PESEL, wszystkie przypadki. Na prawdziwych notatkach wynik jest niższy, bo pojawiają się trudniejsze przypadki (niżej):

| Miara | Wynik |
|---|---|
| Ukryte osoby | 99,9% |
| Ukryj → przywróć daje dokładnie oryginał | 99,9% |
| AI użyło pseudonimu w **innym** przypadku → poprawna forma prawdziwego nazwiska | 99,6% |
| Fałszywe trafienia na tekście bez osób (miasta, instytucje, „Piątek”, „Wilk”) | 0 na 151 słów |

**Gdzie są luki.** Rzadkie nazwisko (spoza słownika) użyte samo, bez imienia i bez „pan/pani”, wykrywamy w ok. 37% przypadków. Z imieniem albo tytułem — w 100%. Dlatego dla swoich pracowników wklej listę: wtedy wykrycie nie zależy od słownika. Inne ograniczenia:

- nie rozpoznajemy danych w obrazach i skanach,
- nie rozpoznajemy nazwisk pisanych małą literą ani adresów wiejskich bez nazwy ulicy (np. „Dąbrówka Mała 14”),
- ostrzeżenie o danych szczególnych kategorii opiera się na liście słów, więc brak ostrzeżenia nie znaczy, że takich danych nie ma,
- ksywki spoza listy zdrobnień („Kowal”, „Szefowa”) i opisy pozwalające zgadnąć osobę („jedyna kobieta w dziale IT”) zostają w tekście,
- przy formach dwuznacznych („Alfredzie” = Alfred albo Alfreda) płeć może zostać odgadnięta źle — przywrócenie jest wtedy poprawne w mianowniku, ale może się pomylić w innym przypadku.

**Zawsze przeczytaj wynik przed wysłaniem.** W urzędzie albo w firmie najpierw zapytaj administratora danych i inspektora ochrony danych, czy możesz używać tego narzędzia.

## RODO w jednym akapicie

Pseudonimizacja to nie anonimizacja. Dopóki istnieje słownik (a CzystyPrompt go trzyma, żeby przywrócić dane), tekst po podmianie nadal jest daną osobową w rozumieniu RODO. CzystyPrompt zmniejsza ryzyko — dostawca AI nie dostaje nazwisk i numerów — ale nie zdejmuje obowiązków: podstawy przetwarzania, umowy powierzenia z dostawcą, zasad firmy. Danych o zdrowiu i innych danych szczególnych kategorii najlepiej w ogóle nie wysyłać.

## Zgłoś błąd

CzystyPrompt coś przepuścił, ukrył niepotrzebnie albo źle odmienił nazwisko? Napisz na **[czystyprompt@nocodework.io](mailto:czystyprompt@nocodework.io)** (link „Zgłoś błąd mailem” na dole strony otwiera gotowy szablon).

**Nie wysyłaj prawdziwych danych.** Przepisz przykład ze zmyślonymi imionami i nazwiskami — błąd zwykle da się odtworzyć na podobnym zdaniu. Jeśli znasz GitHuba, możesz też założyć issue.

## Dla firm

Wdrożenie w dziale HR (lista pracowników, wspólne ustawienia, szkolenie zespołu, zasady korzystania z AI): [nocodework.io/kontakt](https://www.nocodework.io/kontakt). CzystyPrompt działa na komputerach pracowników, więc NoCodeWork nie widzi Waszych danych.

## Dla programistów

Silnik jest osobną biblioteką w czystym JavaScripcie (ESM, Node 20+, zero zależności):

```js
import { Session } from './src/index.js';

const s = new Session({ people: 'Jan Kowalski\nKatarzyna Nowak', terms: 'Transbud = Firma' });
const { text, warnings } = s.anonymize('Rozmowę z Janem Kowalskim prowadziła Kasia z kadr.');
// → 'Rozmowę z Adamem Zielińskim prowadziła Ewka z kadr.'
const back = s.restore('Podziękuj Adamowi Zielińskiemu i Ewce.');
// → 'Podziękuj Janowi Kowalskiemu i Kasi.'
```

```bash
npm test                     # testy (node:test)
node scripts/bench.mjs 5000  # benchmark
npm run build                # składa index.html i wtyczkę (dist/chrome, dist/firefox + paczki .zip)
npm run data                 # pobiera dane PESEL z dane.gov.pl i odbudowuje słowniki
```

Struktura: `src/declension.js` (odmiana), `src/detectors.js` (numery i wzorce), `src/people.js` (osoby), `src/pseudonyms.js`, `src/table.js` (tabele), `src/session.js` (ukryj / przywróć), `app/ui.js` (interfejs wspólny dla strony i wtyczki), `app/parts/` (wspólne fragmenty HTML), `app/app.js` + `app/index.html` (strona), `ext/` (wtyczka: panel, tło, ikony, materiały do sklepów), `brand/` (znak, obrazek do social media), `scripts/` (build, dane, benchmark).

## Plany

- wtyczka w sklepach Chrome, Edge i Firefox,
- integracja z Claude Code (serwer MCP + hook, żeby agent czytał pliki już po pseudonimizacji),
- aplikacja z globalnym skrótem klawiszowym (kopiujesz tekst → skrót → w schowku jest wersja bez danych),
- więcej zdrobnień i nazw instytucji, czytanie plików .docx i .pdf.

## Źródła danych i licencje

Kod: MIT. Słowniki imion i nazwisk: rejestr PESEL z [dane.gov.pl](https://dane.gov.pl) (dane publiczne). Lista form będących zwykłymi słowami (`src/data/common.js`): dane pochodne z [FrequencyWords](https://github.com/hermitdave/FrequencyWords), CC BY-SA 4.0. Font Sora: SIL Open Font License 1.1. Szczegóły w [NOTICE](NOTICE).

---

Zrobione przez [NoCodeWork](https://nocodework.io) — automatyzacje i AI dla firm.
