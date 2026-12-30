import type { Rng } from "../rng";
import type { CityId } from "../types";

/**
 * The people of the game. Everybody gets a name that fits the city: most people were born there, some came from far,
 * as in every large city. All names are made up from first names and surnames that are common there.
 */

/** Where people come from who don't live in one of the ten cities. */
type FarId = "dutch" | "greek" | "thai" | "german" | "nordic" | "turkish" | "latin" | "czech" | "polish" | "italian" | "korean" | "singapore" | "african" | "irish";
export type Home = CityId | FarId;

const HOMES: Record<Home, [men: string, women: string, last: string]> = {
  lisbon: [
    "João Tiago Rui Duarte Gonçalo Miguel Nuno Afonso Rodrigo Henrique Vasco Bernardo Filipe André Diogo Simão Martim Salvador Lourenço Francisco Pedro Hugo Jorge Paulo Manuel Luís Tomás Xavier Artur Eduardo Baltazar Telmo",
    "Inês Beatriz Leonor Matilde Carolina Mariana Joana Catarina Margarida Rita Sofia Madalena Francisca Teresa Marta Ana Filipa Luísa Helena Raquel Diana Lara Graça Patrícia Constança Benedita Clara Marisa Sílvia Vitória",
    "Antunes,Azevedo,Barbosa,Barros,Batista,Borges,Branco,Brito,Cardoso,Carvalho,Coelho,Correia,Cunha,Dias,Esteves,Faria,Ferreira,Figueiredo,Freitas,Gaspar,Guerreiro,Leal,Leitão,Lopes,Machado,Magalhães,Marques,Matos,Monteiro,Moreira,Mota,Moura,Neves,Nogueira,Nunes,Pacheco,Paiva,Pinheiro,Pires,Queiroz,Reis,Ribeiro,Rocha,Salgado,Serrano,Silveira,Teixeira,Vaz,Vieira,Simões,Seixas,Valente",
  ],
  madrid: [
    "Álvaro Bruno Pablo Adrián Diego Iker Marcos Gonzalo Rubén Íñigo Jaime Rodrigo Ignacio Mateo Nicolás Raúl Óscar Víctor Andrés Joaquín Emilio Hugo Martín Lorenzo Jorge Guillermo Celso Fermín Tomás Aitor Ramón Saúl",
    "Lucía Carmen Paula Marta Alba Sara Irene Laura Nuria Rocío Elena Cristina Bárbara Inés Pilar Marina Silvia Raquel Andrea Natalia Julia Noelia Beatriz Ainhoa Candela Triana Lola Teresa Victoria Jimena",
    "Aguilar,Arroyo,Benítez,Blanco,Cabrera,Campos,Cano,Carrasco,Castaño,Crespo,Delgado,Díaz,Domínguez,Duque,Escudero,Fuentes,Gallego,García,Garrido,Gil,Herrero,Hidalgo,Ibáñez,León,Lozano,Marín,Medina,Méndez,Montes,Muñoz,Navarro,Nieto,Olmedo,Pardo,Pascual,Peña,Prieto,Rivas,Robles,Román,Rubio,Salas,Sanz,Serrano,Suárez,Toledano,Vargas,Vega,Velasco,Vidal,Zamorano,Quesada",
  ],
  brussels: [
    "Thibault Maxime Warre Pieter Arnaud Lander Jef Bram Guillaume Quentin Senne Karel Olivier Cédric Stijn Kobe Loïc Benoît Jeroen Robbe Matthijs Tuur Xavier Geert Grégory Mehdi Yassine Lieven Bavo Gilles Wannes Ilias Dirk Seppe",
    "Lotte Éline Camille Marieke Fien Charlotte Aurélie Heleen Justine Lore Manon Griet Delphine Sofie Noémie Elke Laurence Femke Amélie Jana Céline Anke Margaux Tine Salma Nele Françoise Mieke Ophélie Nora Yasmina Katrien",
    "Aerts,Baert,Bogaerts,Bossuyt,Callens,Claes,Claeys,Collard,Cools,Coppens,De Backer,De Clercq,De Graef,De Meyer,De Smet,De Vos,Delvaux,Denis,Desmet,Dewulf,D'Hooge,Dubois,Dumont,El Amrani,Evrard,Geerts,Gérard,Goossens,Hendrickx,Hermans,Jacobs,Janssens,Lambert,Lambrecht,Lejeune,Lemmens,Leroy,Maes,Martens,Mertens,Michiels,Moens,Nijs,Pauwels,Peeters,Piron,Renard,Segers,Servais,Simons,Smets,Stevens,Thys,Van Acker,Van den Broeck,Van Hoof,Verbeke,Verhaegen,Verhoeven,Verlinden,Vermeulen,Wauters,Willems,Wouters,Benali",
  ],
  paris: [
    "Antoine Baptiste Clément Étienne Julien Loris Mathieu Romain Théo Nicolas Rémi Adrien Bastien Fabien Gaspard Hugo Jérôme Laurent Marceau Octave Pascal Raphaël Sylvain Tristan Valentin Yann Karim Mamadou Idriss Cyril Damien Franck",
    "Chloé Léa Manon Juliette Mathilde Pauline Solène Agathe Margot Clémence Anaïs Élodie Capucine Océane Louise Hélène Sandrine Véronique Adèle Romane Inès Fatou Aïcha Nathalie Victoire Marion Lucie Estelle Gabrielle Colette",
    "Aubert,Barbier,Bernard,Bertrand,Besson,Blanchard,Bonnet,Boucher,Brunet,Carpentier,Chevalier,Colin,Cordier,Da Silva,Delorme,Diallo,Duval,Fabre,Faure,Fleury,Fontaine,Fournier,Garnier,Gauthier,Girard,Guérin,Haddad,Jacquet,Joubert,Lacroix,Lambert,Langlois,Lefebvre,Legrand,Lemaire,Lemoine,Marchand,Malet,Masson,Mercier,Meunier,Moreau,Morel,Nicaise,Nguyen,Paquet,Perrin,Picard,Poirier,Renaud,Rivière,Rousseau,Roussel,Sissoko,Vasseur,Vidal",
  ],
  london: [
    "Oliver George Harry Jack Alfie Callum Edward Freddie Rory Toby Simon Graham Nigel Dominic Ethan Kwame Kamran Rajesh Tunde Declan Angus Rhys Barnaby Jasper Theodore Marcus Kieran Duncan Ravi Femi Gareth Lewis",
    "Charlotte Emily Poppy Imogen Harriet Freya Eleanor Georgia Beatrice Daisy Phoebe Isla Priya Amina Zadie Ngozi Fiona Gemma Tamsin Rosie Florence Matilda Bronwen Meera Hazel Philippa Jemima Abigail Ayesha Kerry",
    "Ahmed,Ashworth,Atkins,Bailey,Barker,Begum,Bennett,Blackwell,Bowen,Bradshaw,Chambers,Clarke,Ellis,Fairclough,Fletcher,Foster,Gallagher,Gill,Goddard,Griffiths,Hale,Hargreaves,Hartley,Hughes,Hussain,Kaur,Knight,Lawson,Marsh,Mehta,Mensah,Moss,Murray,Naylor,Okafor,Osei,Palmer,Parsons,Patel,Pearce,Perkins,Quigley,Reid,Rowe,Saunders,Shah,Sharp,Sinclair,Stokes,Sutton,Thornton,Turner,Underhill,Wainwright,Webb,Whitaker,Wilkes,Yeboah",
  ],
  dubai: [
    "Ahmed Khaled Omar Rashid Saeed Hamad Faisal Yousef Tariq Majid Jassim Ibrahim Karim Nasser Bilal Arjun Rohan Vikram Sanjay Imran Usman Hassan Ramon Paolo Sami Adel Walid Fahad Nikhil Anil Ziad Marwan",
    "Fatima Aisha Maha Noura Latifa Hessa Shamma Layla Reem Dana Salma Huda Amal Yasmin Rania Priya Anika Divya Nisha Sana Zainab Hina Maricel Angelica Lina Farah Dalia Mona Kavita Nadine",
    "Al Balushi,Al Falasi,Al Hashimi,Al Hosani,Al Kaabi,Al Ketbi,Al Marri,Al Mazrouei,Al Muhairi,Al Nuaimi,Al Rumaithi,Al Shamsi,Al Suwaidi,Al Zaabi,Abbas,Ahmadi,Akhtar,Aziz,Bautista,Chaudhry,Darwish,Dela Rosa,Desai,El Sayed,Farooq,Fernandes,Ghanem,Habib,Haddad,Hamdan,Iqbal,Iyer,Joshi,Khoury,Kulkarni,Malik,Mansour,Mathew,Menon,Mirza,Nair,Naqvi,Pillai,Qureshi,Rahman,Raman,Reyes,Saab,Saleh,Santos,Sharma,Siddiqui,Varghese",
  ],
  osaka: [
    "Haruto Sota Yuto Ren Kaito Daichi Takumi Kenji Hiroshi Satoshi Kazuki Ryota Shota Naoki Makoto Tetsuya Yusuke Akira Shinji Takeshi Kenta Hayato Masaru Koji Jun Tsubasa Minoru Osamu Riku Shun Tadashi Isamu",
    "Yui Hina Sakura Aoi Rin Miyu Haruka Ayaka Nanami Misaki Kaori Yuki Emi Naoko Keiko Tomoko Chihiro Mai Asuka Honoka Akemi Reiko Saki Mio Kana Natsuki Etsuko Ayumi Chiyo Riko",
    "Aoki,Arai,Doi,Endo,Fujii,Fujita,Fukuda,Goto,Hara,Harada,Hasegawa,Hashimoto,Hayashi,Hirano,Iida,Ikeda,Imai,Inoue,Ishida,Ishii,Ito,Kato,Kimura,Kinoshita,Kobayashi,Kojima,Kondo,Kubo,Matsuda,Matsumoto,Miura,Mori,Morita,Nakagawa,Nakajima,Nakamura,Nakano,Nishida,Nishimura,Noguchi,Nomura,Ogawa,Okamoto,Saito,Sakai,Sasaki,Shimada,Shimizu,Sugiyama,Suzuki,Takada,Takagi,Takahashi,Tanaka,Taniguchi,Ueda,Uchida,Wada,Watanabe,Yamada,Yamaguchi,Yamamoto,Yoshida",
  ],
  sydney: [
    "Lachlan Cooper Jack Angus Flynn Hamish Riley Mitchell Bryce Darcy Heath Jarrah Nate Brodie Declan Rohan Toby Archie Wei Minh Dimitri Nick Travis Blake Kane Zane Ashton Lincoln Fraser Joel Raj Tom",
    "Matilda Isla Chloe Sienna Georgia Tahlia Kirra Bronte Indiana Zara Jasmine Amelia Olivia Evie Maddison Kylie Sheridan Holly Lauren Linh Mei Anastasia Tegan Billie Ebony Savannah Skye Freya Paige Caitlin",
    "Baxter,Beaumont,Brennan,Burke,Byrne,Callaghan,Cameron,Carmody,Chen,Connolly,Crawford,Dalton,Dimitriou,Doyle,Drummond,Fitzgerald,Fraser,Gibson,Hayes,Henderson,Hogan,Hughes,Jennings,Kelly,Kerr,Lawler,Li,Mackenzie,Marshall,McAllister,McCarthy,Morrison,Mulligan,Murphy,Newton,Ng,Nguyen,O'Brien,Papadopoulos,Parker,Pham,Quinn,Reynolds,Robertson,Singh,Stewart,Sullivan,Thornbury,Tran,Walsh,Wang,Watkins,Whitlock,Wong,Zhang",
  ],
  new_york: [
    "Michael Anthony Brandon Tyler Jamal Ray Frank Joey Marcus Andre Kevin Ryan Sean Nathan Eli Isaac Aaron Darnell Carlos Hector Derek Patrick Dominic Gregory Zachary Malcolm Terrence Walter Jesse Victor Leonard Scott",
    "Jennifer Ashley Brianna Nicole Danielle Tiffany Keisha Vanessa Samantha Rachel Naomi Gina Angela Monica Megan Courtney Latoya Yolanda Rebecca Hannah Denise Gloria Brooke Maya Jasmine Allison Carmen Stephanie Diane Kimberly",
    "Abrams,Alvarez,Baker,Banks,Bishop,Brooks,Burke,Capelli,Chang,Coleman,Colon,Cooper,D'Angelo,Davenport,DeLuca,Dixon,Donovan,Esposito,Feldman,Ferraro,Fitzsimmons,Flores,Foster,Friedman,Goldberg,Gordon,Grant,Harris,Henderson,Jenkins,Kaplan,Katz,Kim,Kowalski,Lewis,Lombardo,Marino,Mitchell,Moretti,Murphy,Ortiz,Park,Perez,Ramirez,Reilly,Rivera,Robinson,Rosen,Ruggiero,Santiago,Schwartz,Shapiro,Simmons,Sullivan,Thompson,Torres,Vega,Whitfield,Wong,Wright",
  ],
  los_angeles: [
    "Carlos Mateo Diego Tyler Chase Austin Logan Hunter Ethan Wyatt Ruben Miguel Angel Trevor Dylan Kai Brian Daniel Andrew Isaiah Emilio Rafael Cody Wesley Bradley Grant Elijah Julian Ramiro Colton Dustin Shane",
    "Madison Sierra Savannah Brooklyn Kayla Alexis Gabriela Marisol Daniela Valeria Harper Autumn Destiny Jade Cheyenne Aaliyah Hailey Ximena Camila Mia Grace Paige Summer Ruby Esperanza Jocelyn Tessa Zoe Yesenia Skylar",
    "Acosta,Aguirre,Alvarado,Anderson,Arellano,Avila,Barrera,Bell,Brown,Castillo,Cuellar,Chavez,Chen,Choi,Contreras,Davis,Delgado,Edwards,Espinoza,Evans,Garcia,Gonzalez,Griggs,Gutierrez,Hall,Hernandez,Hobbs,Howard,Juarez,Kang,Kim,Kwon,Lam,Lopez,Martinez,Mendoza,Miller,Montoya,Morales,Navarro,Nelson,Nguyen,Ochoa,Pacheco,Padilla,Palmer,Peterson,Price,Ramos,Reed,Reyes,Rios,Roberts,Rojas,Salazar,Sanchez,Sandoval,Soto,Taylor,Valdez,Vasquez,Villanueva,Watson,White,Yoon,Yates,Zamora",
  ],
  dutch: [
    "Joost Sander Daan Thijs Bas Ruben Jelle Maarten Willem Koen Floris Sem", "Sanne Anouk Femke Lieke Maaike Roos Iris Fleur Marloes Saskia Esmée Jet",
    "Bakker,Visser,Smit,De Boer,Mulder,Van Dijk,Hoekstra,Kuipers,Postma,Dekker,Brouwer,De Wit,Dijkstra,Van den Berg,Verschoor,Schouten,Van Leeuwen,Timmer,Prins,Hendriks",
  ],
  greek: [
    "Nikos Giorgos Dimitris Kostas Yannis Stavros Petros Alexandros Vangelis Spyros Thanos Christos", "Eleni Maria Katerina Sofia Ioanna Despina Zoi Anna Danae Melina Thalia Irini",
    "Georgiou,Dimou,Economou,Antoniou,Christou,Andreou,Papadimitriou,Ioannou,Vasiliou,Nikolaou,Stavrou,Kyriakou,Konstantinou,Athanasiou,Theodorou,Alexandrou,Zachariou",
  ],
  thai: [
    "Somchai Anan Prasert Niran Kittisak Chai Arthit Tanawat Wichai Pravat Sakda Nattapong", "Siriporn Malee Kanya Ploy Suda Naree Anong Achara Pim Dao Ratana Lamai",
    "Srisai,Chaiyasit,Wongsakul,Suwan,Boonmee,Saetang,Phanit,Jaidee,Khamsing,Sukjai,Charoen,Prasertsri,Somboon,Intarat,Kaewmala,Ruangrit,Panyarat,Duangjai",
  ],
  german: [
    "Lukas Felix Jonas Maximilian Moritz Johannes Stefan Tobias Florian Sebastian Konrad Emil Jürgen", "Hannah Lena Greta Katharina Anneliese Johanna Clara Leonie Svenja Birgit Heike Frieda",
    "Becker,Bauer,Brandt,Engel,Fischer,Hoffmann,Keller,Krause,Lang,Lehmann,Neumann,Richter,Schäfer,Schneider,Schröder,Schubert,Schwarz,Vogel,Vogt,Weber,Winkler,Zimmermann,Ziegler,Seidel",
  ],
  nordic: [
    "Anders Lars Jeppe Erik Søren Magnus Oskar Nils Halvor Axel Rasmus Gustav", "Ingrid Freja Alma Linnea Maja Signe Karin Sigrid Ebba Kirsten Tove Elsa",
    "Andersen,Berg,Dahl,Eriksson,Hansen,Holm,Jensen,Johansson,Kjær,Larsen,Lindgren,Lindqvist,Lund,Madsen,Nilsson,Nygaard,Olsen,Persson,Rasmussen,Sandberg,Sørensen,Thomsen,Wallin,Öberg",
  ],
  turkish: [
    "Emre Mehmet Onur Kerem Murat Ozan Selim Tolga Volkan Barış Cem Levent", "Elif Aylin Zeynep Defne Ece Selin Meryem Derya Leyla Ebru İpek Nazlı",
    "Aydın,Demir,Kaya,Yılmaz,Şahin,Çelik,Arslan,Doğan,Kılıç,Aslan,Polat,Özkan,Öztürk,Erdem,Yıldız,Acar,Güneş,Tekin,Bulut,Karaca,Uysal",
  ],
  latin: [
    "Alejandro Santiago Emiliano Gael Fernando Ricardo Esteban Ignacio Facundo Joaquín Leandro Martín", "Valentina Renata Ximena Guadalupe Lucero Florencia Camila Agustina Julieta Fernanda Regina Paloma",
    "Aguirre,Benítez,Bustos,Castro,Domínguez,Escalante,Ferreyra,Galván,Guerrero,Luna,Maldonado,Medrano,Ojeda,Paredes,Peralta,Quiroga,Rivera,Rosales,Sosa,Toledo,Villalobos,Zabala,Zúñiga",
  ],
  czech: [
    "Jakub Tomáš Petr Ondřej Vojtěch Marek Pavel Filip Lukáš Václav David Radek", "Tereza Eliška Kateřina Markéta Lucie Veronika Petra Zuzana Adéla Barbora Alena Jitka",
    "Krejčí,Kočí,Jirků,Janů,Petrů,Martinů,Dolejší,Hořejší,Matějů,Pavlů,Hrubý",
  ],
  polish: [
    "Tomasz Piotr Marek Krzysztof Paweł Jakub Mateusz Wojciech Kacper Andrzej Szymon Bartosz", "Agnieszka Katarzyna Magda Zofia Hanna Ewa Maja Joanna Kinga Dorota Beata Iwona",
    "Nowak,Wójcik,Kowalczyk,Woźniak,Mazur,Krawczyk,Kaczmarek,Zając,Król,Wróbel,Stępień,Adamczyk,Pawlak,Sikora,Baran,Szewczyk,Pietrzak,Marciniak,Bąk,Michalak,Kubiak,Kołodziej",
  ],
  italian: [
    "Matteo Luca Lorenzo Alessandro Davide Riccardo Stefano Giacomo Filippo Enzo Fabio Dario", "Giulia Chiara Martina Francesca Elisa Bianca Silvia Alessia Ginevra Paola Serena Livia",
    "Barbieri,Bellini,Benedetti,Bianchi,Caruso,Colombo,Conti,Costa,De Santis,Esposito,Fabbri,Farina,Fontana,Gallo,Gentile,Greco,Leone,Lombardi,Marchetti,Moretti,Rizzo,Sala,Santoro,Vitale",
  ],
  korean: [
    "Min-jun Si-woo Ji-ho Hyun-woo Sung-min Jae-won Dong-hyun Tae-yang Woo-jin Joon Sang-hoon Yong", "Seo-yeon Ji-woo Min-seo Ha-eun Soo-jin Eun-ji Hye-jin Na-rae Da-hye So-hee Mi-kyung Bo-ra",
    "Kim,Lee,Park,Choi,Jung,Kang,Cho,Yoon,Jang,Lim,Han,Oh,Seo,Shin,Kwon,Hwang,Ahn,Song,Yoo,Hong,Moon,Bae,Baek,Nam",
  ],
  singapore: [
    "Wei-Ming Jun-Hao Boon Kai Zhi-Hao Darren Hafiz Arvind Desmond Kelvin Adrian Faizal", "Mei-Ling Hui-Min Xin-Yi Siti Nurul Shanti Li-Ying Priscilla Deepa Jia-Hui Cheryl Aisyah",
    "Tan,Lim,Ng,Ong,Wong,Goh,Chua,Chan,Koh,Teo,Ang,Yeo,Tay,Ho,Low,Sim,Chong,Toh,Seah,Rahman,Pillai,Ismail,Nair",
  ],
  african: [
    "Kwame Chidi Tunde Sipho Thabo Emeka Kofi Juma Babajide Lwazi Themba Pieter", "Amara Ngozi Zanele Wanjiru Adaeze Thandi Nomvula Abena Folake Lerato Akinyi Ayanda",
    "Okafor,Mensah,Dlamini,Nkosi,Adeyemi,Boateng,Kamau,Okonkwo,Botha,Asante,Eze,Mokoena,Van Wyk,Otieno,Balogun,Khumalo,Ndlovu,Owusu,Mwangi,Nwosu,Molefe,Osei,Afolabi",
  ],
  irish: [
    "Conor Cian Oisín Eoin Fergal Ronan Cathal Brendan Donal Padraig Niall Finn", "Aoife Niamh Siobhán Orla Ciara Sinéad Gráinne Róisín Maeve Deirdre Bríd Saoirse",
    "Byrne,Walsh,O'Sullivan,Doyle,McCarthy,Gallagher,Doherty,Lynch,Nolan,Brennan,Burke,Kavanagh,Maguire,Cullen,Foley,Healy,Moran,Sheehan,Tierney,Whelan,Farrell,Quinn",
  ],
};
const HOME_IDS = Object.keys(HOMES) as Home[];
const LISTS = Object.fromEntries(HOME_IDS.map((h) => { const [m, w, l] = HOMES[h], men = m.split(" "), women = w.split(" "); return [h, { men, both: women.flatMap((x, i) => (men[i] ? [x, men[i]!] : [x])).concat(men.slice(women.length)), last: l.split(",") }]; })) as Record<Home, { men: string[]; both: string[]; last: string[] }>;
/** First names of men, for the faces: some of them have a beard. */
export const MEN: ReadonlySet<string> = new Set(HOME_IDS.flatMap((h) => LISTS[h].men));

/** The part of the people in a city who came from somewhere else. */
const AWAY: Partial<Record<Home, number>> = { osaka: 0.05, brussels: 0.2, london: 0.2, dubai: 0.12 };
export interface NameHow { /** The part who come from elsewhere, instead of what is usual in the city. */ away?: number; /** A team of men. */ men?: boolean; /** People on the same short list: nobody shares a first name or a surname with them. */ apart?: Iterable<string> }

function nameAt(a: number, b: number, home: Home, how: NameHow, taken: ReadonlySet<string>): string {
  const away = how.away ?? AWAY[home] ?? 0.14, far = a < away, x = far ? (a / away) * HOME_IDS.length : 0;
  const L = LISTS[far ? HOME_IDS[Math.floor(x)]! : home], first = how.men ? L.men : L.both, i = Math.floor((far ? x % 1 : (a - away) / (1 - away)) * first.length), j = Math.floor(b * L.last.length);
  const words = new Set([...(how.apart ?? [])].flatMap((n) => { const at = n.indexOf(" "); return [n.slice(0, at), n.slice(at + 1)]; }));
  let some = "";
  for (let k = 0; k < 40; k++) {
    const f = first[(i + k * 5) % first.length]!, l = L.last[(j + k * 7) % L.last.length]!, n = `${f} ${l}`;
    if (taken.has(n)) continue;
    some ||= n;
    if (!words.has(f) && !words.has(l)) return n;
  }
  return some || `${first[i]} ${L.last[j]}`;
}
const setOf = (x: Iterable<string>): ReadonlySet<string> => (x instanceof Set ? x : new Set(x));
/** A new person. Always two draws. */
export function personName(rng: Rng, home: Home, taken: Iterable<string> = [], how: NameHow = {}): string { const a = rng.next(), b = rng.next(); return nameAt(a, b, home, how, setOf(taken)); }
/** The same with the two draws made before. */
export const nameFromTwo = (a: number, b: number, home: Home, taken: Iterable<string> = [], how: NameHow = {}): string => nameAt(a, b, home, how, setOf(taken));
/** The same from one number between 0 and 1: for people who were a single draw, or none. */
export const nameFrom = (u: number, home: Home, taken: Iterable<string> = [], how: NameHow = {}): string => nameAt(u, (u * 7919.31) % 1, home, how, setOf(taken));
/** Always the same person for the same words. */
export function nameFor(key: string, home: Home, taken: Iterable<string> = [], how: NameHow = {}): string {
  let h = 2166136261;
  for (const c of key) h = Math.imul(h ^ c.codePointAt(0)!, 16777619) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 2246822519) >>> 0;
  return nameFrom(((h ^ (h >>> 13)) >>> 0) / 4294967296, home, taken, how);
}
/** Who comes to work at a head office, a lab or a board comes from everywhere: half from the city itself. */
export const WORLD: NameHow = { away: 0.5 };
