# Podłoga

Gra na Androida dla 1–4 osób, inspirowana teleturniejem „The Floor”.
Pojedynki na kategorie z zegarem, przejmowanie pól, własne talie ze zdjęć z telefonu. Działa bez internetu (internet służy tylko do sprawdzania nowej wersji), także na dwóch telefonach w jednej sieci Wi-Fi.

**Instalacja:** pobierz `Podloga.apk` z [ostatniego wydania](../../releases/latest).

## Zmiana treści

| Co | Gdzie |
| --- | --- |
| Kategorie tekstowe | `content/teksty.txt` (`Podpowiedź=Odpowiedź`) |
| Kategorie ze zdjęciami | `content/zdjecia.txt` (`Odpowiedź=Tytuł z angielskiej Wikipedii` albo `=File:Nazwa.jpg`) |
| Poziomy trudności | `content/poziomy.json` (`1` łatwe, `3` trudne, reszta normalna) |
| Gra | `app/src/main/assets/`: `gra.js`, `dodatki.js` (statystyki, talie, wersja), `solo.js` (gra dla jednej osoby), `siec.js` (dwa telefony), `styl.css` |

Po wypchnięciu na `main` GitHub Actions dociąga brakujące zdjęcia, buduje APK i robi wydanie.

Podgląd na komputerze: `python3 tools/zbuduj_dane.py && python3 -m http.server -d app/src/main/assets`

`klucz/debug.keystore` to jawny klucz testowy, żeby aktualizacje instalowały się na starej wersji. Nie używaj go do publikacji w sklepie.

Zdjęcia: Wikimedia Commons, autorzy i licencje w `content/zdjecia.json` oraz w aplikacji. Flagi: flag-icons (MIT). Mapy: Natural Earth. Kroje: Barlow (OFL).
