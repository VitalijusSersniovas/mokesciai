# Kur nukeliauja tavo mokesčiai?

[Atidaryti skaičiuoklę](https://vitalijussersniovas.github.io/mokesciai/)

Skaičiuoklė preliminariai įvertina metinius mokesčius ir įmokas Lietuvoje. Pradinis pavyzdys yra 1 100 € per mėnesį į rankas. Lankytojas gali įrašyti savo atlyginimą ir mėnesio pirkinių sumą, pasirinkti akcizines prekes ir patikslinti vieneto kainas. Skaičiavimas vyksta naršyklėje.

## Kaip skaityti rezultatą

- Kai pirkinių nėra, suvestinėje matomos tik pajamoms taikomos sumos. Prie atlyginimo mokesčių pridedame darbdavio už darbuotoją mokamą įmoką. Iš sumos į rankas jos neatimame. Kai jos įvertinti negalima, matomas paaiškinimas ir galima įvesti mėnesio įmoką iš algalapio. Kaupimo II pakopoje į mokesčius neįtraukiame.
- Įprastus 21 % PVM pirkinius galima suvesti viena suma. Jeigu akcizinė prekė pateko į tą pačią sumą, pažymėk tai jos kortelėje. PVM nuo tos pačios išlaidos skaičiuojamas vieną kartą.
- Prie kiekvieno pirkinio ir paslaugos rodome dvi metines sumas „Pilna kaina“ ir „Kaina be mokesčių“. Antrąją gauname iš pilnos kainos atėmę PVM ir, jei taikomas, akcizą. Bendros PVM ir akcizų sumos rodomos mokesčių suvestinėje.
- Eilutėje „Iš viso per metus“ sudedame visų įvestų pirkinių ir paslaugų metines kainas centų tikslumu. Po abiem sumomis matomas jų skirtumas – metinis PVM ir akcizai. Ženklas ≈ reiškia, kad bent viena tos sumos dalis apytikslė. Jei trūksta kainos, dalinės sumos kaip visos nerodome.
- Režime „Kiek galėčiau įsigyti?“ kiekvienam palyginimui skiriama visa metinė suma. Litrų kainą iš įvestų degalų perkeliame ir į 50 litrų bako palyginimą. Rodoma, kiek pilnų vienetų įmanoma įsigyti.
- Įrašui galima pažymėti 1–4 palyginimus. Paveikslėlis ir tekstas kuriami naršyklėje. Juose pateikiama metinė suma, pasirinkti kiekiai ir paaiškinimai. Pasirinkto kuro kiekis priklauso nuo įvestos litro kainos. Savo įrašą lankytojas skelbia pats.
- GPM dalis savivaldybėms paskirstoma pagal savivaldybių, likę mokesčiai pagal valstybės biudžeto planą. VSD, PSD ir darbdavio įmoka apskaitomi atskirai. Gynybos fondo suma yra papildomas paaiškinimas. Įstaigų palyginimai yra šalies vidurkiai vienam gyventojui.
- Puslapyje rodoma suapvalinta suma. Ataskaitoje palikti centai. Šie įverčiai netinka mokesčių deklaracijai.

## [Virtualus pirkinių krepšelis](https://vitalijussersniovas.github.io/mokesciai/#krepselis)

„Susikurk savo krepšelį“ naudoja vieną bendrą metinį biudžetą. Darbdavio dalis į jį jau įskaičiuota, jei žinoma. Visiems pasirinktiems pirkiniams taikomos kainos su mokesčiais. Kiekiai įvedami sveikais vienetais. Kai vieneto kaina turi daugiau nei du skaitmenis po kablelio, iki cento apvaliname eilutės sumą. Pasikeitus pajamoms arba degalų kainai, kiekiai išsaugomi, o trūkstant lėšų dalijimasis sustabdomas.

Temos ir pavyzdiniai kiekiai aprašyti `docs/basket.js`. „Sudėk krepšelį už mane“ pasiūlo iki penkių prekių. „Nustebink mane“ keičia jų derinį. Pasiūlymus galima taisyti, grąžinti ankstesnį variantą ar papildyti savo pirkiniais. Pavyzdžiai iliustruoja perkamąją galią. Įvedus kontrolinio pavyzdžio sumas iš toliau pateiktos patikros, pirmas derinys kainuoja 8 549,06 €, likutis 8,55 €.

Įraše pateikiami visi virtualūs pirkiniai su kiekiais ir kainomis, įskaitant lankytojo įrašytus pavadinimus. Paveikslėlio viršuje išryškinta metinė mokesčių ir įmokų suma. Viename 1 080 × 1 350 taškų PNG telpa iki penkių pirkinių. Keturių ar penkių pirkinių nuotraukas išdėstome dviem eilėmis, o šalia rodome krepšelio vertę ir likutį. Ilgesniam sąrašui sukuriami keli paveikslėliai su viso krepšelio sumomis. Nuoroda į skaičiuoklę neturi finansinių parametrų. Lankytojas įrašą paskelbia per įrenginio dalijimosi langą arba pats įkelia paveikslėlius ir įklijuoja tekstą.

## Palaikymas

Naudok Node.js 20 arba naujesnę versiją. Priklausomybių diegti nereikia. Paleisk `node --test`. Vietinei peržiūrai tinka `python3 -m http.server 8080 --directory docs`.

### Degalų vidurkiai

`node scripts/update-fuel.mjs` peržiūri [Lietuvos energetikos agentūros naujienas](https://www.ena.lt/naujienos/) ir parodo skaičius. Komanda priima ir konkrečias LEA dienos publikacijų nuorodas. Po ilgesnės pertraukos pateik penkių naujausių darbo dienų nuorodas vienoje komandoje. Patikrink datas ir sumas. Pakartok su `--write`, kad būtų atnaujinta vietinė duomenų kopija. Automatinio publikavimo ši komanda nevykdo.

Skaičiuojamas penkių paskelbtų dienų benzino, dyzelino ir SND vidurkių aritmetinis vidurkis, suapvalintas iki 0,001 €/l. Dienos be duomenų neprilyginamos nuliui. Neatpažinus teksto, datos ar kainos, perrašymas sustabdomas. Dabartinių kainų ir nekintančio kontrolinio pavyzdžio testai atskirti.

### Kitų duomenų keitimas

| Duomenys | Ką atnaujinti |
| --- | --- |
| Prekių kainos | `docs/comparison.js` ir `docs/purchases.js`. Patikrinti rūšį, vienetą, pakuotę, kainą su PVM, datą ir nuorodą. Jei tai vieno tiekėjo kaina, taip ją ir žymėti. |
| Valstybės ir savivaldybių išlaidos | `docs/spending-data.js`. Naujiems metams parengti atskirą objektą su abiem šaltiniais ir vienodo laikotarpio dešimties funkcijų lentelėmis tūkstančiais eurų. Patikrinti, kad abiejų lentelių sumos sutampa su atitinkamais biudžetais. |
| GPM ir Gynybos fondas | `docs/spending-data.js`. Patikrinti abiejų dalių dydžius, nuo kokios bazės jie skaičiuojami, paaiškinimą ir teisės akto nuorodą. |
| LRT ir kitos įstaigos | `docs/spending-data.js`. Patikrinti metinį asignavimą, jo šaltinio puslapį, gyventojų skaičių ir datą. Atnaujinti gyventojų šaltinio nuorodą `docs/index.html`. |
| VSD ir PSD | `docs/insurance-spending.js`. Patikrinti darbuotojo įmokų tarifus, VSDF ir PSDF lenteles bei šaltinius. |
| Mokesčių tarifai | `docs/tax-model.js` ir `docs/purchases.js`. Metus skaičiuoklėje keisti tik užbaigus pajamų, NPD, draudimo ir akcizų patikrą. Suderinti su `docs/calculator.js` ir metodika. |

**2027 m. planas.** Patvirtinus biudžetą galima atskirai atnaujinti paskirstymo modelį. Pirma patikrink paskelbtą įstatymą ir priedus. Jeigu savivaldybių plano pagal funkcijas dar nėra, palik suderintą 2026 m. variantą. Patikrintam objektui priskirk būseną `approved`, papildyk tarifų lenteles, atnaujink `currentBudget`, šaltinius, metų žymas ir kontrolinius pavyzdžius. Planą įvardyk kaip planą net ir po patvirtinimo. Biudžeto priėmimas savaime nekeičia ankstesnių metų gyventojo mokesčių.

### Patikra ir publikavimas

1. Paleisk `node --test`. Patikrink, kad 1 100 € į rankas, 500 € įprastų išlaidų ir 100 € dyzelinui po 2 €/l per mėnesį duoda 8 557,61 € per metus pagal 2026 m. taisykles su įprasta darbdavio įmoka. Iš jų 4 340,86 € paskirstoma sritims, 3 865,87 € tenka darbuotojo draudimui, o 350,88 € sumoka darbdavys. Prekių ir paslaugų metinė kaina 7 200,00 €, be mokesčių 5 618,26 €, skirtumas 1 581,74 €.
2. Patikrink telefono ir kompiuterio išdėstymą, klaidų žymas, ataskaitą ir dalijimąsi. Pakeitęs failus atnaujink susijusių nuorodų versijas `docs/index.html`.
3. Patikrintus pakeitimus skelbk saugyklos `VitalijusSersniovas/mokesciai` šakoje `main`. „GitHub Pages“ šaltinis yra `/docs`. [Patikrink publikavimo būseną](https://github.com/VitalijusSersniovas/mokesciai/actions) ir atidaryk viešą adresą.

### Privati lankomumo statistika

[„Cloudflare“ valdymo skydelyje](https://dash.cloudflare.com/) atverk „Web Analytics“, pasirink `vitalijussersniovas.github.io` ir filtruok puslapio kelią `/mokesciai/`. Skirk apsilankymus ir puslapio peržiūras. Tai nėra unikalių asmenų arba sėkmingų skaičiavimų skaičius. Patikrink, ar rodomos naujos peržiūros. [Statistikos dokumentacija](https://developers.cloudflare.com/web-analytics/).

Puslapyje palikta viena „Cloudflare Web Analytics“ žyma. Skaičiuoklė nesiunčia atlyginimo ar pirkinių laukų analitikai ir neįrašo sumų į nuorodą. Atskirai dalijantis suvestine ar paveikslėliu gavėjas matys juose nurodytas sumas.
