import type { CityId } from "../types";

/**
 * The world of sport: competitions, the teams in them, and the clubs you can own. Teams are named after their city and their colours, so
 * everybody feels who is meant. Names, badges and competitions are our own: no real club or league is copied.
 */
export type SportId = "football" | "basketball" | "gridiron" | "baseball" | "rugby" | "cricket" | "aussie";
/** How a shirt and a badge are filled: plain, stripes, hoops, two halves, a sash, squares, a band in the middle, or a chest. */
export type Pattern = "plain" | "stripes" | "hoops" | "halves" | "sash" | "squares" | "band" | "chest";
export interface Kit { a: string; b: string; pattern: Pattern }
export interface Team { name: string; kit: Kit; /** Better or worse than a normal team of the competition. */ plus: number; /** Plays in the second half of the competition: the West. */ west?: boolean }
export type Region = "europe" | "asia";
export interface League {
  id: string; name: string; /** What a normal club takes in a year, in millions of dollars. */ money: number;
  /** A normal team here has this rating, on one scale for the whole world. */ norm: number;
  teams: readonly Team[]; /** Teams in the competition, with the clubs you can own. */ n: number;
  /** The national cup, and how many clubs go on to the first and the second cup between countries: as in real life more from a strong country. */ cup?: string; region?: Region; spots?: readonly [number, number];
  /** First, second or third division, and how many go down (and come up in their place). */ div?: 1 | 2 | 3; down?: number;
  /** Matches of one team before the play-offs. */ games?: number;
  /** A big competition has a table for the East and one for the West, and their winners meet in the final. */ halves?: readonly [string, string];
  /** The table does not decide it: the best go on to the play-offs. */ playOffs?: PlayOffRules;
  pay: Pay;
}
/** Where the money of a competition comes from, as in the real world. */
export interface Pay {
  /** Tickets, television, sponsors, and shirts and drinks: the parts of a normal club's year. */ from: readonly [number, number, number, number];
  /** How much richer a big club is than a small one. 1: as much richer as it is bigger. Where the television money is shared it is close to 1. */ gap: number;
  /** Seats of a normal stadium. */ seats: number;
  /** Prize money for the first place, as a part of a normal year. In a table every place pays, down to the last: `slope` 1 is the same step every time, 2 gives more to the top. */ first: number; slope?: 1 | 2;
  /** With play-offs: what a run brings, for the champion, the other finalist, who lost in the semi-final, and the two rounds before. */ runs?: readonly number[];
  /** What the first cup between countries pays for the television market of the country, in millions of dollars. */ market?: number;
}
export interface PlayOffRules {
  /** Places that go through at once, in every table. */ direct: number;
  /** The four behind them play for the last two places. */ playIn?: boolean;
  /** From the first round to the final: how many matches at most, and the weeks it takes. */ rounds: readonly { name: string; best: 1 | 3 | 5 | 7; weeks: number }[];
}
const P: Record<string, Pattern> = { p: "plain", v: "stripes", h: "hoops", x: "halves", d: "sash", q: "squares", b: "band", t: "chest" };
/** "Name|colour|colour|pattern|plus" on every line, with "|w" behind it for a team of the West. */
const teams = (list: string): Team[] => list.trim().split("\n").map((l) => { const [name, a, b, p, plus, west] = l.trim().split("|") as [string, string, string, string, string, string?]; return { name, kit: { a: `#${a}`, b: `#${b}`, pattern: P[p]! }, plus: Number(plus), ...(west ? { west: true } : {}) }; });
const one = (name: string, best: 1 | 3 | 5 | 7 = 1, weeks = 1) => ({ name, best, weeks });
/** The best four of the table: two semi-finals and a final. */
const FOUR = (final: string): PlayOffRules => ({ direct: 4, rounds: [one("Semi-final"), one(final)] });

export const LEAGUES: Record<string, League> = Object.fromEntries(([
  { id: "football:lisbon", name: "Primeira Portugal", money: 42, norm: 70, cup: "Taça Nacional", region: "europe", spots: [2, 2], div: 1, down: 2, teams: teams(`
    Porto Dragões|1f4fa0|ffffff|v|10
    Braga Minhotos|c4202e|ffffff|t|5
    Guimarães Reis|f2f2f0|1d1d1f|p|2
    Porto Xadrez|1d1d1f|ffffff|q|0
    Famalicão Azul|2a5caa|ffffff|h|1
    Estoril Amarelos|f2c230|1f4fa0|p|-1
    Vila do Conde Verdes|1f8a4c|ffffff|v|-1
    Barcelos Galos|c4202e|1f3f8f|v|0
    Funchal Insulares|1f7a45|c4202e|x|-3
    Açores Encarnados|b8202c|ffffff|p|-1
    Faro Algarvios|1d1d1f|ffffff|h|-4
    Setúbal Sadinos|1f8a4c|ffffff|v|-5
    Belém Azuis|1f56a8|ffffff|p|-4
    Coimbra Estudantes|18181a|ffffff|p|-5
    Aveiro Aurinegros|f0b92a|18181a|v|-5
    Arouca Serranos|f0c22e|1f4fa0|x|-2`) },
  { id: "football:lisbon:2", name: "Segunda Portugal", money: 5, norm: 60, div: 2, down: 2, teams: teams(`
    Chaves Azul-Grená|1f4fa0|b8202c|v|6
    Tondela Verde-Ouro|1f8a4c|f2c230|h|5
    Portimão Alvinegros|18181a|ffffff|v|4
    Madeira Alvinegros|18181a|ffffff|x|4
    Leiria Brancos|ffffff|c4202e|p|3
    Ferreira Amarelos|f2c230|1f8a4c|p|2
    Vizela Azuis|1f56a8|ffffff|p|1
    Penafiel Rubro-Negros|c4202e|18181a|v|0
    Feira Azuis|2a5caa|ffffff|p|0
    Torres Grenás|7a1f3f|1f4fa0|p|0
    Matosinhos Mar|d0202a|ffffff|v|-1
    Viseu Beirões|18181a|ffffff|p|-2
    Mafra Amarelos|f4cf2e|1f7a45|t|-3
    Oliveira Unionistas|c4202e|1f4fa0|h|-4
    Felgueiras Vermelhos|c4202e|1b2a55|p|-5`) },
  { id: "football:lisbon:3", name: "Terceira Portugal", money: 1.5, norm: 50, div: 3, teams: teams(`
    Póvoa Lobos do Mar|18181a|ffffff|v|5
    Covilhã Verdes|1c8a4a|ffffff|v|4
    Olhão Rubro-Negros|c4202e|18181a|v|3
    Lourosa Auriverdes|f2c230|1f8a4c|p|2
    Caldas Pretos|18181a|ffffff|p|1
    Fafe Amarelos|f4cf2e|18181a|p|1
    Santarém Ribatejo|c4202e|1c7a45|x|0
    Sintra Serra|1c7a45|ffffff|p|-1
    Évora Azuis|1f56a8|ffffff|v|-2
    Viana Lima|b8202c|ffffff|h|-2
    Vila Real Corgo|18181a|ffffff|t|-3
    Bragança Nordeste|f4cf2e|1f4fa0|p|-4
    Beja Planície|7a1f33|ffffff|p|-6`) },
  { id: "football:madrid", name: "Primera España", money: 120, norm: 75, cup: "Copa Nacional", region: "europe", spots: [4, 2], div: 1, down: 3, teams: teams(`
    Barcelona Blau-Grana|1b3f94|a3163f|v|12
    Bilbao Leones|d0202e|ffffff|v|5
    Castellón Submarinos|f6d63a|1b3f94|p|5
    Sevilla Verdes|1c8a4a|ffffff|v|4
    Donostia Azules|1f5fb5|ffffff|v|3
    Sevilla Rojas|ffffff|cf2030|b|1
    Valencia Murciélagos|ffffff|f08a24|t|1
    Vigo Celestes|8cc4ea|ffffff|p|1
    Girona Rojos|d0202e|ffffff|x|1
    Pamplona Rojillos|b81f2d|1b2a55|p|0
    Mallorca Isleños|c81f2d|18181a|x|-1
    Vallecas Franja|ffffff|d0202e|d|0
    Barcelona Pericos|2a6fc0|ffffff|v|-2
    Getafe Azulones|2456a6|ffffff|p|-2
    Vitoria Albiazules|2a5fb0|ffffff|v|-3
    Las Palmas Canarios|f4cf2e|2456a6|t|-4
    Valladolid Violetas|6b3f92|ffffff|v|-6
    Elche Franjiverdes|ffffff|1c8a4a|h|-5`) },
  { id: "football:madrid:2", name: "Segunda España", money: 17, norm: 65, div: 2, down: 3, teams: teams(`
    Zaragoza Maños|ffffff|1f4fa8|p|5
    Oviedo Azules|1f4fb0|ffffff|p|5
    Coruña Blanquiazules|1f5fb5|ffffff|v|5
    Gijón Rojiblancos|d0202a|ffffff|v|3
    Almería Rojos|d0202a|ffffff|x|4
    Málaga Boquerones|3f9fe0|ffffff|v|3
    Granada Nazaríes|c81f2d|ffffff|h|3
    Santander Verdes|1c8a4a|ffffff|p|3
    Cádiz Amarillos|f6d63a|1f4fa8|p|2
    Tenerife Chicharreros|ffffff|1f4fa8|t|0
    Eibar Azul-Rojos|1f3f8f|a81f3d|v|0
    Castellón Albinegros|18181a|ffffff|v|-1
    Huesca Altoaragón|1b2a55|b81f2d|v|-2
    Burgos Blanquinegros|ffffff|18181a|p|-2
    Albacete Manchegos|ffffff|7a1f33|p|-4`) },
  { id: "football:madrid:3", name: "Tercera España", money: 4, norm: 55, div: 3, teams: teams(`
    Córdoba Blanquiverdes|ffffff|1c8a4a|v|6
    Murcia Granas|a81f2d|ffffff|p|4
    Alicante Blanquiazules|1f4fa8|ffffff|v|3
    Cartagena Albinegros|18181a|ffffff|v|3
    Tarragona Granas|7a1f33|ffffff|p|2
    Ponferrada Bercianos|1f4fa8|ffffff|x|1
    Sabadell Arlequines|1f56b0|ffffff|q|0
    Salamanca Charros|ffffff|18181a|p|0
    Ibiza Celestes|7cc0ea|ffffff|p|0
    Algeciras Albirrojos|d0202a|ffffff|v|-1
    Badajoz Extremeños|18181a|ffffff|v|-2
    Lugo Gallegos|d0202a|ffffff|p|-3
    Logroño Riojanos|c81f2d|ffffff|x|-5`) },
  { id: "football:brussels", name: "First League Belgium", money: 36, norm: 68, cup: "Belgian Cup", region: "europe", spots: [1, 2], div: 1, down: 2, teams: teams(`
    Brugge Blauw-Zwart|1f5fb0|18181a|v|9
    Genk Blauw-Wit|2465b5|ffffff|p|6
    Gent Buffels|1f4f9f|ffffff|b|4
    Antwerpen Rood-Wit|cf2030|ffffff|x|4
    Luik Vuurrood|d0202c|ffffff|p|2
    Mechelen Geel-Rood|f0c22e|c81f2d|v|0
    Charleroi Zebra's|18181a|ffffff|v|-1
    Brugge Groen-Zwart|1c8a4a|18181a|v|-1
    Leuven Witten|ffffff|1c8a4a|t|-1
    Westerlo Geel-Blauw|f4cf2e|1f4f9f|x|-2
    Sint-Truiden Kanaries|f4cf2e|1f3f8f|p|-2
    Kortrijk Kerels|ffffff|cf2030|v|-4
    Dender Blauw|1f3f8f|ffffff|h|-5
    Eupen Panda's|18181a|ffffff|x|-6`) },
  { id: "football:brussels:2", name: "Second League Belgium", money: 7, norm: 58, div: 2, down: 2, teams: teams(`
    Waregem Groen-Rood|1c8a4a|d0202a|p|6
    Beveren Geel-Blauw|f4cf2e|1f4f9f|v|5
    Antwerpen Paars|5f2f8a|ffffff|p|5
    Oostende Rood-Geel|d0202a|f4cf2e|p|3
    Lommel Groen|1c8a4a|ffffff|p|3
    Lier Geel-Zwart|f4cf2e|18181a|v|2
    La Louvière Vert|1c8a4a|ffffff|h|2
    Luik Rood-Blauw|c81f2d|1f3f8f|v|1
    Seraing Rouge-Noir|c81f2d|18181a|x|0
    Deinze Oranje|f08a24|18181a|p|0
    Lokeren Wit-Zwart|ffffff|18181a|b|-1
    Virton Vert-Blanc|1c8a4a|ffffff|v|-3
    Roeselare Zwart-Wit|18181a|ffffff|p|-4
    Tubeke Geel|f4cf2e|c81f2d|p|-5
    Harelbeke Bruin-Wit|6b3f22|ffffff|h|-6`) },
  { id: "football:brussels:3", name: "Third League Belgium", money: 2.2, norm: 48, div: 3, teams: teams(`
    Hasselt Groen-Wit|1c8a4a|ffffff|p|5
    Aalst Zwart-Wit|18181a|ffffff|v|3
    Bergen Rood-Wit|d0202a|ffffff|t|3
    Namen Zwart-Rood|18181a|d0202a|p|2
    Turnhout Blauw-Wit|1f5fb0|ffffff|v|1
    Knokke Geel-Blauw|f4cf2e|1f5fb0|x|1
    Ninove Groen|1c7a45|ffffff|h|0
    Tienen Blauw|1f4f9f|ffffff|p|0
    Dessel Rood|c81f2d|ffffff|p|0
    Verviers Groen-Wit|1c8a4a|ffffff|x|-1
    Heist Geel-Rood|f4cf2e|c81f2d|v|-2
    Geel Blauw-Geel|1f4f9f|f4cf2e|p|-3
    Diegem Geel-Zwart|f4cf2e|18181a|t|-5`) },
  { id: "football:paris", name: "Première France", money: 110, norm: 73, cup: "Coupe Nationale", region: "europe", spots: [3, 2], div: 1, down: 2, teams: teams(`
    Marseille Ciel-Blanc|ffffff|58b0e0|t|7
    Monaco Rouge-Blanc|d0202e|ffffff|d|7
    Lyon Lions|ffffff|1f3f8f|b|5
    Lille Dogues|c81f2d|1b2a55|p|5
    Nice Aiglons|c81f2d|18181a|v|4
    Lens Sang-et-Or|d8202c|f4c62e|v|3
    Rennes Rouge-Noir|d0202c|18181a|t|3
    Strasbourg Bleus|2a7fcf|ffffff|p|2
    Toulouse Violets|6b3f92|ffffff|p|0
    Nantes Canaris|f6d63a|1c8a4a|v|-1
    Brest Bretons|d0202c|ffffff|h|0
    Reims Champagne|cf2030|ffffff|t|-2
    Montpellier Bleu-Orange|1f3f8f|f08a24|x|-3
    Auxerre Croix-Bleue|ffffff|1f5fb0|x|-2
    Le Havre Ciel-Marine|6fb7e6|1b2a55|x|-3
    Saint-Étienne Verts|1c8a4a|ffffff|p|-3`) },
  { id: "football:paris:2", name: "Deuxième France", money: 18, norm: 63, div: 2, down: 2, teams: teams(`
    Metz Grenats|7a1f33|ffffff|p|6
    Lorient Orange|f07a24|18181a|p|6
    Bordeaux Marine|1b2a55|ffffff|t|3
    Angers Noir-Blanc|18181a|ffffff|v|4
    Clermont Rouge-Bleu|a81f2d|1f3f8f|p|3
    Caen Rouge-Bleu|1f3f8f|d0202a|v|2
    Troyes Bleus|1f5fb5|ffffff|p|2
    Guingamp Rouge-Noir|c81f2d|18181a|p|1
    Bastia Bleus|1f4fb0|ffffff|p|1
    Grenoble Alpins|1f4fa8|ffffff|x|0
    Amiens Blanc-Noir|ffffff|18181a|p|-1
    Ajaccio Rouge-Blanc|d0202a|ffffff|v|-2
    Sochaux Jaune-Bleu|f4cf2e|1f3f8f|p|-2
    Nancy Rouge-Blanc|ffffff|d0202a|b|-3
    Dijon Rouges|c81f2d|ffffff|p|-5`) },
  { id: "football:paris:3", name: "Troisième France", money: 5, norm: 53, div: 3, teams: teams(`
    Valenciennes Rouges|d0202a|ffffff|p|4
    Le Mans Rouge-Or|c81f2d|f4c62e|p|3
    Laval Oranges|f08a24|18181a|p|3
    Nîmes Rouges|c81a2c|ffffff|p|2
    Dunkerque Bleus|1f5fb5|ffffff|p|2
    Rouen Rouges|d0202a|ffffff|x|1
    Orléans Jaune-Rouge|f4cf2e|c81f2d|x|0
    Niort Bleu-Blanc|1f4fa8|ffffff|t|0
    Boulogne Rouge-Noir|d0202a|18181a|v|-1
    Cannes Rouge-Blanc|c81f2d|ffffff|h|-1
    Châteauroux Berry|1f4fa8|d0202a|t|-2
    Avignon Bleus|1f3f8f|ffffff|p|-4
    Sedan Vert-Rouge|1c7a45|c81f2d|p|-6`) },
  { id: "football:london", name: "Premier Division England", money: 300, norm: 77, cup: "National Cup", region: "europe", spots: [4, 2], div: 1, down: 3, teams: teams(`
    Manchester Sky Blues|7cc0ea|ffffff|p|12
    Merseyside Reds|c81a2c|ffffff|p|11
    Manchester Reds|d0202a|18181a|p|6
    North London Whites|ffffff|1b2a55|p|6
    Tyneside Stripes|18181a|ffffff|v|6
    Birmingham Claret|7a1f3f|8cc4ea|t|6
    Brighton Gulls|2a6fd0|ffffff|v|3
    East London Hammers|7a1f3f|8cc4ea|x|1
    Nottingham Foresters|cf2030|ffffff|t|2
    South London Eagles|1f4fa8|cf2030|v|2
    Merseyside Blues|1f46a0|ffffff|p|0
    Brentford Bees|d0202a|ffffff|v|0
    Riverside Whites|ffffff|18181a|b|0
    Bournemouth Cherries|b81f2d|18181a|v|0
    Wolverhampton Gold|f2a62a|18181a|p|-2
    Leeds Whites|ffffff|f4cf2e|t|-3
    Leicester Foxes|1f4fb0|ffffff|p|-4
    Southampton Red Stripes|d0202a|ffffff|v|-6`) },
  { id: "football:london:2", name: "Second Division England", money: 48, norm: 67, div: 2, down: 3, teams: teams(`
    Sheffield Red Stripes|d0202a|ffffff|v|6
    Wearside Stripes|c81f2d|ffffff|v|5
    Coventry Sky|7cc0ea|1b2a55|p|4
    West Bromwich Stripes|1b2a55|ffffff|v|4
    Norwich Yellows|f6d63a|1c8a4a|p|4
    Teesside Reds|c81f2d|ffffff|b|3
    Hull Ambers|f2a62a|18181a|v|1
    Bristol Reds|c81a2c|ffffff|p|1
    Blackburn Halves|1f56b0|ffffff|x|0
    Sheffield Blue Stripes|1f4fb0|ffffff|v|0
    Swansea Whites|ffffff|18181a|p|0
    Stoke Stripes|c81f2d|ffffff|v|-1
    Derby Whites|ffffff|18181a|t|-2
    Preston Whites|ffffff|1b2a55|p|-3
    Cardiff Blues|1f4fa8|ffffff|p|-4`) },
  { id: "football:london:3", name: "Third Division England", money: 12.5, norm: 57, div: 3, teams: teams(`
    Wrexham Reds|c81f2d|ffffff|p|5
    Portsmouth Blues|1f46a8|ffffff|p|5
    Luton Oranges|f07a24|1b2a55|p|4
    Bolton Whites|ffffff|1b2a55|p|3
    Huddersfield Stripes|2a6fd0|ffffff|v|3
    Plymouth Greens|1c6a45|ffffff|p|1
    Blackpool Tangerines|f07a24|ffffff|p|1
    Reading Hoops|1f4fb0|ffffff|h|0
    Barnsley Reds|d0202a|ffffff|t|0
    Wigan Stripes|1f5fb5|ffffff|v|-1
    Lincoln Stripes|c81f2d|ffffff|v|-2
    Peterborough Blues|1f4fb0|ffffff|p|-3
    Exeter Stripes|c81f2d|ffffff|x|-5`) },
  { id: "football:osaka", name: "Nippon League", money: 38, norm: 66, cup: "Nippon Cup", region: "asia", spots: [3, 1], div: 1, down: 2, teams: teams(`
    Kobe Crimson|8f1f35|ffffff|p|7
    Yokohama Tricolour|1f3f9f|d0202a|b|6
    Hiroshima Violets|5f3f97|ffffff|p|6
    Kawasaki Sky|6fb7e6|18181a|p|5
    Saitama Reds|d0202a|18181a|p|5
    Suita Blue-Black|1f5fb0|18181a|v|4
    Kashima Deer|a01f33|1b2a55|p|4
    Tokyo Red-Blue|1f3f9f|c81f2d|x|1
    Nagoya Orcas|e0452a|f2b02a|p|1
    Kyoto Purple|6b2f7a|ffffff|t|-1
    Kashiwa Sunrise|f4cf2e|18181a|p|-1
    Shimizu Orange|f08a24|1b2a55|p|-3
    Fukuoka Navy|1b2a55|b8c4d0|h|-3
    Niigata Swans|f08a24|1f5fb0|x|-4
    Sapporo Red-Black|c81f2d|18181a|v|-5`) },
  { id: "football:osaka:2", name: "Nippon League 2", money: 12, norm: 56, div: 2, down: 2, teams: teams(`
    Sendai Gold|f2b02a|1f3f8f|p|5
    Iwata Sky|7cc0ea|ffffff|p|5
    Chiba Yellow|f4cf2e|1c7a45|p|4
    Omiya Orange|f07a24|1b2a55|v|4
    Nagasaki Blue-Orange|1f4fa8|f08a24|t|3
    Yamagata Blue|1f3f8f|ffffff|p|1
    Kofu Fire|1f4fa8|c81f2d|x|0
    Okayama Wine|7a1f33|ffffff|p|1
    Tokushima Blue|1b3f94|1c8a4a|v|0
    Oita Blue|1f5fb5|f4cf2e|p|0
    Mito Blue|1f3f9f|ffffff|h|-2
    Kumamoto Red|c81f2d|ffffff|p|-3
    Yamaguchi Orange|f08a24|ffffff|p|-5`) },
  { id: "football:osaka:3", name: "Nippon League 3", money: 5, norm: 46, div: 3, teams: teams(`
    Matsumoto Green|1c7a45|ffffff|p|5
    Kanazawa Red|a81f2d|f4c62e|p|3
    Toyama Blue|1f4fa8|d0202a|p|2
    Kagoshima Navy|1b2a55|ffffff|p|2
    Gifu Green|1c8a4a|ffffff|v|1
    Kitakyushu Yellow|f4cf2e|c81f2d|p|0
    Nagano Orange|f07a24|1b2a55|x|0
    Okinawa Wine|8f1f35|ffffff|p|-1
    Akita Blue|1f5fb5|ffffff|h|-2
    Fukushima Fire|d0342a|ffffff|p|-3
    Tottori Green|5fae4a|ffffff|t|-5`) },
  { id: "football:dubai", name: "Emirates Division", money: 45, norm: 66, cup: "Pearl Cup", region: "asia", spots: [2, 1], div: 1, down: 2, teams: teams(`
    Dubai Reds|c81f2d|ffffff|p|8
    Al Ain Violet|5f3f97|ffffff|p|8
    Abu Dhabi Maroon|7a1f33|ffffff|p|5
    Abu Dhabi Red-Black|d0202a|18181a|x|5
    Dubai Yellow|f4cf2e|18181a|p|5
    Sharjah Whites|ffffff|c81f2d|b|4
    Ajman Orange|f08a24|ffffff|p|-1
    Khor Fakkan Green|1c8a4a|ffffff|p|-2
    Kalba Tigers|f4cf2e|18181a|v|-2
    Fujairah Hills|cf2030|ffffff|h|-4
    Ras Al Khaimah Emerald|1f9a6a|ffffff|x|-5
    Umm Al Quwain Falcons|c81f2d|18181a|p|-6
    Dibba Mountain|2a5fb0|ffffff|p|-6`) },
  { id: "football:dubai:2", name: "Emirates Division 2", money: 8, norm: 56, div: 2, teams: teams(`
    Hatta Mountain|c81f2d|18181a|p|5
    Jebel Ali Harbour|1f4fa8|f4cf2e|p|4
    Al Ain Oasis|1c8a4a|ffffff|h|3
    Madinat Zayed Falcons|8f1f35|ffffff|p|2
    Al Dhaid Blue|1f5fb5|ffffff|v|1
    Abu Dhabi Islands|1f9aa8|ffffff|p|0
    Al Hamra Red|c81f2d|ffffff|x|0
    Masafi Springs|7cc0ea|ffffff|p|-1
    Fujairah Port Reds|b8202c|ffffff|b|-2
    Sharjah Desert|c49a4a|ffffff|p|-3
    Masfout Green|1c7a45|ffffff|p|-5`) },
  { id: "basketball:eu", name: "Continental Hoops League", money: 32, norm: 72, games: 34, playOffs: { direct: 6, playIn: true, rounds: [one("Quarter-final", 5, 2), one("Semi-final"), one("Final")] }, teams: teams(`
    Athens Greens|1c8a4a|ffffff|p|6
    Piraeus Red-Whites|d0202a|ffffff|v|6
    Istanbul Navy|1b2a55|f4cf2e|v|6
    Barcelona Basket|1b3f94|a3163f|v|5
    Monaco Rock|c81f2d|ffffff|d|5
    Milano Scarpette|d0202a|ffffff|t|3
    Tel Aviv Yellow|f4cf2e|1f4fa8|p|1
    Beograd Black|18181a|ffffff|t|1
    Vitoria Blue-Red|1f3f8f|c81f2d|x|1
    Valencia Naranjas|f08a24|ffffff|p|0
    Bologna Black-Whites|18181a|ffffff|v|0
    Kaunas Greens|1c8a4a|f4cf2e|x|0
    München Hoops|c81a2c|ffffff|p|-1
    Lyon White-Black|ffffff|18181a|b|-2
    Berlin Yellow-Blue|f4cf2e|1f4fa8|t|-3`) },
  { id: "basketball:us", name: "National Hoops League", money: 370, norm: 80, games: 82, halves: ["East Conference", "West Conference"], playOffs: { direct: 6, playIn: true, rounds: [one("First round", 7, 2), one("Conference semi-final", 7, 2), one("Conference final", 7, 2), one("The Final", 7, 2)] }, teams: teams(`
    Boston Shamrocks|1c8a4a|ffffff|p|9
    Cleveland Swords|7a1f3f|f2b02a|p|7
    Indianapolis Speedway|1b2a55|f4c62e|b|5
    Milwaukee Stags|1f5f3a|efe6c8|p|4
    Orlando Fireworks|1f5fb5|b8c4d0|v|4
    Detroit Engines|1f4fa8|d0202a|t|3
    Philadelphia Bells|1f4fa8|d0202a|b|2
    Miami Flames|18181a|d0342a|t|2
    Toronto Redcoats|d0202a|18181a|t|1
    Atlanta Firebirds|d0342a|f4c62e|d|1
    Chicago Horns|c81a2c|18181a|p|0
    Brooklyn Bridges|18181a|ffffff|p|-2
    Charlotte Crowns|1f9aa8|4a2a7a|x|-3
    Washington Columns|1b2a55|c81f2d|h|-4
    Oklahoma City Twisters|2a8fd0|f08a24|p|9|w
    Denver Miners|1b2a55|f2b02a|p|7|w
    Dallas Royal Blue|1f5fb5|ffffff|p|5|w
    Minneapolis Northlights|1b2a55|2f9a4a|p|5|w
    Houston Liftoff|c81a2c|b8c4d0|p|4|w
    San Francisco Golden Gate|1f4fa8|f4c62e|p|4|w
    San Antonio Black-Silver|18181a|b8c4d0|p|3|w
    Phoenix Sunrise|4a2a7a|f08a24|d|3|w
    Los Angeles Palms|1f5fb5|c81f2d|p|2|w
    Memphis Riverboats|7cc0ea|1b2a55|v|2|w
    Sacramento Goldrush|4a2a7a|c9a55a|t|0|w
    New Orleans Trumpets|1b2a55|c9a55a|p|-1|w
    Portland Roses|c81f2d|18181a|d|-2|w
    Salt Lake Canyons|f08a24|4a2a7a|h|-4|w`) },
  { id: "basketball:asia", name: "Pacific Hoops League", money: 25, norm: 68, games: 33, playOffs: { direct: 4, rounds: [one("Semi-final", 5, 2), one("Final", 7, 2)] }, teams: teams(`
    Tokyo Red-Black|d0202a|18181a|p|6
    Manila Jeepneys|1f4fa8|f4c62e|x|4
    Seoul Reds|c81a2c|ffffff|p|4
    Taipei Lanterns|1f8a9a|ffffff|p|2
    Beijing Navy|1b2a55|ffffff|t|5
    Riyadh Sands|c49a4a|ffffff|p|0
    Doha Pearls|7a1f33|ffffff|x|-1
    Nagoya Red Waves|d0342a|ffffff|h|1
    Jakarta Komodos|1c8a4a|18181a|p|-3
    Bangkok Garudas|5f3f97|f4c62e|p|-4`) },
  { id: "gridiron:us", name: "American Gridiron League", money: 620, norm: 80, games: 17, halves: ["East Conference", "West Conference"], playOffs: { direct: 8, rounds: [one("First round"), one("Conference semi-final"), one("Conference final"), one("The Final")] }, teams: teams(`
    Philadelphia Talons|1f5f4a|b8c4d0|p|8
    Buffalo Stampede|1f4fa8|d0202a|p|7
    Baltimore Harbormen|4a2a7a|18181a|p|6
    Tampa Cannons|c81f2d|6b5a45|p|3
    Cincinnati Stripes|f08a24|18181a|v|3
    Washington Capitol|7a1f33|f2b02a|p|3
    Pittsburgh Forges|18181a|f4c62e|b|2
    Indianapolis Blue-White|1f4fa8|ffffff|h|1
    Miami Porpoises|1f9aa8|f08a24|p|0
    Atlanta Kestrels|c81f2d|18181a|t|0
    Jacksonville Swamp|1f7f8f|c9a55a|x|-2
    Charlotte Pines|1f9aa8|18181a|p|-3
    New England Minutes|1b2a55|d0202a|t|-4
    Nashville Strings|7cc0ea|1b2a55|p|-5
    Cleveland Dockers|6b3f22|f08a24|p|-5
    Kansas City Arrows|d0202a|f4c62e|p|9|w
    Detroit Silver-Blue|2a8fd0|b8c4d0|p|7|w
    San Francisco Prospectors|a81f2d|c9a55a|p|6|w
    Denver High Country|f07a24|1b2a55|p|5|w
    Seattle Ospreys|1b2a55|8fbf3a|p|5|w
    Green Bay Dairymen|1f5f3a|f4c62e|p|4|w
    Minneapolis Longships|4a2a7a|f4c62e|p|4|w
    Dallas Lone Riders|1b2a55|b8c4d0|p|3|w
    Houston Oilfield|1b2a55|c81f2d|d|3|w
    San Diego Lightwaves|7cc0ea|f4c62e|p|2|w
    Chicago Grizzlies|1b2a55|f08a24|p|0|w
    Phoenix Canyon Red|a81f3d|ffffff|p|-1|w
    St. Louis Arches|c9a55a|1b2a55|p|-3|w
    New Orleans Crescents|c9a55a|18181a|p|-4|w
    Las Vegas Dice|18181a|b8c4d0|p|-5|w`) },
  { id: "baseball:us", name: "Grand Baseball League", money: 370, norm: 79, games: 162, halves: ["East League", "West League"], playOffs: { direct: 4, rounds: [one("League semi-final", 5), one("League final", 7), one("The Final", 7)] }, teams: teams(`
    Atlanta Peaches|1b2a55|c81f2d|d|6
    Philadelphia Reds|c81f2d|ffffff|v|5
    Queens Blue-Orange|1f4fa8|f08a24|v|5
    Boston Crimson|c81f2d|1b2a55|p|3
    Baltimore Orange-Black|f08a24|18181a|p|3
    Toronto Blue Birds|1f5fb5|ffffff|p|3
    Cleveland Lakefront|1b2a55|c81f2d|p|2
    Detroit Motors|1b2a55|f08a24|p|2
    Tampa Bay Light|7cc0ea|1b2a55|p|1
    Cincinnati Red Caps|d0202a|ffffff|x|0
    Montréal Tricolore|1f4fa8|d0202a|h|-1
    Pittsburgh Black-Gold|18181a|f4c62e|p|-2
    Miami Coral|1f9aa8|f07a5a|p|-4
    Washington Scrolls|c81f2d|1b2a55|t|-4
    Houston Orbits|1b2a55|f08a24|t|6|w
    San Diego Brown-Gold|6b4a2f|f4c62e|p|5|w
    Milwaukee Barrels|1b2a55|f4c62e|p|4|w
    Seattle Sailors|1f6f7a|1b2a55|x|3|w
    Chicago North Side|1f4fa8|d0202a|b|2|w
    Phoenix Copper|a8452f|18181a|p|2|w
    Kansas City Fountains|1f5fb5|ffffff|t|2|w
    San Francisco Colossals|f08a24|18181a|p|1|w
    Arlington Rodeo|1f4fa8|c81f2d|p|1|w
    Minneapolis Twin Lakes|1b2a55|c81f2d|x|1|w
    St. Louis Scarlets|c81a2c|f4c62e|p|0|w
    Sacramento Green-Gold|1c7a45|f4c62e|p|-3|w
    Chicago South Side|18181a|b8c4d0|p|-6|w
    Denver Summits|4a2a7a|18181a|p|-6|w`) },
  { id: "baseball:osaka", name: "Sakura Baseball League", money: 125, norm: 74, games: 143, playOffs: { direct: 4, rounds: [one("Semi-final", 5), one("Final", 7)] }, teams: teams(`
    Tokyo Colossals|f08a24|18181a|p|8
    Yokohama Bay Blue|1f5fb5|ffffff|p|3
    Nagoya Blue Serpents|1f4fa8|ffffff|v|0
    Hiroshima Koi Red|d0202a|ffffff|p|2
    Fukuoka Yellow-Black|f4cf2e|18181a|p|8
    Sapporo Bears|2a6fc0|1b2a55|x|1
    Sendai Crimson|8f1f35|ffffff|p|-1
    Chiba Gulls|18181a|ffffff|v|-1
    Saitama Navy|1b2a55|ffffff|p|-4
    Kobe Harbour|1f3f8f|c9a55a|p|-2
    Tokyo Green Birds|1c8a4a|1b2a55|v|-3`) },
  { id: "rugby:eu", name: "Channel Rugby League", money: 34, norm: 74, games: 22, playOffs: FOUR("Final"), teams: teams(`
    Toulouse Red-Black|c81f2d|18181a|x|8
    Dublin Blues|1f4fa8|ffffff|p|8
    Bordeaux Clarets|7a1f33|ffffff|h|4
    Munster Reds|c81f2d|1b2a55|p|3
    Leicester Greens|1c7a45|d0202a|h|2
    Bath Blue-Black|1f5fb0|18181a|h|3
    Clermont Yellow-Blue|f4cf2e|1f4fa8|x|0
    Edinburgh Thistles|3f2f6f|ffffff|p|-2
    Cardiff Light Blue|7cc0ea|18181a|x|-4
    Treviso Green-White|1c8a4a|ffffff|v|-5`) },
  { id: "rugby:sydney", name: "Southern Rugby League", money: 36, norm: 73, games: 22, playOffs: FOUR("Final"), teams: teams(`
    Christchurch Red-Black|c81f2d|18181a|h|9
    Auckland Two Blues|1f4fa8|1b2a55|p|6
    Wellington Yellow-Black|f4cf2e|18181a|p|5
    Hamilton Red-Black|d0202a|18181a|t|5
    Brisbane Maroons|7a1f33|ffffff|p|3
    Canberra Plains|1b2a55|c9a55a|p|3
    Dunedin Highland|1f3f8f|f4c62e|b|0
    Perth Seablue|1f5fb5|18181a|p|-3
    Melbourne Navy|1b2a55|b8c4d0|d|-3
    Suva Drums|7cc0ea|ffffff|h|-2
    Apia Ocean|1f7fa8|c81f2d|x|-5`) },
  { id: "cricket:dubai", name: "Desert Cricket League", money: 85, norm: 75, games: 22, playOffs: FOUR("Final"), teams: teams(`
    Mumbai Blues|1f4fa8|c9a55a|p|7
    Chennai Yellows|f4cf2e|1f4fa8|p|7
    Kolkata Purple|4a2a7a|c9a55a|p|4
    Bengaluru Red-Gold|c81f2d|c9a55a|t|3
    Lahore Greens|1c8a4a|ffffff|p|3
    Karachi Blue-Red|1f3f8f|d0202a|x|2
    Colombo Lions|1f3f8f|f4c62e|p|0
    Dhaka Tigers|1c7a45|c81f2d|b|-2
    Kabul Peaks|1f5fb5|d0202a|p|-2
    Muscat Mariners|c81f2d|1c8a4a|h|-6
    Doha Dhows|7a1f33|ffffff|p|-5`) },
  { id: "cricket:sydney", name: "Summer Cricket League", money: 24, norm: 73, games: 22, playOffs: FOUR("Final"), teams: teams(`
    Sydney Pink|d8357f|ffffff|p|5
    Perth Orange|f07a24|18181a|p|7
    Melbourne Green|1c8a4a|ffffff|p|3
    Melbourne Reds|c81f2d|ffffff|p|1
    Brisbane Teal|1f9aa8|ffffff|p|4
    Adelaide Azure|2a8fd0|ffffff|p|2
    Hobart Purple|5f3f97|ffffff|p|3
    Canberra Lime|8fbf3a|1b2a55|p|-3
    Auckland Navy|1b2a55|ffffff|p|-2
    Wellington Fire|f4cf2e|18181a|x|-4
    Darwin Crocs|1f7a45|f08a24|v|-7`) },
  { id: "aussie:sydney", name: "Southern Footy League", money: 55, norm: 75, games: 22, playOffs: FOUR("Grand Final"), teams: teams(`
    Melbourne Black-Whites|18181a|ffffff|v|6
    Melbourne Navy Blues|1b2a55|ffffff|p|3
    Geelong Hoops|1b2a55|ffffff|h|6
    Brisbane Maroon-Gold|7a1f3f|f2b02a|p|8
    Richmond Yellow-Black|f4cf2e|18181a|d|0
    Essendon Red Sash|18181a|d0202a|d|1
    Hawthorn Brown-Gold|6b3f22|f2b02a|v|4
    Adelaide Tricolour|1b2a55|d0202a|h|2
    Perth Blue-Gold|1f4fa8|f2b02a|p|-2
    Fremantle Purple|4a2a7a|ffffff|t|3
    Hobart Map|1f5f3a|f4c62e|p|-5`) },
] as Omit<League, "n" | "pay">[]).map((x) => [x.id, { ...x, n: x.teams.length, pay: null! }]));

/** Strong clubs from countries where you have no club, for the cups between countries. The number is their rating. */
export const ABROAD: Record<Region, readonly (Team & { rating: number })[]> = {
  europe: teams(`
    München Rot|d0202a|ffffff|p|88
    Milano Nerazzurri|1f4fa8|18181a|v|87
    Milano Rossoneri|c81f2d|18181a|v|84
    Torino Bianconeri|18181a|ffffff|v|84
    Napoli Azzurri|3f9fe0|ffffff|p|84
    Dortmund Schwarz-Gelb|f6dc2e|18181a|p|84
    Leverkusen Rot-Schwarz|d0202a|18181a|t|84
    Bergamo Nerazzurri|1f5fb5|18181a|v|82
    Roma Giallorossi|8f1f35|f2a62a|p|82
    Leipzig Bullen|ffffff|d0202a|t|82
    Eindhoven Rood-Wit|d0202a|ffffff|v|79
    Amsterdam Rood-Wit|ffffff|c81f2d|b|78
    Rotterdam Zuid|d0202a|ffffff|x|78
    Istanbul Yellow-Red|f2a62a|a81f2d|x|78
    Istanbul Yellow-Navy|f4cf2e|1b2a55|v|77
    Donetsk Orange|f08a24|18181a|p|75
    Glasgow Green Hoops|1c8a4a|ffffff|h|74
    Praha Red-White|d0202a|ffffff|x|74
    Piraeus Red-White|c81f2d|ffffff|v|74
    Glasgow Blues|1f4fb0|ffffff|p|73
    København White|ffffff|1f3f8f|p|73
    Salzburg Red|c81f2d|ffffff|t|73
    Zagreb Blue|1f4fa8|ffffff|p|73
    Bern Yellow-Black|f4cf2e|18181a|t|71`).map((x) => ({ ...x, rating: x.plus })),
  asia: teams(`
    Riyadh Blue|1f4fb0|ffffff|p|80
    Riyadh Yellow|f4cf2e|1f3f8f|p|79
    Jeddah Yellow-Black|f4c62e|18181a|v|78
    Jeddah Green|1c8a4a|ffffff|p|78
    Doha White|ffffff|18181a|p|75
    Jeonju Green|2f9a4a|f4cf2e|p|75
    Ulsan Blue|1f5fb5|f2b02a|p|75
    Tehran Red|c81f2d|ffffff|p|74
    Seoul Red-Black|c81f2d|18181a|v|74
    Tehran Blue|1f4fa8|ffffff|p|73
    Shanghai Red|d0202a|ffffff|p|73
    Johor Blue-Red|1f4fa8|d0202a|x|72
    Melbourne Navy-White|1b2a55|ffffff|t|71
    Buriram Navy|1b2a55|c9a55a|p|71
    Tashkent Sky|5fb0e0|ffffff|p|71
    Bangkok United Red|c81f2d|ffffff|d|69`).map((x) => ({ ...x, rating: x.plus })),
};
/** The cup of the champions, and the one for who came just behind them. */
export const CONTINENT: Record<Region, readonly [string, string]> = { europe: ["Champions Cup", "Europe Cup"], asia: ["Asian Champions Cup", "Asian Shield"] };

/** The clubs of every city that you can own: three at the top, and in football also one in the second and the third division. Size 1 is a normal club in its competition. */
export interface ClubDef { name: string; sport: SportId; league: string; size: number; kit: Kit; west?: boolean }
const own = (list: string): ClubDef[] => list.trim().split("\n").map((l) => { const [name, league, size, a, b, p, west] = l.trim().split("|") as [string, string, string, string, string, string, string?]; return { name, sport: league.split(":")[0] as SportId, league, size: Number(size), kit: { a: `#${a}`, b: `#${b}`, pattern: P[p]! }, ...(west ? { west: true } : {}) }; });
export const CLUBS: Record<CityId, readonly ClubDef[]> = {
  lisbon: own(`
    Lisboa Águias|football:lisbon|1.9|d0202a|ffffff|p
    Lisboa Leões|football:lisbon|1.15|1c8a4a|ffffff|h
    Lisboa Caravels|basketball:eu|0.75|2f6f9f|ffffff|p
    Amadora Tricolores|football:lisbon:2|0.95|c4202e|1c8a4a|h
    Oriente Grenás|football:lisbon:3|1|7a1f33|ffffff|p`),
  madrid: own(`
    Madrid Blancos|football:madrid|2.1|ffffff|c9a24a|p
    Madrid Rojiblancos|football:madrid|1.3|cf2030|ffffff|v
    Madrid Blancos Basket|basketball:eu|1.35|ffffff|4a5fb0|t
    Leganés Verdiblancos|football:madrid:2|0.95|1c8a4a|ffffff|v
    Alcorcón Amarillos|football:madrid:3|1.05|f4cf2e|1f4fa8|p`),
  brussels: own(`
    Brussels Mauves|football:brussels|1.45|5f3f97|ffffff|p
    Brussels Geel-Blauw|football:brussels|1.05|f4cf2e|1f5fb0|v
    Brussels Hoops|basketball:eu|0.7|18181a|f4cf2e|b
    Molenbeek Rood-Zwart|football:brussels:2|1|c81f2d|18181a|t
    Ukkel Groen-Zwart|football:brussels:3|0.9|1c7a45|18181a|v`),
  paris: own(`
    Paris Rouge-et-Bleu|football:paris|2.2|1b2a55|d0202a|b
    Paris Marine|football:paris|0.75|1f3f7f|7cc0ea|p
    Paris Ciel-Blanc|rugby:eu|1.25|7cc0ea|1b2a55|h
    Créteil Bleus|football:paris:2|0.9|1f4fb0|ffffff|x
    Saint-Ouen Étoile Verte|football:paris:3|1.15|1c7a45|ffffff|t`),
  london: own(`
    North London Reds|football:london|1.75|d0202a|ffffff|t
    West London Blues|football:london|1.3|1f46a8|ffffff|p
    London Quarters|rugby:eu|1.05|7a1f3f|4aa0c8|q
    South Bermondsey Lions|football:london:2|1|1b3f94|ffffff|p
    Leyton Reds|football:london:3|1|c81f2d|ffffff|d`),
  new_york: own(`
    New York Skylines|basketball:us|1.3|1f5fb5|f08a24|p
    New York Blue-Red|gridiron:us|1.1|1f3f8f|c81f2d|p
    New York Pinstripes|baseball:us|1.45|ffffff|1b2a55|v`),
  los_angeles: own(`
    Los Angeles Purple-Gold|basketball:us|1.45|f4b62e|5f2f8a|b|w
    Los Angeles Horns|gridiron:us|1.1|1f3f9f|f4c62e|p|w
    Los Angeles True Blue|baseball:us|1.4|1f56b0|ffffff|p|w`),
  osaka: own(`
    Osaka Black-Gold|baseball:osaka|1.4|f4cf2e|18181a|v
    Osaka Sakura|football:osaka|1.1|d8457f|1b2a55|p
    Osaka Evening|basketball:asia|1|1b2a55|f08a24|p
    Sakai Harbour Blue|football:osaka:2|0.95|1f5fb5|f4cf2e|p
    Higashi-Osaka Navy|football:osaka:3|0.95|1b2a55|d0202a|v`),
  dubai: own(`
    Dubai Teal|cricket:dubai|1.2|1f7f8f|f4c62e|p
    Dubai Blues|football:dubai|1.2|1f5fb5|ffffff|p
    Dubai Dunes|basketball:asia|1.1|c08a35|ffffff|x
    Dubai Creek Greens|football:dubai:2|1|1c8a4a|ffffff|t`),
  sydney: own(`
    Sydney Red-Whites|aussie:sydney|1.3|d0202a|ffffff|t
    Sydney Sky Blues|rugby:sydney|1.1|7cc0ea|1b2a55|p
    Sydney Lime|cricket:sydney|1|8fbf3a|18181a|p`),
};

for (const c of Object.values(CLUBS).flat()) LEAGUES[c.league]!.n++;
/**
 * The money in sport, close to the real world of 2024 and 2025: in England half comes from television, in Japan and the Gulf from
 * sponsors, in France one club has more than a third of everything, and in America the television money is shared by all.
 */
const table = (seats: number, from: Pay["from"], gap: number, first: number, slope: 1 | 2 = 2, market?: number): Pay => ({ seats, from, gap, first, slope, ...(market !== undefined ? { market } : {}) });
const playoffs = (seats: number, from: Pay["from"], gap: number, ...runs: number[]): Pay => ({ seats, from, gap, first: runs[0]!, runs });
const PAY: Record<string, Pay> = {
  "football:lisbon": table(21_500, [0.22, 0.35, 0.32, 0.11], 2, 0.06, 2, 14), "football:lisbon:2": table(8_000, [0.3, 0.2, 0.4, 0.1], 1.3, 0.05), "football:lisbon:3": table(2_500, [0.3, 0.05, 0.55, 0.1], 1.2, 0.03),
  "football:madrid": table(36_000, [0.18, 0.46, 0.27, 0.09], 1.9, 0.35, 2, 34), "football:madrid:2": table(14_000, [0.2, 0.5, 0.22, 0.08], 1.3, 0.12), "football:madrid:3": table(6_500, [0.3, 0.12, 0.46, 0.12], 1.2, 0.04),
  "football:brussels": table(18_500, [0.25, 0.24, 0.4, 0.11], 1.5, 0.12, 2, 9), "football:brussels:2": table(7_000, [0.28, 0.15, 0.47, 0.1], 1.3, 0.05), "football:brussels:3": table(2_000, [0.3, 0.04, 0.54, 0.12], 1.2, 0.03),
  "football:paris": table(31_000, [0.14, 0.26, 0.48, 0.12], 1.9, 0.15, 2, 28), "football:paris:2": table(12_000, [0.18, 0.36, 0.36, 0.1], 1.3, 0.08), "football:paris:3": table(5_000, [0.28, 0.1, 0.5, 0.12], 1.2, 0.03),
  "football:london": table(41_500, [0.15, 0.5, 0.27, 0.08], 1.25, 0.23, 1, 36), "football:london:2": table(16_500, [0.24, 0.36, 0.3, 0.1], 1.3, 0.05, 1), "football:london:3": table(7_500, [0.36, 0.2, 0.32, 0.12], 1.2, 0.04, 1),
  "football:osaka": table(19_000, [0.2, 0.1, 0.56, 0.14], 1.4, 0.12), "football:osaka:2": table(7_500, [0.17, 0.1, 0.62, 0.11], 1.2, 0.04), "football:osaka:3": table(2_000, [0.12, 0.08, 0.7, 0.1], 1.2, 0.02),
  "football:dubai": table(18_500, [0.08, 0.2, 0.65, 0.07], 1.3, 0.1), "football:dubai:2": table(7_000, [0.12, 0.12, 0.7, 0.06], 1.2, 0.04),
  "basketball:eu": playoffs(8_500, [0.3, 0.1, 0.5, 0.1], 1.4, 0.06, 0.04, 0.025, 0.01), "basketball:us": playoffs(19_000, [0.25, 0.4, 0.27, 0.08], 1.25, 0.14, 0.1, 0.06, 0.03, 0.012), "basketball:asia": playoffs(7_500, [0.28, 0.08, 0.5, 0.14], 1.3, 0.05, 0.03, 0.015),
  "gridiron:us": playoffs(50_500, [0.15, 0.66, 0.14, 0.05], 1.15, 0.032, 0.022, 0.015, 0.01, 0.005),
  "baseball:us": playoffs(26_000, [0.33, 0.35, 0.24, 0.08], 1.45, 0.12, 0.08, 0.045, 0.02), "baseball:osaka": playoffs(17_000, [0.4, 0.15, 0.3, 0.15], 1.2, 0.08, 0.05, 0.03),
  "rugby:eu": playoffs(42_500, [0.4, 0.2, 0.32, 0.08], 1.2, 0.05, 0.03, 0.02), "rugby:sydney": playoffs(37_500, [0.3, 0.4, 0.24, 0.06], 1.1, 0.04, 0.025, 0.015),
  "cricket:dubai": playoffs(37_500, [0.1, 0.62, 0.23, 0.05], 1.1, 0.03, 0.02, 0.01), "cricket:sydney": playoffs(31_500, [0.25, 0.42, 0.26, 0.07], 1.1, 0.03, 0.02, 0.01), "aussie:sydney": playoffs(58_000, [0.28, 0.32, 0.3, 0.1], 1.2, 0.03, 0.02, 0.01),
};
for (const L of Object.values(LEAGUES)) L.pay = PAY[L.id]!;
/** The cups between countries pay every club the same, in millions of dollars: for taking part, for a win in the group, and for going through the group, the last 16, the quarter-final, the semi-final and for the cup itself. */
export const CUP_MONEY: Record<Region, readonly [CupMoney, CupMoney]> = {
  europe: [{ start: 21.4, win: 3.2, rounds: [12.7, 14.4, 17.3, 21.3, 7.5], market: 1 }, { start: 5, win: 0.7, rounds: [2, 2.9, 4.8, 8.1, 6.9], market: 0.25 }],
  asia: [{ start: 0.8, win: 0.15, rounds: [0.2, 0.4, 0.6, 4, 6], market: 0 }, { start: 0.3, win: 0.05, rounds: [0.08, 0.16, 0.24, 1, 1.5], market: 0 }],
};
export interface CupMoney { start: number; win: number; rounds: readonly number[]; /** The part of the money for the country's television market that comes with it. */ market: number }
/** What a normal club of a competition took in before, in millions of dollars: for games from before the real numbers. */
export const OLD_MONEY: Record<string, number> = { "football:lisbon": 80, "football:lisbon:2": 14.4, "football:lisbon:3": 3.6, "football:madrid": 210, "football:madrid:2": 37.8, "football:madrid:3": 9.4, "football:brussels": 60, "football:brussels:2": 10.8, "football:brussels:3": 2.7, "football:paris": 160, "football:paris:2": 28.8, "football:paris:3": 7.2, "football:london": 270, "football:london:2": 48.6, "football:london:3": 12.2, "football:osaka": 65, "football:osaka:2": 11.7, "football:osaka:3": 2.9, "football:dubai": 60, "football:dubai:2": 10.8, "basketball:eu": 70, "basketball:us": 290, "basketball:asia": 55, "gridiron:us": 420, "baseball:us": 260, "baseball:osaka": 120, "rugby:eu": 65, "rugby:sydney": 50, "cricket:dubai": 85, "cricket:sydney": 60, "aussie:sydney": 75 };
/** The colours of any team in the game, by name. */
export const KITS: Record<string, Kit> = Object.fromEntries([...Object.values(LEAGUES).flatMap((l) => l.teams), ...ABROAD.europe, ...ABROAD.asia, ...Object.values(CLUBS).flat()].map((t) => [t.name, t.kit]));
/** Teams that play in the second half of a competition with an East and a West. */
export const WEST: ReadonlySet<string> = new Set([...Object.values(LEAGUES).flatMap((l) => l.teams), ...Object.values(CLUBS).flat()].filter((t) => t.west).map((t) => t.name));
