# CzystyPrompt — teksty do sklepów z wtyczkami

Gotowe do wklejenia w formularze. Paczki budujesz komendą `npm run build` (powstają `dist/czystyprompt-chrome-<wersja>.zip` i `dist/czystyprompt-firefox-<wersja>.zip`). Grafiki są w tym folderze.

## Chrome Web Store (to samo w Microsoft Edge Add-ons)

Paczka: `dist/czystyprompt-chrome-<wersja>.zip`.

### Strona produktu (Store listing)

- **Nazwa** (z paczki): CzystyPrompt — ukryj dane osobowe przed AI
- **Krótki opis** (z paczki, 132 znaki): Ukryj imiona, nazwiska, PESEL i inne dane, zanim wkleisz tekst do AI. Przywróć je w odpowiedzi. Działa lokalnie.
- **Kategoria:** Prywatność i bezpieczeństwo (Privacy & Security)
- **Język:** polski
- **Ikona sklepu:** `ikona-128.png`
- **Zrzuty ekranu (1280×800):** `zrzut-1-ukryj.png`, `zrzut-2-przywroc.png`, `zrzut-3-tabela.png`
- **Mały kafelek promocyjny (440×280):** `kafelek-440x280.png`
- **Strona główna:** https://czystyprompt.nocodework.io
- **Pomoc:** https://czystyprompt.nocodework.io (zgłoszenia na czystyprompt@nocodework.io)

**Opis szczegółowy:**

```
Wklejasz do ChatGPT, Claude albo Copilota notatkę z rozmowy, opinię o pracowniku albo maila od klienta? CzystyPrompt najpierw zamienia w nim dane osobowe na pseudonimy, a w odpowiedzi AI wstawia prawdziwe z powrotem — w poprawnej polskiej odmianie.

Jak to działa
1. Zaznacz tekst na dowolnej stronie i kliknij prawym przyciskiem: CzystyPrompt → Ukryj dane osobowe (albo skrót Alt+Shift+U).
2. W panelu bocznym zobaczysz tekst bez danych. Podświetlenia pokazują, co ukryliśmy. Kliknij „Kopiuj do AI” i wklej do czatu.
3. Odpowiedź AI zaznacz i wybierz „Przywróć dane” (Alt+Shift+P). „Rozmowa z Adamem Lewandowskim” wraca jako „Rozmowa z Janem Kowalskim”.

Co ukrywa
• imiona i nazwiska w każdej odmianie i w zdrobnieniach (Katarzyna, Kasia, z Kasią) — z Twojej listy i ze słownika około 35 tys. imion i nazwisk z rejestru PESEL,
• PESEL, NIP, REGON, numery kont, dowodów i paszportów (ze sprawdzeniem sum kontrolnych),
• e-maile, telefony, adresy, daty urodzenia, wiek, linki do profili, karty płatnicze,
• nazwy firm, klientów i projektów, które sam dopiszesz,
• kolumny tabel wklejonych z Excela lub Arkuszy Google (wybierasz, które).

Dlaczego pseudonimy, a nie [OSOBA-1]
AI pisze naturalnie o „Adamie Lewandowskim”, odmienia go i łączy w zdania. CzystyPrompt wie, która forma odpowiada której, i wstawia prawdziwe nazwisko w tym samym przypadku. Jeśli wolisz, możesz przełączyć na znaczniki.

Prawdziwe dane zostają na twoim komputerze
• Wszystko działa lokalnie, w przeglądarce. Nie ma serwera ani konta.
• Panel ma zablokowane połączenia z siecią. Bez analityki i reklam.
• Wtyczka nie ma stałego dostępu do stron: czyta zaznaczenie dopiero po Twoim kliknięciu.
• Słownik zamian znika po zamknięciu przeglądarki.
• Kod jest otwarty (licencja MIT): github.com/nocodework/czystyprompt

Uczciwie
Automat nie złapie wszystkiego — przeczytaj wynik przed wysłaniem. Pseudonimizacja nie jest anonimizacją: dla RODO to nadal dane osobowe. Narzędzie ostrzega też o danych szczególnej kategorii (np. zdrowie), których samo nie usuwa.

Dla działów HR i firm: wdrożenie, wspólna lista pracowników i szkolenie zespołu — nocodework.io/kontakt

CzystyPrompt tworzy NoCodeWork sp. z o.o.
```

### Praktyki dotyczące prywatności (Privacy practices)

- **Jedno przeznaczenie (Single purpose):**
  `Ukrywanie danych osobowych w tekście przed wysłaniem go do czatu AI i przywracanie ich w odpowiedzi AI. Wszystko dzieje się lokalnie w panelu bocznym.`
- **Uzasadnienie uprawnień:**
  - `sidePanel`: `Wyświetla interfejs CzystyPrompt w panelu bocznym obok strony, na której użytkownik pracuje z AI.`
  - `contextMenus`: `Dodaje polecenia „Ukryj dane osobowe” i „Przywróć dane w odpowiedzi AI” do menu po zaznaczeniu tekstu.`
  - `storage`: `Przechowuje słownik zamian (chrome.storage.session, do zamknięcia przeglądarki) i ustawienia użytkownika (chrome.storage.local, tylko po zaznaczeniu „Zapamiętaj”). Nic nie jest wysyłane.`
  - `activeTab`: `Po kliknięciu polecenia w menu lub skrótu klawiszowego daje jednorazowy dostęp do bieżącej karty, żeby odczytać zaznaczony tekst. Wtyczka nie ma stałego dostępu do stron.`
  - `scripting`: `W ramach activeTab uruchamia jedną funkcję, która zwraca zaznaczony tekst z podziałem na wiersze (tekst z menu przeglądarki skleja wiersze). Nie zmienia strony.`
- **Kod zdalny (Remote code):** Nie. Cały kod jest w paczce, CSP blokuje inne źródła.
- **Zbierane dane:** nie zaznaczaj żadnej kategorii (wtyczka nie zbiera danych).
- **Oświadczenia:** zaznacz wszystkie trzy (nie sprzedajemy danych; nie używamy ich do celów niezwiązanych z funkcją; nie używamy do oceny zdolności kredytowej).
- **Polityka prywatności:** https://czystyprompt.nocodework.io/prywatnosc.html

### Dystrybucja

- Widoczność: publiczna. Regiony: wszystkie (albo tylko Polska — narzędzie jest po polsku).
- ⚠️ Przed wysłaniem sprawdź w zakładce **Konto**, jakie dane kontaktowe sklep pokaże publicznie jako dane przedsiębiorcy (DSA). Jeśli pokaże prywatny telefon, zmień go na numer firmowy.

## Firefox (addons.mozilla.org)

Paczka: `dist/czystyprompt-firefox-<wersja>.zip`. `web-ext lint`: 0 błędów, 0 ostrzeżeń.

- Nazwa, opisy, kategoria (Privacy & Security), polityka prywatności — jak wyżej.
- **Kod źródłowy dla recenzenta:** paczka zawiera `panel.js` złożony z plików `src/` i `app/`. Podaj link do repozytorium i komendę: `node scripts/build.mjs` (Node 20+, bez zależności).
- Zbieranie danych: brak (`data_collection_permissions: none` w manifeście).
