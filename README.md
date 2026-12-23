# KIEK MOKESČIŲ SUMOKI PER METUS?

[Atidaryti skaičiuoklę](https://vitalijussersniovas.github.io/mokesciai/)

Skaičiuoklė preliminariai įvertina metinius mokesčius ir įmokas Lietuvoje. Pradinis pavyzdys yra 1 100 € per mėnesį į rankas. Mokesčiams taikomi 2026 m. tarifai, paskirstymo palyginimui – 2027 m. planas. Lankytojas gali įrašyti savo atlyginimą ir mėnesio pirkinių sumą, pasirinkti akcizines prekes ir patikslinti vieneto kainas. Skaičiavimas vyksta naršyklėje.

## Kaip skaityti rezultatą

- Rezultatas atsinaujina automatiškai. Telefone metinę sumą matai iškart po pajamomis, kompiuteryje – virš trijų skirtukų „Kiek sumokėjau?“, „Ką galėjau įsigyti?“ ir „Kur nukeliauja?“. Dienos vidurkis skaičiuojamas metinę sumą dalijant iš 365.
- Prie atlyginimo pasirink „Į rankas“ arba „Ant popieriaus“ ir įrašyk mėnesio sumą. Jei nori, pridėk pirkinių. Skiltyje „Daugiau pasirinkimų“ gali pasirinkti kitą pajamų rūšį, patikslinti NPD, pensijų kaupimą ir darbdavio įmoką. Ten pat gali atskirti namų sąskaitas, nurodyti lengvatinio PVM išlaidas, įtraukti gamtines dujas arba rinktis iš viso pirkinių sąrašo. Suskleidus skiltį įvesti duomenys lieka skaičiavime.
- Skiltyje „Kur nukeliauja?“ iš pradžių rodomos penkios didžiausios sritys. Išskleidus matomos visos dešimt. Juostų ilgiai lyginami su didžiausia suma. Draudimo ir darbdavio įmokos pateikiamos atskirai.

- Kai pirkinių nėra, suvestinėje matomos tik pajamoms taikomos sumos. Prie atlyginimo mokesčių pridedame darbdavio už darbuotoją mokamą įmoką. Iš sumos į rankas jos neatimame. Kai jos įvertinti negalima, matomas paaiškinimas ir galima įvesti mėnesio įmoką iš algalapio. Kaupimo II pakopoje į mokesčius neįtraukiame.
- Pasirinkęs „Maistas, buitis ir namų sąskaitos“, viena suma įrašyk pirkinius ir namų sąskaitas su 21 % PVM, išskyrus gamtines dujas. Dar kartą spustelėjus šį mygtuką atveriama ta pati eilutė. Į šią sumą neįtrauk atskirose eilutėse įvestų pirkinių ir paslaugų. Jei 500 € čekiuose jau yra 100 € degalų, pirmoje eilutėje įrašyk 400 €, o prie degalų 100 €.
- Benzinui, dyzelinui ir automobilių dujoms nurodyk mėnesio išlaidas, gėrimams ir tabakui – kiekį. Skilties „Ką perki?“ mygtukas patamsėja išskleidus eilutę. Prie įtrauktos kategorijos lieka varnelė. „Keisti“ atveria kainą ir, jei reikia, stiprumą. Rečiau perkamų gėrimų ieškok išsamiame sąraše. Kiekvienai rūšiai pateikiama orientacinė kaina su mokesčiais. Gali ją pakeisti savo kaina arba ištrynęs grįžti prie siūlomos kainos. „Baigta“ arba „Enter“ suskleidžia eilutę. Spustelėjus ją dar kartą galima keisti duomenis.
- Skiltyje „Pirkiniai per metus“ rodomos sumos „Pilna pirkinių kaina“, „Kaina be mokesčių“ ir jų skirtumas „Mokesčiai už pirkinius per metus“. Atskirų pirkinių kainas atveria „Kam ir kiek išleidau per metus?“. Ženklas ≈ reiškia, kad bent viena tos sumos dalis apytikslė. Jei trūksta kainos, dalinės sumos kaip visos nerodome.
- Išsamios ataskaitos priede kiekvienam palyginimui skiriama visa metinė suma. Degalų kiekį rodome litrais pagal įvestą arba siūlomą litro kainą.
- GPM dalis savivaldybėms paskirstoma pagal savivaldybių, likę mokesčiai pagal valstybės biudžeto planą. VSD, PSD ir darbdavio įmoka apskaitomi atskirai. Gynybos fondo suma yra papildomas paaiškinimas. Įstaigų palyginimai yra šalies vidurkiai vienam gyventojui.
- Puslapyje rodoma suapvalinta suma. Ataskaitoje palikti centai. Šie įverčiai netinka mokesčių deklaracijai.
- Pirkinių kainų pagrindimą, pardavėjų kainas, biudžeto priėmimo informaciją, įstaigų sumas ir skaičiavimo paaiškinimus rasi skiltyje „Kaip skaičiuojame?“. Ataskaitos ir jos teksto pabaigoje yra nuoroda į šią skiltį. Ankstesnės nuorodos į krepšelius, sudarytus už pirkinių PVM ir akcizus, ir toliau atsidaro.
- Dalijimosi lange galima rinktis, kuo dalytis. Ataskaitos lange galima įtraukti ar praleisti kainų ir įstaigų palyginimus.

## Buitinės gamtinės dujos

Skaičiuojant pagal mėnesio sąskaitą, PVM išskiriamas iš visos sumos. Prieš nustatant dujų kiekį atimamas pastovus mokestis. Kiekis perskaičiuojamas į MWh ir naudojamas tik akcizui. Rankiniu būdu įvestas kiekis turi pirmenybę. Jei įvedamas vien kiekis, į sąskaitą įtraukiama ir pastovioji dalis.

Keičiant tarifus, patikrink `gasPlans` ir `mwhPerCube` faile `docs/purchases.js`, šaltinius, galiojimo laikotarpį ir pavyzdį skiltyje `#duju-metodika`. Dabartinis variantas remiasi VERT skelbiamų [2026 m. I pusmečio](https://www.vert.lt/dujos/Puslapiai/duju-kainos/UAB-Ignitis-iki-2026-m-birzelio-30-d.aspx) ir [II pusmečio](https://www.vert.lt/dujos/Puslapiai/UAB-Ignitis-iki-2026-gruodzio-31-d.aspx) tarifų vidurkiu ir [„Ignitis“ apytiksliu perskaičiavimu](https://ignitis.lt/verslui/duk/dujos).

## Dalijimasis rezultatais

- „Skaičiuokle“ atveria bendrą skaičiuoklę. Tokia nuoroda neturi asmeninių duomenų.
- „Suvestine“ rodo metų sumą, dienos vidurkį ir sumas pagal grupes. Kai įskaičiuota darbdavio įmoka, tai pažymėta ir paveiksle. Detalų tekstą galima išskleisti atskirai.
- „Krepšeliu“ rodo metų sumą, krepšelio vertę, likutį ir iki trijų prekių. Atvėrus nuorodą, matomas visas sąrašas. Paveiksle savo įrašytos prekės rodomos bendru pavadinimu, jų tikrieji pavadinimai įeina į nuorodą. Jei užkoduoto krepšelio dalis ilgesnė nei 1 800 ženklų, vietoje socialinio tinklo kortelės galima išsaugoti visą krepšelį arba jo tekstą.
- Suvestinės ir krepšelio peržiūra skaičiuoklėje kuriama naršyklėje. Atvėrus ar persiuntus nuorodą, joje esantys skaičiai pasiekiami kortelės svetainei ir visiems, turintiems nuorodą. Iš sumų galima apytiksliai spręsti apie pajamas.

## [Dalijimasis viena preke](https://vitalijussersniovas.github.io/mokesciai/#po-viena)

Skiltyje „Ką galėjau įsigyti?“ pirmiausia matomas prekių sąrašas. Kiekviena kortelė rodo atskirą pasirinkimą už visą metinę sumą. Krepšelyje sudedame visų pasirinktų prekių kainas. Paspausk prekės kortelę, jos nuotrauką krepšelyje arba prekę išsamioje ataskaitoje. Galėsi nukopijuoti nuorodą, dalytis ja socialiniuose tinkluose arba atsisiųsti paveikslą. Krepšelio kiekiai nepasikeis.

[„MacBook Air“ kortelės pavyzdys](https://mokesciu-kortele.artfulhippo5.chatgpt.site/2026/d/laptop/1789922) rodo, kiek kompiuterių būtų galima įsigyti už 17 899,22 €. Mygtukas „Apskaičiuoti savo mokesčius“ atvers skaičiuoklę. Įrašęs savo pajamas, gavėjas pirmiausia matys pasirinktą prekę ir galės ją palyginti su kitomis.

Peržiūra skaičiuoklėje veikia vietoje. Kiekvienas, turintis nuorodą, gali matyti sumą, įtrauktų mokesčių rūšį, prekės pavadinimą, kiekį ir vieneto kainą. Į nuorodą neįtraukiamas atlyginimas ar pirkinių sąrašas. Nuorodos puslapį ir 1 200 × 630 taškų „Open Graph“ paveikslą generuoja vieša „Mokesčių kortelė“. Ji pagal adresą perskaičiuoja kiekį ir nekaupia lankytojų rezultatų duomenų bazėje.

Adreso dalys yra metai, mokesčių grupė, prekės kodas, metinė suma centais ir degalams taikoma vieneto kaina šimtosiomis cento dalimis. Prie adreso pridėjus `.png` atveriamas paveikslas. Keičiant kainas ar nuotraukas, `docs/comparison.js` ir kortelės katalogą reikia atnaujinti kartu. Kad jau išsiųstos nuorodos nesikeistų, naujam katalogui naudok atskirą adreso versiją.

## [Virtualus pirkinių krepšelis](https://vitalijussersniovas.github.io/mokesciai/#krepselis)

Po prekių sąrašu skaičiuoklėje ir išsamioje ataskaitoje gali susikurti savo krepšelį už visą metinę mokesčių sumą. Iš pradžių jis tuščias. Grįžus prie pradėto krepšelio tavo pasirinkimai lieka. Ataskaitos nuoroda perkelia metines mokesčių ir įmokų sumas, skaičiavimo būdą ir degalų kainas. Atlyginimas ir įvestų pirkinių sąrašas į ją nepatenka. Krepšelyje dyzeliną ir benziną galima įrašyti 0,1 litro tikslumu. Paspaudus „Sudėk automatiškai“ skaičiuoklė pasiūlo iki penkių pirkinių. Darbdavio dalis įskaičiuojama vieną kartą, jei žinoma. Pasiūlymas keičiasi pagal biudžetą, degalų kainą ir pasirinktą temą. Temos ir kiekiai yra faile `docs/basket.js`. Pavyzdžiai iliustruoja perkamąją galią. Kataloge yra 47 prekių ir paslaugų palyginimai. Dalis jų remiasi konkrečiais pasiūlymais ar pavyzdiniais skaičiavimais. Tarkime, maisto rinkinys apima šešis produktus 52 savaitėms, o šildymo sezono įvertis remiasi šešiomis vienodo dydžio sąskaitomis. Kainų šaltiniai ir prielaidos nurodyti metodikoje.

Pasirinkus „Keisti krepšelį“ ir pakeitus kiekį ar pridėjus savo pirkinį, skaičiuoklė išsaugo pasirinktus kiekius, kol atvertas puslapis. Jei suma sumažėja, mygtukas „Pritaikyti kiekius prie sumos“ sumažina kiekius laikydamasis prekių eilės. Jei vieneto kaina turi daugiau nei du skaitmenis po kablelio, iki cento apvaliname eilutės sumą. Kontroliniame pavyzdyje pirmas derinys kainuoja 8 551,06 €, likutis 1,54 €.

Dalijantis matomi visi pirkiniai su kiekiais ir kainomis, įskaitant lankytojo įrašytus pavadinimus. Iki 35 pirkinių rodome viename paveikslėlyje. Galima pasirinkti ir 1 080 × 1 350 taškų korteles, kiekvienoje iki penkių pirkinių. Visos prekės pasiekiamos per nuorodą. Jei jos visos turi būti matomos pačiame įraše, galima pridėti atsisiųstus paveikslus.

Papildomuose krepšelio įrankiuose esančios nuorodos ir anksčiau sukurtos nuorodos atveria `docs/krepselis.html`. Nuorodos dalyje po „#“ įrašomi rodomi duomenys. Jie vieši visiems, turintiems nuorodą. Ilgoms nuorodoms taikoma 100 eilučių ir 10 500 baitų riba. Ją viršijus lieka paveikslėliai ir tekstas. Galima rinktis tik skaičiuoklės nuorodą arba įrašą be nuorodos. Krepšelio peržiūros puslapyje nėra analitikos.

Peržiūros ir nuorodos gavėjo puslapio apačioje veikia dvi nuorodos. Viena veda į skaičiuoklę, kita į [Vitalijaus Šeršniovo puslapį](https://www.facebook.com/pagalbautenoje/). Atsisiųstame PNG apačioje išlieka matomas adresas. Kad nuorodas būtų galima atidaryti iš įrašo, pridėk paruoštą tekstą su nuorodomis.

## Palaikymas

Naudok Node.js 20 arba naujesnę versiją. Priklausomybių diegti nereikia. Paleisk `node --test`. Vietinei peržiūrai tinka `python3 -m http.server 8080 --directory docs`.

### Degalų vidurkiai

2026 m. skaičiavimams ir krepšeliui naudojamas atskiras rinkinys `annualFuel2026` faile `docs/tax-model.js`. Benzinui ir dyzelinui taikome [LEA sausio–lapkričio vidurkius](https://www.ena.lt/uploads/2026-EDAC/2026-12-LEA_METU_APZVALGA_20261207.pdf#page=21), SND – [tų pačių 11 mėnesių kainų vidurkį](https://akcijos.lt/kuro-kainos/statistika?kuras=dujos-snd). Dyzelinui taikome 304 dienas po 0,5536 €/l ir 61 dieną po 0,5036 €/l. SND perskaičiuojame pagal 0,53 kg/l tankį. Paskelbus visų metų vidurkius atnaujink kainas, laikotarpį, šaltinius, metodiką ir testus kartu. Savaitinis atnaujinimas šių kainų nekeičia.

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

### 2026 m. mokesčiai ir 2027 m. planas

Pajamoms, socialinio draudimo įmokoms, PVM ir akcizams taikomi `calculationYear` nurodyti metai. Paskirstymui naudojami `currentBudget.year` nurodyti metai. Asmeninės VSD sumos skaidomos pagal 2026 m. įmokų tarifus, o bendri VSDF ir PSDF palyginimai remiasi 2027 m. planu. 2027 m. lengvata už vaikus 2026 m. pajamoms netaikoma.

[Seimas biudžetą priėmė gruodžio 22 d.](https://finmin.lrv.lt/lt/naujienos/seimas-patvirtino-2027-2029-m-valstybes-biudzeta-JIvT/). Skaičiuoklėje `status: "approved"` žymi priėmimą, o `allocation: "estimated"` – mūsų apytikslį 2027 m. paskirstymą. 15 sričių [patobulinto projekto 3 priede](https://lrv.lt/media/viesa/saugykla/2026/11/-KSHiWNDAzk.pdf#page=19) sudaro 27 945 230 tūkst. €. Pridėta 35 100 ir 8 500 tūkst. € pagal priėmimo dieną paskelbtus pakeitimus. 27 988 830 tūkst. € yra modelio kontrolinė suma. Savivaldybių proporcijas skaičiuojame pagal [2027 m. stulpelį](https://finmin.lrv.lt/public/canonical/1797848500/28463/2026-12-21_%2Bsaviv_pagal_funkcijas.pdf). Įstaigų palyginimams naudojami 3 priedo dydžiai ir atskirai pažymėti policijos, ugniagesių ir BPC įverčiai.

Kai bus paskelbtos galutinės finansavimo lentelės pagal funkcijas, pakeiskite įverčius, sumų patikras, šaltinius bei tekstą `#biudzeto-grupavimas`. Patikrinkite PSDF paskirstymą, individualius institucijų asignavimus ir VERT tarifus.

### Patikra ir publikavimas

1. Paleisk `node --test`. Patikrink, kad 1 100 € į rankas, 500 € įprastų išlaidų ir 100 € dyzelinui po 2 €/l per mėnesį duoda 8 552,60 € per metus pagal 2026 m. taisykles su įprasta darbdavio įmoka. Iš jų 4 335,85 € paskirstoma sritims, 3 865,87 € tenka darbuotojo draudimui, o 350,88 € sumoka darbdavys. Prekių ir paslaugų metinė kaina 7 200,00 €, be mokesčių 5 623,27 €, skirtumas 1 576,73 €.
2. Patikrink telefono ir kompiuterio išdėstymą, klaidų žymas, ataskaitą ir dalijimąsi. Pakeitęs failus atnaujink susijusių nuorodų versijas `docs/index.html`.
3. Patikrintus pakeitimus skelbk saugyklos `VitalijusSersniovas/mokesciai` šakoje `main`. „GitHub Pages“ šaltinis yra `/docs`. [Patikrink publikavimo būseną](https://github.com/VitalijusSersniovas/mokesciai/actions) ir atidaryk viešą adresą.

### Privati lankomumo statistika

[„Cloudflare“ valdymo skydelyje](https://dash.cloudflare.com/) atverk „Web Analytics“, pasirink `vitalijussersniovas.github.io` ir filtruok puslapio kelią `/mokesciai/`. Skirk apsilankymus ir puslapio peržiūras. Tai nėra unikalių asmenų arba sėkmingų skaičiavimų skaičius. Patikrink, ar rodomos naujos peržiūros. [Statistikos dokumentacija](https://developers.cloudflare.com/web-analytics/).

Puslapyje palikta viena „Cloudflare Web Analytics“ žyma. Skaičiuoklė nesiunčia atlyginimo ar pirkinių laukų analitikai. Dalijantis suvestine, prekės kortele, krepšelio nuoroda ar paveikslėliu gavėjas matys juose nurodytas sumas. Atlyginimas ir įvestos sąskaitos į krepšelio nuorodą nepatenka.
