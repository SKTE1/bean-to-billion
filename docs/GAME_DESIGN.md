# Bean to Billion — game design + bouwplan (PWA voor iPhone)

## Context
Nieuw, volledig los project (geen code uit Roast Empire / Imperium & Co, wél de lessen). Een turn-based (per week) bedrijfssimulatie die als PWA op een iPhone 6.1" (393×852pt, portrait) draait. Look & feel geïnspireerd op het *genre* van Coffee Inc. 2 (isometrische stadskaart, interieur van je zaak, cards/dashboards, flat cartoon-stijl), zaak-niveau diepgang à la Grounds Up, en bedrijfs-/investeringslaag à la Business Inc. Alles origineel: eigen naam, eigen SVG-art, eigen fictieve bedrijven — geen namen, art of teksten uit die games.

Kernidee: **start als barista-ondernemer met één koffiezaak (goedkoop, realistisch, veel micromanagement) → groei naar keten → holding met C-suite → dure sectoren, beurs, venture capital, AI-lab en hedge fund.** Hoe groter je wordt, hoe meer managers het werk automatiseren en hoe meer je op high-level beslissingen speelt.

**Gekozen door gebruiker:** UI Engels · turn-based per week · hardcore realistische economie · benoemde AI-rivalen · doelen-campagne + daarna sandbox · eigen SVG-art · GitHub repo + GitHub Pages · lokaal opslaan + later Supabase cloudsync · alles in USD · startstad vrij kiezen = moeilijkheid · eerste release = speelbare koffie-slice.

---

## 0. Speelbaarheid eerst — hoe we niet verdrinken in features
**Doel-beurtduur**: fase 1 ±1–2 min per week, later ±1–3 min, ook met een imperium van 100+ zaken. "Skip 4 weeks" moet altijd een veilige optie zijn.

1. **Alles draait standaard vanzelf.** Elk systeem heeft verstandige defaults/policies; niets aanraken = je bedrijf loopt gewoon (minder optimaal). Je *kan* micromanagen, je *moet* niet.
2. **Eén ingang: de CEO Inbox.** Per week max. ~5 items, geprioriteerd (urgent → kans → info). Alles wat niet in de inbox staat, vraagt geen actie. Overflow wordt afgehandeld volgens policy of gebundeld ("3 zaken hebben lage voorraad → auto-bijbesteld").
3. **Abstractie stijgt met je grootte.** 1 zaak: je zet prijzen per drankje. 10 zaken: je beheert een **keten-template** (menu/prijsbeleid/inrichting) die alle zaken volgen. 100 zaken: je stuurt via budgetten, doelen en C-suite. Detailschermen blijven bereikbaar maar verdwijnen uit de flow.
4. **Niet alles wekelijks.** Wekelijks: inbox, rapport. Maandelijks: R&D-mijlpalen, Growth-voorstellen, vastgoed-overzicht. Per kwartaal: board meetings, budgetten, kwartaalcijfers/dividend, belastingaangifte. Jaarlijks: jaarrekening, doelen.
5. **Event-throttle**: max. 1–2 keuze-events per week; de rest is nieuws (lezen optioneel) met automatische gevolgen.
6. **Progressive disclosure**: een tab/systeem verschijnt pas als het relevant wordt (geen beurs-tab bij je eerste koffiezaak), met een korte mentor-intro.
7. **Elk systeem moet een duidelijke beslissing opleveren.** Featuretoets vóór bouwen: *welke keuze geeft dit de speler, hoe vaak, en hoeveel tijd kost het per beurt?* Geen antwoord = niet bouwen of als achtergrond-simulatie zonder UI.
8. **Prioriteiten & schrapbaarheid**: **A-core** (koffie, keten, managers, krediet, events, inbox, vastgoed, beurs/overnames), **B-diepte** (holding-entiteiten, board, supply chain, hotels, ventures, ESG), **C-optioneel** (hedge fund, lobbying, verzekeringen, AI Lab-details). C wordt alleen gebouwd als A en B leuk en snel spelen; anders geschrapt of vereenvoudigd. Het datamodel (entiteiten met aandeelhouders, ledger per entiteit, listings, event-definities) wordt wél vanaf M1 zo opgezet, zodat B/C later geen herbouw vragen.
9. **Elke milestone eindigt speelbaar** en wordt gespeeld vóór we verder bouwen: is het leuk, hoe lang duurt een beurt? Zo niet → eerst fixen, geen nieuwe features.
10. **Meten**: UI logt (lokaal) tijd per beurt en aantal tikken; sim-cli telt "aandachtsitems per week". Te hoog = vereenvoudigen of automatiseren.

## 1. Spelstructuur — 4 fases (UI groeit mee)

| Fase | Jij doet vooral | Ontgrendelt (tabs/features) |
|---|---|---|
| 1. Founder | 1 zaak micromanagen: menu, prijzen, voorraad, personeel, inrichting | Shop, City, Finance |
| 2. Chain | meerdere zaken, store managers aannemen die automatiseren | Staff-hub, Marketing, Suppliers, 2e stad |
| 3. Company | HQ kiezen, C-suite, afdelingen, R&D, nieuwe sectoren | Company, Research, Board |
| 4. Conglomerate | IPO, overnames, startups, beurs, AI-lab, hedge fund | Markets, Ventures, Fund |

Week-loop: beslissingen → **Next Week** (of **Skip 4 weeks** wanneer managers alles dragen) → weekrapport (P&L, events, beslissingskaarten, board-meeting popups). Skip stopt automatisch bij een event dat input vraagt of bij cash-alarm.

## 2. Steden (10, alles in USD, data-gedreven & tweakbaar)
Lisbon · Madrid · Brussels · Paris · London · Dubai · Osaka · Sydney · New York · Los Angeles.
Per stad: prijsindex, huur/m² per district, minimumloon + werkgeverslasten, BTW/sales tax (horeca-tarief apart), vennootschapsbelasting, koopkracht, toerisme, koffiecultuur-vraag, seizoen (Sydney = omgekeerd halfrond), vergunningskosten. Benaderingen van de echte wereld, bv. Dubai lage belasting maar dure huur; Lisbon/Madrid goedkoop = easy start; London/NY = hard mode. Startkapitaal gelijk, de stad bepaalt de moeilijkheid. Elke stad heeft 5–7 districten (bv. business district, old town, university, beach/tourist, suburbs) met footfall en segmentmix.

## 3. Zaak-niveau (Grounds Up-diepgang) — koffie eerst
- **Locatie**: perceel op isometrische kaart, grootte, huurcontract (looptijd, indexatie) of kopen (vanaf vastgoed-sector).
- **Interieur & apparatuur**: espressomachines (capaciteit/kwaliteit/onderhoud), grinders, zitplaatsen, decor → comfort/ambiance/doorloopsnelheid; zichtbaar in interieur-view.
- **Menu & prijzen**: dranken + food, recept-kwaliteit (bonen-tier, melk), prijs per item, seizoensitems.
- **Voorraad & leveranciers**: bonen/melk/cups/pastry, kwaliteit vs prijs, levertijd, bederf, commodity-prijs (koffieprijs-schokken).
- **Personeel**: baristas met skill/snelheid/moraal, shifts, lonen per stad, verloop.
- **Klantsegmenten**: students, office workers, tourists, coffee snobs, families — prijsgevoeligheid, kwaliteit-, snelheid- en sfeervoorkeur.
- **Reviews**: sterrenscore uit tevredenheid → beïnvloedt vraag; virale goede/slechte reviews als events.
- **Lokale marketing**: flyers, socials, loyalty card.

## 3b. Grond, vastgoed & modulaire gebouwen (geldt voor álle site-based sectoren)
**Percelen op de kaart** — twee soorten:
- **Leeg bouwland** (kopen → zelf bouwen, met vergunning + bouwtijd).
- **Bestaande panden** (huren of kopen → meteen een zaak starten, eventueel verbouwen).
Prijs en huur per perceel hangen af van **afstand tot het centrum**, district, footfall/populariteit, zichtbaarheid (hoek, hoofdstraat), grootte (m², max. bouwhoogte/bestemming) en de stadsprijsindex. Populariteit evolueert (gentrificatie, nieuwe metro, events), dus vroeg instappen in een opkomende wijk loont — langzaam en met risico.

**Wekelijkse vastgoedmarkt (listings)**:
- Elke week komen er enkele nieuwe listings per stad bij (te koop / te huur / bouwgrond); het aanbod is **rustig en stabiel**: de meeste listings blijven staan, er wisselen er maar een paar per week, dus geen volledig nieuwe kaart elke ronde.
- Een listing staat typisch **2–3 weken** (soms langer) te koop; daarna wordt ze gekocht (door een rivaal of anonieme koper, zichtbaar in nieuws) **of blijft onverkocht** en krijgt dan een prijsverlaging of gaat even van de markt.
- **Prijzen schommelen licht** (marktcyclus + populariteit district, enkele % per maand, geen wilde sprongen); je kan **bieden/onderhandelen** onder de vraagprijs, rivalen kunnen tegenbieden.
- **Toplocaties** (centrum, hoeken, hoofdstraten, strand) komen zelden vrij, zijn duur en snel weg — de Growth Officer kan ze vroeg signaleren.

**Modulaire gebouwen** — elk gebouwtype = casco-tier + modules:
- **Tiers**: Basic → Standard → Premium → Luxury/Royal (bepaalt max. modules, bouwkost/m², doelgroep, prijsplafond).
- **Hotels**: aantal kamers (range, bv. 20–400) en kamertypes (standard/suite/penthouse), modules: zwembad, spa, gym, meeting rooms, conference hall, restaurant, rooftop bar, eigen koffiebar, parking, conciërge. Elk module: bouwkost, bouwtijd, onderhoud, personeel, effect op ADR/bezetting/sterren per segment (business, toeristen, luxe).
- **Residentieel**: studio's/appartementen/penthouses, modules lift, conciërge, gym, parking, groendak → huur per m² en leegstand.
- **Shopping mall**: units (klein/anker), food court, cinema, parking → huurinkomsten van (AI-)huurders, bezettingsgraad, footfall die ook je eigen zaken in de mall voedt.
- **Ook**: kantoorgebouwen, restaurants, supermarkten, fabrieken, datacenters (AI Lab) volgen hetzelfde systeem.
- Goedkoop starten kan (klein Basic-hotel), super-luxe kan ook — rendement schaalt mee maar met hogere vaste kosten en risico.

**Verbouwen / upgraden**: tier verhogen, modules toevoegen, kamers bijbouwen via een **bouwproject** met kost, **bouwtijd in weken** en (gedeeltelijke) sluiting/capaciteitsverlies tijdens de werken. Bouwen kost aannemerscapaciteit (beperkt aantal parallelle projecten, uitbreidbaar via een eigen construction-afdeling). Afbreken/herbestemmen kan ook (kost + tijd).

**Realistische prijzen & opbrengsten** (data-tabel per stad, benaderingen van de echte markt, tweakbaar): bouwkost per m² per tier (+ soft costs: architect, vergunningen ~15–25%), grondprijs per m² per district; hotel-ADR en bezetting per tier/stad (bv. Basic Lisbon ±$80/nacht ↔ Luxury New York ±$700+), residentiële huur/m², mall-huur/m², bijhorende operationele kosten (personeel, energie, onderhoud ~1–2%/jaar van bouwwaarde, vastgoedbelasting). Doel: realistische yields (±4–9% netto) en terugverdientijden van jaren, niet weken.

**Anti-exploit: geen "bouw → verkoop 5× → herbouw"-glitch.** Regels in de engine:
1. **Waardering = inkomensbenadering**: marktwaarde = gestabiliseerde NOI (gemiddelde van de laatste 52 weken, niet de piek) ÷ cap rate van stad/tier, begrensd door vervangingswaarde (grond + bouwkost) × max. ~1,3. Een nieuw gebouw heeft een **stabilisatieperiode** (ramp-up 6–18 maanden) en wordt tot dan gewaardeerd tegen kost.
2. **Transactiekosten**: overdrachtsbelasting per land, makelaarsfee, juridische kosten (samen ~5–12%) bij kopen én verkopen; **meerwaardebelasting** per land.
3. **Verkopen kost tijd**: verkoopproces van enkele weken tot maanden, biedingen van AI-kopers rond de taxatie ± ruis, geen instant cash.
4. **Verkocht = weg**: het perceel is eigendom van de koper; terugkopen of naast bouwen gebeurt aan de **nieuwe** marktprijs (jouw succes verhoogt de grondprijs in de buurt — ook voor jou).
5. **Footfall is gedeeld en eindig**: de vraag in een district wordt verdeeld over alle aanbieders (incl. je eigen zaken) → een kloon naast je eigen hotel kannibaliseert.
6. **Bouwkost stijgt met vraag**: veel tegelijk bouwen in één stad verhoogt aannemersprijzen tijdelijk.
7. **Leningen op vastgoed**: LTV-limiet op taxatie (max ~60–70%), geen herwaardering vóór stabilisatie → geen oneindige hefboom.
8. **Sim-cli "flip test"** in de testsuite: bouwen→verkopen→herbouwen-cycli moeten gemiddeld verlies of hooguit marktconform rendement opleveren; zelfde check voor bedrijfsovernames/verkopen en startup-exits.

## 4. Automatisering via managers (kern van de progressie)
Elke manager heeft skills, salaris, persoonlijkheid, kan vertrekken/gepoacht worden. Je geeft een **policy** (bv. "target margin 65%", "voorraad 7 dagen", "max loonkost 30%"), de manager voert uit met kwaliteit ∝ skill.
- Store manager → personeel, voorraad, prijzen binnen policy.
- Regional/city manager → meerdere zaken, lokale marketing.
- Property manager → verhuur & onderhoud vastgoed.
- **C-suite (HQ)**: CEO (jij, of later aangenomen), CFO (cash, leningen, belasting, hedging), COO (operations/supply chain alle zaken), CMO (merk & campagnes), CPO (product/menu), CTO (tech/AI-sector), CHRO (werving, moraal). Salaris + aandelenopties.
- **HQ-kantoor** in een stad: bepaalt holdingbelasting & kosten; regionale kantoren later.
- **Growth Officer / Expansion Advisor**: scant steden en districten en doet elke paar weken **uitbreidingsvoorstellen** (bv. "Open een Standard-koffiezaak in Paris – Le Marais: verwachte omzet, investering, terugverdientijd, risico"), al ingericht volgens de **keten-template** (menu, tier, inrichting, prijsbeleid van die keten). Eén tik = goedkeuren → bouw/huur start automatisch. Ook voorstellen voor overnames van zwakke rivalen en nieuwe sectoren.
  - **Tiers met prijs ∝ kunnen**: Junior (goedkoop: 1 stad, 1 voorstel per maand, grove/foute schattingen) → Senior (meerdere steden, betere prognoses) → Partner/Chief Growth Officer (duur: wereldwijd, alle sectoren, nauwkeurige prognoses, overnamescouting, eigen budget-autonomie binnen jouw limieten). Skill bepaalt de foutmarge van de prognoses, dus een goedkope adviseur kan je ook slechte locaties aansmeren.
  - Optionele **auto-expand policy**: "open max X zaken/kwartaal met min. verwacht rendement Y% binnen budget Z".

## 5. Bedrijfslaag (Business Inc.-mechanieken)
- **Holding-structuur: elk bedrijf is een aparte entiteit** (eigen naam/merk, eigen boekhouding, schulden, personeel, C-suite, aandeelhouders, waardering). Jouw holding bezit aandelen in elke entiteit. Elke entiteit kan **apart** naar de beurs, een minderheidsbelang verkopen, investeerders aantrekken, gesplitst/gefuseerd of volledig verkocht worden — en stijgt/daalt onafhankelijk op de beurs. **>50% = controle** (jij bestuurt, consolidatie); <50% = enkel stemrecht/board seat en dividend, het management (AI) bestuurt. Minderheidsaandeelhouders delen in winst en kunnen protesteren.
- **Board meetings per entiteit die een board heeft** (zodra er externe aandeelhouders/investeerders zijn, beursnotering of boven een omvangsdrempel — niet bij kleine eenmanszaken): per kwartaal agenda met keuzekaarten (budget goedkeuren, expansie, CEO-prestaties, dividend, overnamevoorstel, reactie op events), board-tevredenheid per entiteit, events en groei die specifiek die entiteit raken.
- **Producten & R&D**: per sector een R&D-boom (bv. koffie: eigen branderij, capsules, bottled cold brew, app/loyalty), kwaliteit/features van productversies.
- **Marketing & marktaandeel**: merkbekendheid per stad/sector, campagnes (social, billboard, TV, sponsoring), marktaandeel per segment vs rivalen.
- **Afdelingen**: R&D, Marketing, HR, Finance upgraden → bonussen.
- **Board of directors** (zodra externe investeerders/IPO): kwartaaldoelen, vertrouwensmeter, kan je CEO-salaris kortwieken of je ontslaan (zware straf, geen instant game over).
- **Financiën (hardcore)**: echte boekhouding (P&L, balans, kasstroom), BTW, vennootschapsbelasting per land, loonlasten, afschrijvingen, faillissement.
- **Krediet dat meegroeit met je bedrijf**:
  - **Credit rating** (AAA → D) berekend uit debt/EBITDA, interest coverage, cashpositie, omzetstabiliteit, betaalhistoriek en bedrijfsgrootte. Start: kleine startlening/microkrediet (persoonlijke borg), daarna groeit je leencapaciteit mee.
  - **Rente** = basisrente per land (beweegt met de economie-cyclus) + spread volgens rating.
  - **Producten** (ontgrendelen met grootte): kaskrediet/kredietlijn, termijnlening, equipment lease, vastgoedhypotheek (LTV-limiet), later bedrijfsobligaties en converteerbare leningen.
  - **Terugbetaalopties**: lineair, annuïteit, bullet (alles op einde), grace period, vervroegd aflossen (met kleine boete), herfinancieren bij betere rating.
  - **Grenzen**: max. schuld = veelvoud van EBITDA volgens rating, **covenants** (bv. debt/EBITDA < 3,5) — breuk → hogere rente, bank eist aflossing of zet beperkingen; gemiste betalingen → rating omlaag, herstructurering, in het ergste geval faillissement. Zo kun je verstandig lenen zonder meteen te zinken, maar nooit oneindig goedkoop.
- **Rivalen**: benoemde fictieve AI-bedrijven per sector met archetype (budget, premium, agressief, hipster, conglomeraat) die prijzen zetten, uitbreiden, campagnes en overnames doen, en zelf failliet kunnen gaan.

## 6. Sectoren (ontgrendeling via net worth + vereisten)
1. **Coffee** (start) — site-based.
2. **Restaurant** — site-based, meer personeel, keuken.
3. **Retail / Supermarket** — site-based, schaal-voorraad, logistiek.
4. **Real Estate** — panden kopen/verhuren, ook aan je eigen zaken (synergie: geen huur aan derden).
5. **Hotels** — kamers, sterren, bezetting, seizoensprijzen, faciliteiten (spa, restaurant, je eigen koffiebar).
6. **Manufacturing / Tech** — fabrieken, productlijnen, R&D-zwaar.
7. **AI Lab** — GPU's/compute kopen, onderzoekers, modelversies trainen (benchmark-score), API-klanten, race met rivale labs; AI-boosts voor je andere bedrijven.
8. **Hedge Fund** — zie §8.
Synergieën worden expliciet getoond (bv. eigen branderij → lagere COGS in alle koffiezaken; hotels verkopen je koffie).

## 7. Ventures (startups)
- **Deal flow**: wekelijks pitches (pitch-deck-card: sector, team-score, traction, burn, ask, pre-money).
- **Term sheet**: bedrag, waardering, % aandeel, board seat, pro-rata.
- **Board meetings** per kwartaal: beslissingskaarten (pivot, CEO vervangen, ontslagen, extra ronde, overnamebod aannemen) met impact op groei/risico.
- **Rondes & exits**: seed → A/B/C met dilutie, down rounds, IPO, overname of faillissement.
- **Eigen startup** oprichten vanuit je holding en fundraisen bij AI-VC's.

## 8. Markets & Hedge Fund
- **Fictieve beurs**: ~30–40 genoteerde bedrijven over alle sectoren (incl. beursgenoteerde rivalen) met koers uit fundamentals (winst, groei, schuld) + **nieuws** (kwartaalcijfers beter/slechter dan verwacht, schandalen, productlanceringen, overnamegeruchten, sectortrends, macro) + sentiment + ruis. Koopen/verkopen van aandelen, **dividenden** (uitkeringen per kwartaal, dividendrendement, dividendverlaging als nieuws), portfolio-scherm met winst/verlies en ontvangen dividend.
- **Rivalen overnemen via aandelen**: stake opbouwen op de beurs → meldingsdrempels (5%, 10%) zijn publiek nieuws en drijven de koers op; ~20–30% = board seat & invloed op hun strategie; >50% = controle (consolidatie in jouw cijfers); openbaar bod met premie, rivaal kan zich verzetten (poison pill, white knight); **100% (squeeze-out vanaf ~90–95%) → rivaal wordt een eigen dochterbedrijf** met zijn zaken, merk, personeel en schulden: merk behouden of rebranden, zaken integreren/sluiten/verkopen. Niet-beursgenoteerde rivalen: rechtstreeks overnamebod (due diligence, onderhandeling).
- **Eigen IPO**: waardering, free float, kwartaalguidance, aandeelhouders, activisten, dividendbeleid, buybacks, secundaire emissie; jij kan óók het doelwit worden van een vijandig bod.
- **Hedge fund**: LP-kapitaal ophalen, 2/20-fees, uitstroom bij slechte returns, analisten met tips, long/short, risicolimieten.

## 9. Wereld & persoonlijk
- **Grote event-bibliotheek (doel: 250+ events bij M10, ~60 bij eerste release)**, data-gedreven (JSON-definities: voorwaarden, gewicht, cooldown, scope, effecten, keuzes, vervolg-events):
  - **Scopes**: zaak (machine kapot, barista ziek, influencer-bezoek, voedselinspectie, inbraak, wegenwerken voor de deur), stad (festival, toeristenpiek, staking, nieuwe metrolijn, huurprijsregulering, hittegolf), land (belastingwijziging, minimumloon omhoog, verkiezingen), wereld (recessie, boom, pandemie-light, koffieoogst mislukt, energiecrisis, AI-hype, renteverhoging), bedrijf (lek, rechtszaak, sleutel-medewerker gepoacht, vakbond, viral marketing), beurs (earnings surprise, short-seller rapport, overnamegerucht, sectorrotatie), sector-specifiek (hotelbeoordeling, GPU-tekort, durfkapitaal-winter, startup-schandaal).
  - **Keten-events** (meerdelige verhaallijnen, bv. schandaal → onderzoek → boete of vrijspraak), **keuzekaarten** met trade-offs, **seizoens- en cyclusgebonden** events, events die rivalen raken (en dus kansen geven).
  - Cooldowns + gewichten zorgen dat events niet herhaald lijken; events beïnvloeden ook aandelenkoersen en de economie-cyclus.
- **CEO-persoonlijk**: salaris/dividend, persoonlijk vermogen, levensstijl-aankopen (appartement, auto, jacht) → reputatie/perks.
- **Doelen**: campagne-hoofdstukken (bv. "Break even in 12 weken", "3 zaken", "Eerste $1M net worth", "IPO", "Billionaire") → daarna sandbox; achievements.

## 9b. Extra systemen (gekozen)
- **Bean-to-cup supply chain**: eigen koffieplantages (Colombia, Ethiopia, Vietnam, Brazil) met oogstseizoenen en weerrisico, eigen branderij, opslag & logistiek → lagere COGS en hogere kwaliteit voor al je ketens; ook verkoop aan derden mogelijk. Elk als aparte entiteit.
- **Merk & ESG-reputatie**: merkidentiteit per keten (positionering budget/premium/hip), ESG-score (fair trade, CO2, personeelsbeleid) die klantsegmenten, personeelswerving, investeerders en beurskoers beïnvloedt.
- **Verzekeringen & juridisch**: brand-, aansprakelijkheids-, cyber-, D&O-verzekering (premie ↔ dekking van event-schade); rechtszaken (klanten, personeel, rivalen, toezichthouders) met advocaten/schikking/proces.
- **Lobbying & politiek**: per land invloed kopen op regelgeving (belasting, minimumloon, vergunningen) — kost geld, kans op schandaal-events.
- **Talentmarkt**: sterren-managers, -chefs en -onderzoekers met eigen carrière en reputatie; rivalen poachen ook; vakbonden, bedrijfscultuur per entiteit.
- **Economische cycli per land**: eigen conjunctuur, rente, inflatie en vastgoedcyclus per land (gekoppeld aan een wereldcyclus) → spreiding over steden is echt risicobeheer.
- **CEO Inbox / Desk**: één scherm met alles wat je aandacht vraagt (board-beslissingen, Growth-voorstellen, alarmen, events met keuze, vervallende listings), geprioriteerd — het hoofdscherm zodra je groot bent.
- **Mentor-tutorial**: mentor-personage begeleidt de eerste weken en introduceert elke nieuwe fase/tab; uitschakelbaar, tips herbekijkbaar.
- **Forecast & what-if**: bij elke grote beslissing (nieuwe zaak, lening, overname, verbouwing, prijswijziging) een prognose: cash-curve 12–52 weken, terugverdientijd, impact op rating/covenants.
- **Statistieken & tijdlijn**: grafieken over jaren per entiteit/stad, plus een "krant"-tijdlijn met je grootste momenten.

## 10. UI / UX (portrait, 393pt)
- **Topbar**: cash, net worth, week/datum, stad-switcher. **Bottom tab bar** die groeit per fase (Shop · City · Company · Invest · Finance + "More").
- **City view**: isometrische SVG-kaart per stad met districten en percelen; pan/pinch-zoom; jouw zaken + rivalen zichtbaar; tik perceel → kopen/huren.
- **Shop interior**: isometrische SVG-ruimte met toonbank, machines, tafels; geanimeerde klant- en barista-sprites (CSS/JS), wachtrij zichtbaar; tik object → upgrade.
- **Cards & dashboards**: KPI-cards, kleine SVG-grafieken (eigen lichtgewicht chart-componenten), bottom sheets voor beslissingen, weekrapport als swipebare kaarten.
- Flat cartoon-stijl, warm koffiepalet voor fase 1, koelere "corporate" accenten in later fases. Haptics/animaties licht, safe-area insets, 44pt touch targets.

---

## 11. Techniek
- **Locatie**: `C:\Users\Matthias Doyen\bean-to-billion`, git + nieuwe GitHub-repo (`gh`), deploy via GitHub Actions → GitHub Pages.
- **Stack**: TypeScript, npm-workspaces monorepo:
  - `packages/engine` — headless, deterministisch, zero deps: integer cents, seeded RNG met substreams per systeem, pure `resolveWeek(state, decisions) → { state, report }`, data-tabellen (cities, sectors, items) als JSON/TS. Vitest + golden master.
  - `packages/app` — React 18 + Vite + Zustand, `vite-plugin-pwa` (manifest, service worker, offline, apple-touch-icon, standalone), engine draait in een **Web Worker** zodat "Skip 4 weeks" de UI niet blokkeert.
  - `packages/art` — SVG-componenten (iso-tegels, gebouwen, interieurobjecten, sprites) met gedeelde palette/tokens.
  - `tools/sim-cli` — headless balancing-runs (faillissementsgraad per stad, break-even-week, groeicurves).
- **Saves**: IndexedDB met `schemaVersion` + migraties, autosave per week, 3 slots, export/import JSON-bestand, `navigator.storage.persist()` (iOS kan PWA-opslag wissen → reminder om te exporteren). Later Supabase (magic-link login, save-blob + versie, conflict = nieuwste wint met bevestiging).
- **Lessen uit vorige projecten**: types.ts als bindend contract vóór modules; geen compounding van shocks (niveau, niet vermenigvuldigen per week); AI-rivalen krijgen verliesrem; npm staat niet in PATH → `$env:Path = "C:\Program Files\nodejs;" + $env:Path`; grote UI/engine-stukken inline bouwen i.p.v. via veel subagents.

## 12. Milestones
- **M0 – Fundament**: repo, monorepo, PWA-shell met tab bar, GitHub Pages-deploy; jij installeert op iPhone via Safari "Add to Home Screen".
- **M1 – Engine koffie**: state, RNG, geld, boekhouding/belasting, één zaak in één stad (vraag per segment, menu/prijzen, voorraad, personeel, reviews), sim-cli, tests.
- **M2 – Speelbare koffie-slice (eerste release)**: startscherm + stadskeuze (10 steden data, 1–2 met volledige kaart), iso-stadskaart met wekelijkse listings, interieur-view, menu/voorraad/personeel/inrichting-schermen, weekrapport, basis-krediet (startlening), ~60 events, mentor-tutorial, forecast bij grote beslissingen, saves. Speelbaar op iPhone.
- **M3 – Chain**: meerdere zaken & steden (alle 10 kaarten), store/regional managers + policies, Growth Officer + keten-templates, rivalen-AI, marketing & marktaandeel, merk/ESG, groeiend kredietsysteem (rating, producten, covenants), economische cycli per land, CEO Inbox, talentmarkt, doelen H1–H2.
- **M4 – Company**: holding + entiteiten-structuur, HQ, C-suite, afdelingen, R&D-boom koffie, bean-to-cup supply chain (plantages/branderij), board meetings per entiteit, verzekeringen & juridisch, CEO-persoonlijk, statistieken-tijdlijn.
- **M5 – Sectoren I**: restaurant, retail, real estate met modulaire gebouwen/verbouwingen/anti-exploit-waardering + synergieën.
- **M6 – Markets**: fictieve beurs met nieuws-gedreven koersen en dividenden, IPO per entiteit, stake-building & overnames van rivalen tot 100%, vijandige biedingen, lobbying.
- **M7 – Ventures**: deal flow, term sheets, board meetings, rondes/exits, eigen startup.
- **M8 – Sectoren II**: hotels, manufacturing/tech, AI Lab.
- **M9 – Hedge Fund**.
- **M10 – Cloudsync (Supabase) + balancing & polish**: achievements, sandbox, performance op iPhone.

Volgorde = A-core eerst (M0–M3, M5-vastgoed, M6), B-diepte daarna, C-optioneel (M9 hedge fund, lobbying, verzekeringen) pas na een speeltest-go. Na elke milestone: demo in browser (mobile viewport), deploy, korte check-in met jou vóór de volgende. Design-beslissingen en afwijkingen loggen in `docs/DECISIONS.md`; volledige GDD in `docs/GAME_DESIGN.md` (dit plan uitgewerkt met formules en balanswaarden) als eerste deliverable van M0.

## 13. Verificatie
- `npm test` (vitest) engine: unit-tests per systeem + golden master (vaste seed, 104 weken) + invarianten (balans sluit, cash = som kasstromen).
- Exploit-tests (vanaf M3/M5): flip test vastgoed, LTV-hefboomlus, overname-flip, prijs-0/prijs-∞-strategieën, "alles in 1 district"-kloon — mogen geen abnormaal rendement geven.
- `tools/sim-cli`: per stad × strategie 100 runs → faillissementsgraad en break-even-week binnen doelbereik (Lisbon makkelijk, London/NY zwaar).
- Browser-pane op 393×852 (mobile preset): flows doorklikken, console zonder errors, screenshots als bewijs; Lighthouse PWA-check (installable, offline).
- Deploy naar GitHub Pages en jij test installatie + offline op je iPhone (dat kan ik niet zelf).
