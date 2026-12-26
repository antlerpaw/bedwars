# Bedwars

[English](README.md) · **Polski**

🏠 Strona główna Antler & Paw Labs: https://antlerpaw.github.io/

Webowe Bedwars 3D od Antler & Paw Labs. Zagraj: https://antlerpaw.github.io/bedwars/

Zbudowane na [frameworku PawCraft](https://github.com/antlerpaw/pawcraft), wspólnym rdzeniu klonu Minecrafta dla gier Antler & Paw. Vendored `pawcraft.js` w tym repo jest kopią kanonicznego rdzenia PawCraft bajt w bajt, synchronizowaną narzędziami frameworka, nigdy forkowaną per gra.

Bed Wars w stylu Hypixela. Broń swojego łóżka, najpierw rushuj sąsiada, buduj mosty do wysp diamentów po ulepszenia drużyny i na środek po szmaragdy, przebijaj się przez obronę do cudzych łóżek, odradzaj się w 5 sekund, dopóki łóżko żyje, albo raz, jeśli pęknie, gdy jesteś martwy.

## Multiplayer i matchmaking

Prawdziwy multiplayer z innymi graczami, przez publiczne relay'e Nostr (ephemeral events, kind 57333). Zero wydatków, bez serwera, bez konta.

- Quick Match: publiczna kolejka, pierwsi dwaj gracze w tym samym trybie trafiają automatycznie do pokoju.
- Kod pokoju: utwórz 6-literowy kod, znajomi dołączają kodem albo linkiem ?room=CODE.
- Nicki widoczne w grze, pozycje, bloki, łóżka i trafienia synchronizowane między graczami.
- Boty wypełniają puste miejsca w drużynach, więc mecz zawsze startuje. Solo przeciw botom działa też offline.

Uczciwe limity: peer to peer znaczy brak centralnego serwera, pierwszy gracz symuluje boty, a mecz wymaga graczy online w tym samym czasie dla ludzkich przeciwników.

## Sterowanie

Desktopowe sterowanie jak w Minecrafcie: kamera first person z ręką i hotbarem, klik łapie mysz (pointer lock), WASD ruch, mysz rozglądanie, lewy klik bije, prawy klik albo F używa lub stawia wybrany przedmiot, Spacja skok, Ctrl sprint, Shift sneak, 1 do 9 i kółko hotbar, E ekwipunek, Tab sklep przedmiotów, U ulepszenia drużyny, Q upuszcza jeden wybrany przedmiot, Ctrl+Q cały stack, F5 przełącza first person, third person z tyłu i z przodu, Esc zamyka panele albo zwalnia kursor, B zgłoszenie błędu.

Telefonowe sterowanie jak Bedrock: lewy wirtualny joystick albo D-pad (przełącznik nad joystickiem), przeciąganie prawej strony obraca kamerę, pinch zoomuje, tap prawej strony bije, przytrzymanie stawia bloki, a przyciski kontrolera: skok, sneak z edge guardem, bicie, stawianie bloków, sprint i sklep. First person domyślnie, przycisk oka przełącza widok. Na telefonach tylko landscape, jak Minecraft: portrait pokazuje pełnoekranowy ekran obrotu, menu i sterowanie są zablokowane i mecz nie startuje, dopóki telefon nie zostanie obrócony bokiem.

Stawianie bloków pokazuje ghost preview miejsca, gdzie blok wyląduje, zielony gdy wolno, czerwony gdy zablokowane, z raycastem przez celownik i scaffold fallbackiem przy mostowaniu nad pustką. Przytrzymanie bloku, ataku albo F powtarza akcję.

## Ekwipunek, crafting i sklep

Prawdziwe mechaniki ekwipunku Minecrafta, bez presetowych slotów wyposażenia. Startujesz w stylu Hypixela tylko z drewnianym mieczem jako prawdziwym przedmiotem w slocie 1 hotbara i skórzaną zbroją w slocie napierśnika. Każdy inny slot jest pusty, dopóki czegoś do niego nie włożysz. Hotbar renderuje prawdziwe sloty 0 do 8, puste sloty zostają puste, liczba pokazuje się tylko powyżej 1, a nazwa wybranego przedmiotu nad hotbarem. Każdy przedmiot można przenieść do każdego slotu, wybrany przedmiot to ten w wybranym slocie, a pusty wybrany slot to pięść.

E otwiera ekran ekwipunku: 4 sloty zbroi, offhand, siatka craftingu 2x2 z wyjściem, 27 slotów magazynu i 9 slotów hotbara, w szarym stylu panelu Minecrafta. Lewy klik podnosi albo kładzie cały stack, łączy albo zamienia. Prawy klik dzieli na pół (nieparzysty stack zostawia mniejszą połowę w slocie) albo kładzie dokładnie jeden przedmiot. Shift klik przenosi stack między hotbarem a magazynem, łącząc najpierw. Podwójny klik zbiera pasujące stacki na kursor. Klawisz cyfry zamienia najechany slot z tym slotem hotbara. Q upuszcza najechany przedmiot, Ctrl+Q cały najechany stack. Klik poza panelem upuszcza trzymany stack. Trzymany stack podąża za myszą. Na dotyku tap to lewy klik, długie przytrzymanie to prawy klik, a przełącznik RMB robi z tapów prawe kliki.

Limity stacków jak w Minecrafcie: większość przedmiotów stackuje się do 64, ender perły do 16, miecze, narzędzia, nożyce, knockback stick, zbroja i mikstury się nie stackują. Zasoby to prawdziwe stacki przedmiotów w slotach, nie ma liczników zasobów. Generatory spawnują item entities w świecie: żelazo i złoto przy kuźni, diamenty na bocznych wyspach, szmaragdy na środku i przy szmaragdowej kuźni.

Crafting działa jak w Minecrafcie, choć Hypixel normalnie go wyłącza, bo orgia chciała prawdziwych mechanik Minecrafta. Ekwipunek ma siatkę 2x2, postawiony stół craftingowy otwiera siatkę 3x3 po prawym kliku w pobliżu. Receptury shaped mogą przesuwać się po siatce i lustrzyć w poziomie. Dwie dębowe deski pionowo dają 4 patyki, cztery dębowe deski dają stół craftingowy, a stół craftuje też drewniany kilof, drewniany miecz i drewnianą siekierę.

Dwa sklepy Hypixela w prawdziwym UI ekwipunku Minecrafta: wycentrowany szary panel #c6c6c6 z fazą, siatka slotów 9 kolumn z ręcznie rysowanymi ikonami przedmiotów, koszt w rogu slotu (zielony gdy stać, czerwony gdy nie), lore tooltipa Minecrafta po najechaniu, focusie albo tapie, rząd kategorii Hypixela (All, Blocks, Melee, Armor, Tools, Utility, Potions) filtrujący siatkę i dolny rząd pokazujący prawdziwe sloty hotbara plus liczby zasobów liczone ze stacków. Tab otwiera Item Shop, U otwiera Team Upgrades, Esc albo przycisk zamykania zamyka, przycisk koszyka przełącza je na telefonie.

- Item Shop, płatny żelazem, złotem i szmaragdami, ceny solo i doubles: wełna x16 za 4 żelaza, stwardniała glina, szkło blast-proof, end stone, dębowe deski i obsydian do obrony łóżka; kamienny miecz 10 żelaza, żelazny miecz 7 złota, diamentowy miecz 4 szmaragdy, knockback stick; stała kolczuga 24 żelaza, żelazna zbroja 12 złota, diamentowa zbroja 6 szmaragdów; stałe nożyce oraz tiery kilofa i siekiery do przebijania obrony łóżek; złote jabłko, fireball, TNT, ender perła, mikstury speed, jump i invisibility.
- Team Upgrades, płatne diamentami z 4 wysp generatorów diamentów między bazami: Sharpened Swords, Reinforced Armor I do IV, Maniac Miner haste, tiery Forge aż do Molten Forge ze szmaragdami w domu, Heal Pool i It's a trap.
- Ekonomia: żelazo i złoto przy domowej kuźni, diamenty na bocznych wyspach, szmaragdy na środku, w tempach i limitach Hypixel solo i doubles. Wydarzenia czasowe w kolejności Hypixela, skompresowane na webowy mecz: Diamond Generators II i III, Emerald Generators II i III, Bed Destruction, Sudden Death dragon, Game End.
- Walka: miecze biją za 5, 6, 7 i 8 zależnie od tiera, Sharpened Swords dodaje Sharpness I za +1.25, a zbroja blokuje procent, nie stałą liczbę. Zestawy skórzany, kolczy, żelazny i diamentowy to 7, 9, 11 i 13 punktów zbroi, każdy punkt blokuje 4 procent, a każdy poziom Reinforced Armor blokuje kolejne 16 procent tego, co przechodzi.
- Łóżka: jedna akcja kopania łamie odsłonięte łóżko. TNT, fireballe i smok łamią bloki obrony i ranią graczy, nigdy nie ranią łóżka bezpośrednio, więc ostatni krok to zawsze dokopanie się i wykopanie łóżka.
- Śmierć: kupiony miecz przepada i odradzasz się z drewnianym, kilof i siekiera tier I są stałe, wyższe tiery narzędzi spadają o jeden tier, zbroja i nożyce są stałe, twoje żelazo, złoto, diamenty i szmaragdy idą do zabójcy albo znikają. Odrodzenie trwa 5 sekund, z 1.5 sekundy nietykalności. Jeśli łóżko pęknie, gdy jesteś martwy, odradzasz się jeszcze raz, a następna śmierć jest ostateczna.
- Boty grają role: rusher najpierw rushuje najbliższe łóżko, bot środka mostuje po szmaragdy, obrońca buduje obronę łóżka z wełny albo gliny, pilnuje jej, odbudowuje i przekopuje twoją obronę blok po bloku. TNT i fireballe szanują szkło blast-proof i obsydian.

## Grafika

Wszystkie assety rysowane ręcznie w kodzie, zero grafiki generowanej AI: proceduralne tekstury canvas dla trawy, ziemi, kamienia, desek, liści, piasku i wełny drużyn, gradientowa kopuła nieba ze słońcem, dryfujące kanciaste chmury i gwiazdy w trybach nocnych, warstwowe wyspy z drzewami i kwiatami, szczegółowe łóżka z poduszkami i banerami, kryształy generatorów, awatary z porożami i mieczami, cząsteczki, pop-in bloków i cienie real time, które auto quality może wyłączyć na słabych telefonach.

## Tryby

Katalog trybów z linkami do gry jest w angielskim [README](README.md) (tabela Modes na końcu), generowany i zawsze aktualny.

## Development

Strona statyczna, vendored three.js w vendor/, vendored nostr-tools w vendor/ (zobacz vendor/nostr-tools-LICENSE.txt). Testy: npm test. Cała grafika to prymitywy rysowane w kodzie, zero grafiki generowanej AI.
