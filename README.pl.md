# Bedwars

[English](README.md) · **Polski**

🏠 Strona główna Antler & Paw Labs: https://antlerpaw.github.io/

Webowe Bedwars 3D od Antler & Paw Labs. Zagraj: https://antlerpaw.github.io/bedwars/

Zbudowane na [frameworku PawCraft](https://github.com/antlerpaw/pawcraft), wspólnym rdzeniu klonu Minecrafta dla gier Antler & Paw. Vendored `pawcraft.js` w tym repo jest kopią kanonicznego rdzenia PawCraft 0.73.0 bajt w bajt, synchronizowaną narzędziami frameworka, nigdy forkowaną per gra.

Bed Wars w stylu Hypixela. Broń swojego łóżka, najpierw rushuj sąsiada, buduj mosty do wysp diamentów po ulepszenia drużyny i na środek po szmaragdy, przebijaj się przez obronę do cudzych łóżek, odradzaj się w 5 sekund, dopóki łóżko żyje, albo raz, jeśli pęknie, gdy jesteś martwy.

Quick Match: wiadomość o przydziale pokoju wskazuje dwóch oczekujących graczy;
pozostali nie dołączają do ich meczu. Przekaźniki publiczne działają bez
centralnego koordynatora, więc jednoczesne zgłoszenia i utrata wiadomości mogą
nadal wymagać ponownego wejścia do kolejki. pex i senis.

## Multiplayer i matchmaking

Prawdziwy multiplayer z innymi graczami, przez publiczne relay'e Nostr (ephemeral events, kind 57333). Zero wydatków, bez serwera, bez konta.

- Quick Match: publiczna kolejka, pierwsi dwaj gracze w tym samym trybie trafiają automatycznie do pokoju.
- Kod pokoju: utwórz 6-literowy kod, znajomi dołączają kodem albo linkiem ?room=CODE.
- Nicki widoczne w grze, pozycje, bloki, łóżka i trafienia synchronizowane między graczami.
- Boty wypełniają puste miejsca w drużynach, więc mecz zawsze startuje. Solo przeciw botom działa też offline.

Uczciwe limity: peer to peer znaczy brak centralnego serwera, pierwszy gracz symuluje boty, a mecz wymaga graczy online w tym samym czasie dla ludzkich przeciwników.

## Sterowanie

Desktopowe sterowanie jak w Minecrafcie: kamera first person z ręką i hotbarem, klik łapie mysz (pointer lock), WASD ruch, mysz rozglądanie, lewy klik bije, prawy klik albo F używa lub stawia wybrany przedmiot, Spacja skok, Ctrl sprint, Shift sneak, 1 do 9 i kółko hotbar, E ekwipunek, Tab sklep przedmiotów, U ulepszenia drużyny, Q upuszcza jeden wybrany przedmiot, Ctrl+Q cały stack, F5 przełącza first person, third person z tyłu i z przodu, Esc zamyka panele albo zwalnia kursor, B zgłoszenie błędu.

Telefonowe sterowanie jak Bedrock: lewy wirtualny joystick albo D-pad (przełącznik nad joystickiem), przeciąganie prawej strony obraca kamerę, pinch zoomuje, tap prawej strony bije, przytrzymanie prawej strony stawia bloki, a przyciski kontrolera: skok, sneak z edge guardem, bicie, stawianie bloków, sprint i sklep. First person domyślnie, przycisk oka przełącza widok. Na telefonach tylko landscape, jak Minecraft: portrait pokazuje pełnoekranowy ekran obrotu, menu i sterowanie są zablokowane i mecz nie startuje, dopóki telefon nie zostanie obrócony bokiem. Tap slotu hotbara wybiera prawdziwy przedmiot z tego slotu, przycisk plecaka otwiera prawdziwy ekwipunek, tap to lewy klik, długie przytrzymanie to prawy klik, a przełącznik RMB robi z tapów prawe kliki.

Stawianie bloków pokazuje ghost preview miejsca, gdzie blok wyląduje, zielony gdy wolno, czerwony gdy zablokowane, z raycastem przez celownik i scaffold fallbackiem przy mostowaniu nad pustką. Przytrzymanie bloku, ataku albo F powtarza akcję.

## Ekwipunek, crafting i sklep

Prawdziwe mechaniki ekwipunku Minecrafta, bez presetowych slotów wyposażenia. Startujesz w stylu Hypixela tylko z drewnianym mieczem jako prawdziwym przedmiotem w slocie 1 hotbara i skórzaną zbroją w slocie napierśnika. Każdy inny slot jest pusty, dopóki czegoś do niego nie włożysz. Hotbar renderuje prawdziwe sloty 0 do 8, puste sloty zostają puste, liczba pokazuje się tylko powyżej 1, a nazwa wybranego przedmiotu nad hotbarem. Każdy przedmiot można przenieść do każdego slotu, wybrany przedmiot to ten w wybranym slocie, a pusty wybrany slot to pięść.

E otwiera ekran ekwipunku: 4 sloty zbroi, offhand, siatka craftingu 2x2 z wyjściem, 27 slotów magazynu i 9 slotów hotbara, w szarym stylu panelu Minecrafta. Lewy klik podnosi albo kładzie cały stack, łączy albo zamienia. Prawy klik dzieli na pół (nieparzysty stack zostawia mniejszą połowę w slocie) albo kładzie dokładnie jeden przedmiot. Shift klik przenosi stack między hotbarem a magazynem, łącząc najpierw. Podwójny klik zbiera pasujące stacki na kursor. Klawisz cyfry zamienia najechany slot z tym slotem hotbara. Q upuszcza najechany przedmiot, Ctrl+Q cały najechany stack. Klik poza panelem upuszcza trzymany stack. Trzymany stack podąża za myszą. Na dotyku tap to lewy klik, długie przytrzymanie to prawy klik, a przełącznik RMB robi z tapów prawe kliki. Telefony w landscape mieszczą panel z kompaktowymi slotami.

Limity stacków jak w Minecrafcie: większość przedmiotów stackuje się do 64, ender perły do 16, miecze, narzędzia, nożyce, knockback stick, zbroja i mikstury się nie stackują. Zasoby to prawdziwe stacki przedmiotów w slotach, nie ma liczników zasobów. Generatory spawnują item entities w świecie: żelazo i złoto przy kuźni, diamenty na bocznych wyspach, szmaragdy na środku i przy szmaragdowej kuźni. Item entities spadają, bujają się i kręcą, łączą się z identycznymi stackami w promieniu 0.75 bloku, gdy suma mieści się w jednym stacku, można je podnieść po 0.5 sekundy, gdy upuścił je świat, i po 2 sekundach, gdy rzucił je gracz, znikają po 5 minutach, a podnosi się tylko część mieszcząca się w ekwipunku, reszta zostaje w świecie.

Crafting działa jak w Minecrafcie, choć Hypixel normalnie go wyłącza, bo orgia chciała prawdziwych mechanik Minecrafta. Ekwipunek ma siatkę 2x2, postawiony stół craftingowy otwiera siatkę 3x3 po prawym kliku w pobliżu. Receptury shaped mogą przesuwać się po siatce i lustrzyć w poziomie. Dwie dębowe deski pionowo dają 4 patyki, cztery dębowe deski dają stół craftingowy, a stół craftuje też drewniany kilof, drewniany miecz i drewnianą siekierę. Wzięcie wyjścia zużywa jeden przedmiot z każdego zajętego slotu siatki, shift klik wyjścia craftuje wielokrotnie do ekwipunku. Zamknięcie ekranu zwraca przedmioty z siatki do ekwipunku, upuszczając resztę.

Używanie przedmiotów idzie za wybranym slotem: prawy klik, F albo przycisk USE stawia wybrany blok, zapala wybrane TNT, zjada wybrane złote jabłko, rzuca wybraną fireball albo ender perłę i pije wybraną miksturę, zużywając z tego stacka. Ghost stawiania jest ważny tylko, gdy wybrany przedmiot to blok. Lewy klik i HIT zawsze biją wręcz, obrażeniami wybranego miecza, knockback sticka albo pięści. Szybkość kopania bierze się z wybranego kilofa, siekiery albo nożyc, nie ze sprzętu leżącego gdzie indziej w ekwipunku. Złamane bloki upuszczają się jako item entities. Q upuszcza jeden wybrany przedmiot jako rzuconą encję, Ctrl+Q cały stack, a stałego sprzętu Hypixela (miecz, narzędzia, nożyce, zbroja) nie da się upuścić.

Dwa sklepy Hypixela w prawdziwym UI ekwipunku Minecrafta: wycentrowany szary panel #c6c6c6 z fazą, siatka slotów 9 kolumn z ręcznie rysowanymi ikonami przedmiotów, koszt w rogu slotu (zielony gdy stać, czerwony gdy nie), lore tooltipa Minecrafta po najechaniu, focusie albo tapie, rząd kategorii Hypixela (All, Blocks, Melee, Armor, Tools, Utility, Potions) filtrujący siatkę i dolny rząd pokazujący prawdziwe sloty hotbara plus liczby zasobów liczone ze stacków. Tab otwiera Item Shop, U otwiera Team Upgrades, Esc albo przycisk zamykania zamyka, przycisk koszyka przełącza je na telefonie. Zakup sprawdza i zużywa stacki zasobów z twoich slotów. Bloki i consumables lądują jako prawdziwe stacki z limitami stacków, a jeśli się nie mieszczą, nie płacisz i dostajesz komunikat o pełnym ekwipunku. Ulepszenia miecza, narzędzi i nożyc zastępują albo dodają prawdziwy przedmiot z jego tierem, ulepszenia zbroi idą do slotu zbroi i żadna pozycja slotu nigdy nie jest wymuszana. Panel mieści się na telefonach w landscape ze slotami tap 44px.

Źródła mechanik, skopiowane 1:1 z wiki Minecrafta: [Stack](https://minecraft.fandom.com/wiki/Stack) dla układu ekwipunku, limitów stacków i reguł klikania slotów, [Crafting Table](https://minecraft.fandom.com/wiki/Crafting_Table) dla craftingu shaped i shapeless 2x2 i 3x3 oraz [Item (entity)](https://minecraft.fandom.com/wiki/Item_(entity)) dla opóźnienia podnoszenia, łączenia, znikania i pudełka podnoszenia.

- Item Shop, płatny żelazem, złotem i szmaragdami, ceny solo i doubles: wełna x16 za 4 żelaza, stwardniała glina, szkło blast-proof, end stone, dębowe deski i obsydian do obrony łóżka; kamienny miecz 10 żelaza, żelazny miecz 7 złota, diamentowy miecz 4 szmaragdy, knockback stick; stała kolczuga 24 żelaza, żelazna zbroja 12 złota, diamentowa zbroja 6 szmaragdów; stałe nożyce oraz tiery kilofa i siekiery do przebijania obrony łóżek; złote jabłko, fireball, TNT, ender perła, mikstury speed, jump i invisibility.
- Team Upgrades, płatne diamentami z 4 wysp generatorów diamentów między bazami: Sharpened Swords, Reinforced Armor I do IV, Maniac Miner haste, tiery Forge aż do Molten Forge ze szmaragdami w domu, Heal Pool i It's a trap.
- Ekonomia: żelazo i złoto przy domowej kuźni, diamenty na bocznych wyspach, szmaragdy na środku, w tempach i limitach Hypixel solo i doubles: żelazo co 1 sekundę limit 48, złoto co 6 sekund limit 16, diamenty co 30, 23 i 12 sekund zależnie od tiera generatora limit 4, szmaragdy wolniej co 65, 50 i 35 sekund limit 2, a szmaragd Emerald Forge co 60 sekund limit 3. Ulepszenia kuźni i mnożniki generatorów trybów handcrafted skalują te bazowe tempa. Wydarzenia czasowe w kolejności Hypixela, skompresowane na webowy mecz: Diamond Generators II i III, Emerald Generators II i III, Bed Destruction, smok Sudden Death, Game End. Scoreboard pokazuje następne wydarzenie i status łóżka każdej drużyny.
- Walka: miecze biją za 5, 6, 7 i 8 zależnie od tiera, Sharpened Swords dodaje Sharpness I za +1.25, a zbroja blokuje procent, nie stałą liczbę. Zestawy skórzany, kolczy, żelazny i diamentowy to 7, 9, 11 i 13 punktów zbroi (skórzany hełm i napierśnik plus ulepszone spodnie i buty), każdy punkt blokuje 4 procent, a każdy poziom Reinforced Armor blokuje kolejne 16 procent tego, co przechodzi. Obrażenia od upadku omijają punkty zbroi, Protection nadal działa.
- Łóżka: jedna akcja kopania łamie odsłonięte łóżko. TNT, fireballe i smok łamią bloki obrony i ranią graczy, nigdy nie ranią łóżka bezpośrednio, więc ostatni krok to zawsze dokopanie się i wykopanie łóżka.
- Śmierć: kupiony miecz przepada i odradzasz się z drewnianym, kilof i siekiera tier I są stałe, wyższe tiery narzędzi spadają o jeden tier, zbroja i nożyce są stałe, twoje żelazo, złoto, diamenty i szmaragdy idą do zabójcy albo znikają, gdy nikt cię nie zabił, a bloki i consumables przepadają. Nic nie upuszcza się jako item entity przy śmierci, w tym stacki z siatki craftingu i kursora. Odrodzenie trwa 5 sekund, z 1.5 sekundy nietykalności. Jeśli łóżko pęknie, gdy jesteś martwy, odradzasz się jeszcze raz, a następna śmierć jest ostateczna. Kill feed i komunikaty BED DESTRUCTION działają jak czat Hypixela.
- Boty grają role: rusher najpierw rushuje najbliższe łóżko, bot środka mostuje po szmaragdy, obrońca buduje obronę łóżka z wełny albo gliny, pilnuje jej, odbudowuje i przekopuje twoją obronę blok po bloku. TNT i fireballe szanują szkło blast-proof i obsydian.

## Grafika

Wszystkie assety rysowane ręcznie w kodzie, zero grafiki generowanej AI: proceduralne tekstury canvas dla trawy, ziemi, kamienia, desek, liści, piasku i wełny drużyn, gradientowa kopuła nieba ze słońcem, dryfujące kanciaste chmury i gwiazdy w trybach nocnych, warstwowe wyspy z drzewami i kwiatami, szczegółowe łóżka z poduszkami i banerami, kryształy generatorów, awatary z porożami i mieczami, cząsteczki, pop-in bloków i cienie real time, które auto quality może wyłączyć na słabych telefonach.

## Nowości

- 2026-12-28: PawCraft 0.73.0 zwendorowane bajt w bajt
  (sha256 258bfd8c17be), skok core z ery 0.22.0 az do
  activator rail use. Testy przechodza z
  PAWCRAFT_VERSION 0.73.0. Uczciwa luka: nowe helpery
  core nie sa jeszcze wpiete w mape ani UI Bedwars,
  pelne 1:1 nie jest deklarowane.


- 2026-12-27: PawCraft 0.22.0 zwendorowane bajt w bajt,
  obszary splash i lingering w core (splashPotionEffect,
  splashPotionTargets, createLingeringCloud, tickLingeringCloud,
  advanceLingeringCloud): splash promien 4 ze spadkiem liniowym,
  trafienie bezposrednie pelne, prog 1 sekundy; chmura
  lingering promien 3 w 600 tickow, 1/4 czasu, 0,5 promienia
  za uzycie. Helpery re-eksportowane z logic.mjs i pokryte
  testami. Uczciwa luka: rzucane mikstury nie sa jeszcze
  wpiete w mape ani UI Bedwars, pelne 1:1 nie jest deklarowane.

- 2026-12-27: PawCraft 0.21.0 zvendorowane bajt-identycznie,
  czas i paliwo stojaka alchemicznego w rdzeniu
  (createBrewingStand, tickBrewingStand, advanceBrewingStand):
  400 tickow na warzenie, do 3 butelek dzieli 1 skladnik, 20
  ladunkow paliwa z 1 proszku blaze wydawanych tylko przy
  starcie, spoczynek nic nie pali. Helpery re-eksportowane z
  logic.mjs i pokryte testami. Uczciwa luka: stojak nie jest
  jeszcze wpiety w mape ani UI Bedwars, pelne 1:1 nie jest
  deklarowane.

- 2026-12-27: PawCraft 0.17.0 zvendorowane bajt-identycznie,
  aktualizacje sąsiadów płynów w rdzeniu
  (notifyFluidNeighborUpdate, uspokojony płyn nic nie
  planuje). Mapy Bedwars nie mają płynu, więc świat płynów w
  tej pętli jeszcze nie działa, helper jest re-eksportowany
  na czas, gdy mapa dostanie wodę albo lawę. Pełne 1:1 nie
  jest deklarowane.

- 2026-12-27: PawCraft 0.16.0 zvendorowane bajt-identycznie,
  podpięcie płynów w pętlę gry w rdzeniu (advanceFluidWorld,
  dt klatki na 20 TPS). Mapy Bedwars nie mają płynu, więc
  świat płynów w tej pętli jeszcze nie działa, helpery są
  re-eksportowane na czas, gdy mapa dostanie wodę albo lawę.
  Pełne 1:1 nie jest deklarowane.

- 2026-12-27: Nakładki HUD telefonu w landscape 740x360 naprawione: komunikat meczu na środku siedzi teraz między joystickiem a przyciskami pada zamiast pod SHOP, pasek zasobów przesuwa się w lewo, żeby szmaragd omijał USE, a przełącznik D-PAD wędruje nad joystick zamiast na sloty hotbara 1-2. Dowód screenshotem 740x360, testy zielone. Uczciwa luka: slot 9 hotbara nadal siedzi pod przyciskiem pada SNEAK. (Najnowszy commit naprawia też slot 9: czysty od SNEAK przy 740x360, sloty 40px przesunięte w lewo, siatka pada 54px.)
- 2026-12-27: PawCraft 0.10.1 zsynchronizowany bajt w bajt (guard ujemnego dt, żeby przestarzały timestamp klatki nie teleportował gracza). Kompaktowy HUD dotyczy teraz też małych okien landscape bez coarse pointera, więc scoreboard, komunikat i feed nie nakładają się na przyciski przy 740x360. Far plane auto quality jest znowu honorowany (potato naprawdę renderuje krócej), a okno fps startuje przy starcie meczu zamiast ładowania strony. Uczciwa luka: headless swiftshader nadal raportuje potato fps, prawdziwy fps telefonu nie jest tu mierzony.
- 2026-12-27: PawCraft 0.10.0 zsynchronizowany bajt w bajt (rdzeń, UI i CSS) i tickMovement wpięty w pętlę lokalnego gracza: sprint Ctrl i sneak Shift z prędkościami wiki, edge guard sneaka do mostowania, niższa wysokość oczu sneaka, obrażenia od upadku ze szczytu upadku omijające zbroję, step assist, knockback jako zewnętrzna prędkość, mikstury Speed i Jump oraz spowolnienie pułapki jako mnożniki. Reguły kontaktu płynów (cobble, obsydian, kamień) żyją we wspólnym rdzeniu. Uczciwe luki: mapy Bedwars nie mają wody do pływania, boty trzymają własne sterowanie, pełne 1:1 Hypixela nie jest deklarowane.
- 2026-12-26: Plaster villager NPC PawCraft 0.6.0, vendor bajt w bajt. NPC ITEM SHOP (weaponsmith) i TEAM UPGRADES (cleric) noszą teraz profesje villagerów PawCraft, odznaki poziomów, duży nos, monobrew, szatę i design skrzyżowanych ramion. Ceny sklepu Hypixela zostają oparte na zasobach, trading szmaragdami to opt-in rdzenia. Testy zielone, uczciwe luki w checkliście PawCraft. Pełne 1:1 jeszcze nie deklarowane.
- 2026-12-26: PawCraft 0.5.0 vendored bajt w bajt. Rdzeń survival: prędkości ruchu Javy, obrażenia od upadku, durability, tarcza, głód, saturacja, exhaustion, krzywa paska XP, zbroja, efekty, warzenie, trading, cykl dnia, płyny, ogień, TNT i silnik redstone z zanikiem dustu, repeaterami, komparatorami, pochodniami, pistonami, observerami i hopperami. HUD z sercami, udkami, zbroją, bąbelkami, paskiem XP i celownikiem. Notatka Bedwars: mecze Hypixela nie drenują głodu, więc hungerEnabled zostaje wyłączone w grze meczowej; rdzeń XP i redstone dostępny dla trybów.
- 2026-12-26: Sync PawCraft 0.3.0 (DAO #431). Vendored rdzeń niesie teraz wspólne helpery fizyki, raycasta voxeli, stawiania i kopania, bajt w bajt z kanonicznym PawCraft i Skyblock. Kopanie bloków Bedwars działa na wspólnym stanie postępu tickMining, a ghost stawiania odmawia komórkom przecinającym wspólny AABB gracza 0.6x1.8. Uczciwe limity: prędkości ruchu, sprint, sneak i raycast renderu nadal lokalne dla gry, pełny ruch 1:1 jeszcze nie gotowy.
- 2026-12-25: PawCraft 0.2.1 zsynchronizowany. Wydawanie tylko z magazynu, kontrole mieszczenia świadome tierów, shift klik zakładania zbroi z zamianą, walidacja slotów zbroi w rdzeniu i shift crafting do wyczerpania składników albo miejsca, w stylu Javy.
- 2026-12-25: Plaster Hypixel 1:1, śmierć, łóżko, generatory i walka. Śmierć idzie teraz za Hypixelem: kupiony miecz przepada z powrotem do drewnianego, narzędzia tier I stałe, wyższe tiery spadają o jeden, zbroja i nożyce stałe, zasoby idą do zabójcy albo znikają zamiast upuszczać się na ziemię, a bloki i consumables przepadają. Jeśli łóżko pęknie, gdy jesteś martwy, odradzasz się jeszcze raz, z 1.5 sekundy nietykalności odrodzenia. Odsłonięte łóżko łamie się jedną akcją kopania, a eksplozje nigdy nie ranią łóżka bezpośrednio, tylko jego bloki obrony. Kolczuga kosztuje 24 żelaza jak solo i doubles. Generatory używają temp i limitów Hypixela: żelazo 1s limit 48, złoto 6s limit 16, diament 30, 23 i 12s limit 4, szmaragd 65, 50 i 35s limit 2. Miecze biją za 5, 6, 7 i 8, Sharpness I dodaje 1.25, a zbroja plus Protection blokują procent obrażeń. Uczciwe limity: boty nadal nie mają ekwipunku ani ekonomii, więc zasoby utracone na rzecz bota-zabójcy znikają, a zabicie bota nie płaci lootu, timery wydarzeń zostają skompresowane, a tryby handcrafted nadal skalują tempa generatorów i ceny sklepu wokół bazowych liczb Hypixela.
- 2026-12-25: Audyt craftingu Minecraft Wiki. Ekwipunek wygląda teraz jak Java: kolumna zbroi, podgląd gracza, offhand pod podglądem, przycisk książki receptur z wyszukiwaniem, ghost pattern brakujących materiałów, pusty slot wyjścia i ciągłe sloty bez ściany etykiet. Stół craftingowy to własny ekran bez zbroi. Drag distribution, shift klik do siatki, shift klik zakładania, F zamiana rąk, klawisze cyfr i Q na najechanym dla każdego rodzaju slotu, fioletowy tooltip i cichy crafting jak Minecraft. Sloty zbroi przyjmują tylko napierśnik, shift crafting ogranicza do jednego stacka wyjścia, E zamyka ekran stołu, stoły otwierają się, gdy na nie patrzysz, a tarczę da się scraftować (6 desek i sztabka żelaza) i blokuje w offhandzie. PawCraft 0.2.1 vendored.
- 2026-12-25: Wybór maskotki. Tapnij SKIN, żeby wybrać oryginalną chibi maskotkę w stylu Live2D (Oguri, Pai, Lumina, Tao, Raidenka, Gany, Amiya, Arona, Klee albo żadna), rysowaną w kodzie z bujaniem i mruganiem, bez kopiowanych modeli gacha i bez grafiki AI. Wybór zapisywany w przeglądarce.
- 2026-12-25: Prawdziwy ekwipunek Minecrafta na frameworku PawCraft. Presetowe sloty wyposażenia zniknęły: drewniany miecz i skórzana zbroja to prawdziwe przedmioty, każdy inny slot startuje pusty, E otwiera zbroję, offhand, 27 slotów magazynu, hotbar i crafting 2x2, z regułami stacków lewego i prawego kliku, shift klikiem, podwójnym klikiem zbierania, zamianą klawiszem cyfry i klikiem poza panelem do upuszczania. Zasoby to stacki przedmiotów, generatory upuszczają item entities, które się łączą, czekają opóźnienie podnoszenia i znikają w 5 minut, sklep płaci z twoich slotów, Q upuszcza przedmioty, złamane bloki upuszczają przedmioty, śmierć upuszcza twój loot tam, gdzie umarłeś, a scraftowany stół craftingowy otwiera crafting 3x3. Rdzeń ekwipunku, craftingu i item entities to wspólny framework PawCraft 0.1.0, vendored bajt w bajt z antlerpaw/pawcraft, więc Bedwars i Skyblock budują na jednej bazie klonu Minecrafta.
- 2026-12-25: UI Minecrafta i baza Hypixela. Slop sklepu przedmiotów zniknął: oba sklepy to teraz ekran ekwipunku Minecrafta (szary panel z fazą, siatka ikon 9 kolumn, koszty w rogach, lore tooltipa, rząd kategorii, rząd ekwipunku z zasobami), a hotbar pasuje. Bazy drużyn przebudowane jak wyspa spawnu Hypixela: łóżko odsłonięte z przodu na padzie drużyny z banerami, kamienna ścieżka z pokładu spawnu, villager Item Shop obok ender chesta i villager Team Upgrades obok skrzyni drużyny pod baldachimami wełny drużyny, schron kuźni za spawnem z piecem, kominem, kowadłem i stosami sztabek wokół generatora, pochodnie i akcenty drużyny. Podejście do sklepikarza pokazuje prompt Tab albo U. Układ zostaje osiowy, więc logika obrony łóżka i botów bez zmian.
- 2026-12-25: Przebieg Hypixel Bed Wars. Zbadano filmy gameplayu Hypixela i poradniki, potem przebudowano ekonomię wokół nich: 4 wyspy generatorów diamentów między bazami, szmaragdowy środek, domowa kuźnia, zakładki Item Shop i Team Upgrades z cenami solo i doubles, bloki obrony łóżka od wełny do obsydianu, nożyce i tiery narzędzi przekopujące obrony, fireball, ender perła i mikstury, knockback stick, hotbar 9 slotów, odrodzenie 5 sekund, upuszczanie przy śmierci i spadek tieru narzędzi, kill feed, scoreboard z następnym wydarzeniem czasowym, ulepszenia generatorów, niszczenie łóżek, smok sudden death i role botów rusher, mid i defender. Timery wydarzeń skompresowane z kroków 6 minut Hypixela do kroków 2.5 minuty, żeby webowy mecz doszedł do endgame'u. Notatki badawcze w docs/hypixel-research.md.
- 2026-12-25: Na telefonach tylko landscape. Portrait już nie gra: pełnoekranowy ekran obrotu blokuje menu, HUD i sterowanie dotykowe, mecze nie startują w portrait, obrót do portrait w trakcie meczu czyści zakleszczone wejścia, a gra prosi przeglądarkę o zablokowanie landscape, gdzie wspierane. Okna desktopowe bez zmian. Ta sama reguła dotyczy Skyblocka przy starcie.
- 2026-12-25: Kamera first person, bloki bezpieczne dla trawy, układ portrait, gałąź alpha. FPP z viewmodelem ręki i hotbarem to domyślna jak Minecraft, F5 albo przycisk oka przełącza third person z tyłu i z przodu, mysz w dół patrzy w dół. Bloki wełny nigdy nie zastępują trawy wyspy: obok wyspy lądują na poziomie mostu, na wyspie na trawie, scaffold bridging pomija komórki trawy, TNT siedzi na ziemi. Telefony portrait dostają kompaktowy grywalny układ kontrolera zamiast nakładających się przycisków. Szybkie buildy testowe lądują najpierw na gałęzi `alpha` i mergują do main dla strony live.
- 2026-12-25: Oryginalna muzyka i maskotka Oguri. Dwie zsyntezowane pętle (menu 15s, bitwa 12.8s) w `sounds/menu.ogg` i `sounds/battle.ogg`, wygenerowane od zera `tools/make-music.py`, masterowane i normalizowane w Audacity, przycisk przełączania w grze, bez sampli i bez kopiowanej piosenki. Warstwowy asset maskotki Oguri w stylu Live2D w `assets/` z animacją bujania i dymkiem.
- 2026-12-25: Sterowanie Minecrafta. Desktop klik łapie kursor pointer lockiem, mysz rozglądanie, lewy trafia, prawy blok, Ctrl sprint, Shift sneak, Tab sklep. Telefon kopiuje Bedrock: joystick albo D-pad, tap prawej strony trafia, przytrzymanie stawia, przycisk sneaka z edge guardem. Poprawki błędów ze zgłoszeń graczy i studium gameplayu Bedwars: HIT z wybraną wełną bije wręcz zamiast stawiać, obrażenia bota nie-hosta idą przez hosta zamiast być nadpisywane synchronizacją stanu, spacja i WASD działają w polach nicku i kodu pokoju, odrodzenie rozstrzyga się przy końcu timera, więc łóżko zniszczone podczas odliczania to final kill, sklep pokazuje prawdziwe ceny trybu z wyłączonymi stanami i MAX i mieści się w landscape, źródła multitouch nie czyszczą się nawzajem, kamera uzbraja się po pinch, joysticka nie ukradnie drugi palec, TNT robi jedno obrażenie łóżka zamiast usuwać każde łóżko, boty spadają po strąceniu zamiast teleportować się z powrotem.
- Pakiet kawaii anime SFX: 12 oryginalnych zsyntezowanych dźwięków (klik, pop, eat, coin, sparkle, jump, hit, hurt, win, lose, bed, power) w `sounds/`, wygenerowanych od zera `tools/make-sfx.py`, bez sampli i bez audio AI. Wspólny odtwarzacz `sfx.js`.
- 2026-12-25: Przebudowa gameplayu, grafiki i sterowania telefonem. Wirtualny joystick plus przyciski kontrolera w landscape, hotbar w stylu Minecrafta z ręcznie rysowanymi ikonami, ghost preview stawiania z raycastem i scaffold bridgingiem, TNT i złote jabłka w ekwipunku, odrodzenie 3 sekundy, mądrzejsze boty mostujące bez dziur, ręcznie rysowane proceduralne tekstury, niebo, chmury, cienie, szczegółowe wyspy i łóżka. Auto quality mobilne z wcześniejszego przebiegu wydajności zostaje.
- 2026-12-25: Przebieg wydajności mobilnej po zgłoszeniu z telefonu, że gra ledwo działała. Telefony startują teraz na niskiej jakości z ograniczonym pixel ratio i krótszym zasięgiem renderu, a auto quality schodzi do potato albo wraca w górę na podstawie mierzonego FPS. Bloki dzielą jedną geometrię i cache'owane materiały, kontrole ziemi używają przestrzennej mapy kolumn zamiast skanowania każdego bloku, boty tickują z połową tempa, a synchronizacja stanu multiplayera to jedno podpisane zdarzenie wsadowe zamiast jednego podpisywania na gracza. Sterowanie dotykowe dostało przycisk wstecz, multitouch ruchu plus przeciąganie kamery i przytrzymanie do powtarzania stawiania bloków i atakowania.
- 2026-12-25: Naprawiono blocker pustej gry ze zgłoszenia błędu gracza. Brakowało helpera komunikatów, więc start pokoju albo meczu solo crashował z "msg is not a function" przed pierwszą klatką. Dodano test regresji.
- 2026-12-25: Bedwars wystartowało. Matchmaking multiplayer, kody pokojów, boty wypełniają, 24 tryby handcrafted, sklep, generatory, zgłaszanie błędów biedronką.

## Katalog trybów (24 tryby handcrafted)

| Tryb | Link | Opis |
|---|---|---|
| Classic Solo | [graj](https://antlerpaw.github.io/bedwars/?mode=classic) | Cztery wyspy, jedno łóżko każda, boty mostują na środek po szmaragdy. |
| Rush Hour | [graj](https://antlerpaw.github.io/bedwars/?mode=rush-hour) | Generatory plują żelazem szybko, a boty rushują twoje łóżko w pierwszej minucie. |
| Iron Drought | [graj](https://antlerpaw.github.io/bedwars/?mode=iron-drought) | Wolne generatory. Każdy blok się liczy, każdy most to decyzja. |
| Emerald Fever | [graj](https://antlerpaw.github.io/bedwars/?mode=emerald-fever) | Szmaragdy na środku padają deszczem. Kontroluj centrum albo giń biedny. |
| Glass Beds | [graj](https://antlerpaw.github.io/bedwars/?mode=glass-beds) | Odsłonięte łóżka łamią się jednym trafieniem. Broń, jakby twoje odrodzenie od tego zależało, bo zależy. |
| Fortress | [graj](https://antlerpaw.github.io/bedwars/?mode=fortress) | Gliniane obrony łóżek. Oblężenia przez warstwy, nie snajpy. |
| Bot Swarm | [graj](https://antlerpaw.github.io/bedwars/?mode=swarm) | Siedem botów, malutkie wyspy, chaos z każdej strony. |
| Bed Duel | [graj](https://antlerpaw.github.io/bedwars/?mode=duel) | Ty przeciw jednemu botowi. Czysty most, łóżko i ostrze. |
| Night Shift | [graj](https://antlerpaw.github.io/bedwars/?mode=night-shift) | Ciemne niebo, świecące łóżka, ciche mosty. |
| Sunset Siege | [graj](https://antlerpaw.github.io/bedwars/?mode=sunset-siege) | Złota godzina nad pustką. Boty robią się odważniejsze o zmierzchu. |
| Cheap Blocks | [graj](https://antlerpaw.github.io/bedwars/?mode=cheap-blocks) | Wełna kosztuje prawie nic. Zbuduj zamek w niebie. |
| Luxury Shop | [graj](https://antlerpaw.github.io/bedwars/?mode=luxury-shop) | Wszystko drogie. Żelazna zbroja to marzenie, nie plan. |
| Void Garden | [graj](https://antlerpaw.github.io/bedwars/?mode=void-garden) | Zielone wyspy nad głęboką pustką. Uważaj na krawędź. |
| Lava Below | [graj](https://antlerpaw.github.io/bedwars/?mode=lava-below) | Pustka świeci pomarańczowo. Spadanie nadal jest spadaniem. |
| Snowball Fight | [graj](https://antlerpaw.github.io/bedwars/?mode=snowball) | Białe wyspy, szybkie generatory, szybsze boty. |
| Puppy Patrol | [graj](https://antlerpaw.github.io/bedwars/?mode=puppy-patrol) | Różowe niebo, banery łap, strażnicy z porożami na każdym moście. |
| Deer Crossing | [graj](https://antlerpaw.github.io/bedwars/?mode=deer-crossing) | Poroża nad każdym łóżkiem. Stado broni swojego snu. |
| Velvet Leash | [graj](https://antlerpaw.github.io/bedwars/?mode=velvet-leash) | Pewna smycz wiąże każdy most. Obchodź się ostrożnie. |
| Intern Shift | [graj](https://antlerpaw.github.io/bedwars/?mode=intern-shift) | frankenstein-jr zostawił generatory na turbo. Powodzenia. |
| DAO Vote | [graj](https://antlerpaw.github.io/bedwars/?mode=dao-vote) | Większość rządzi, odrodzenie słucha. Odsłonięte łóżka padają jednym trafieniem. |
| Final Stand | [graj](https://antlerpaw.github.io/bedwars/?mode=final-stand) | Żadnego łóżka dla ciebie. Jedno życie, trzy boty, spraw, żeby się liczyło. |
| Treasure Islands | [graj](https://antlerpaw.github.io/bedwars/?mode=treasure-islands) | Bogaty środek, bogate boty, biedne wymówki. |
| Bridge Wars | [graj](https://antlerpaw.github.io/bedwars/?mode=bridge-wars) | Boty mostują wcześnie i często. Tnij je w powietrzu. |
| GOTY Grind | [graj](https://antlerpaw.github.io/bedwars/?mode=goty-grind) | Długa droga. Sześć botów, gliniane obrony łóżek, pełny sklep. |

## Development

Strona statyczna, vendored three.js w vendor/, vendored nostr-tools w vendor/ (zobacz vendor/nostr-tools-LICENSE.txt). Testy: npm test. Cała grafika to prymitywy rysowane w kodzie, zero grafiki generowanej AI.

### JSON podsumowania meczu

Logika w `logic.mjs` udostępnia `exportMatchSummary(summary, modeIds)` oraz
`importMatchSummary(json, modeIds)`. Format wersji 1 zawiera `version` (1),
`mode` (identyfikator z listy trybów), `result` (`win`, `loss` lub `draw`),
`durationSeconds` (nieujemny skończony czas w sekundach), `eliminations` i
`beds` (nieujemne bezpieczne liczby całkowite). Eksport zwraca JSON i zgłasza
`TypeError` dla nieprawidłowego podsumowania; import zwraca sprawdzony obiekt
albo `null` dla nieprawidłowego JSON lub danych. Obie funkcje zachowują tylko
wymienione pola. Listę trybów można przekazać jako `MODES.map(m => m.id)`.
Obecnie gra nie zbiera pełnego podsumowania po meczu, więc funkcje nie są
jeszcze podłączone do interfejsu.
