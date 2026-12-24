/** The companies on the exchange, those that may come later, and what their sectors are like. All names are made up. */

export type ListedSector =
  | "coffee" | "food" | "retail" | "luxury" | "hotels" | "travel" | "tech" | "media" | "finance" | "property"
  | "energy" | "industry" | "telecom" | "health" | "mobility";

export interface SectorDef {
  label: string;
  /** Normal price against a year's profit. */
  pe: number;
  /** Weekly wobble of one share. */
  vol: number;
  margin: number;
  growth: number;
  payout: number;
  /** How hard it moves with the whole market (1 = as much). */
  beta: number;
  icon: string;
}

export const LISTED_SECTORS: Record<ListedSector, SectorDef> = {
  coffee: { label: "Coffee", pe: 18, vol: 0.028, margin: 0.08, growth: 0.06, payout: 0.45, beta: 0.8, icon: "☕" },
  food: { label: "Food", pe: 16, vol: 0.024, margin: 0.07, growth: 0.04, payout: 0.5, beta: 0.6, icon: "🍽️" },
  retail: { label: "Retail", pe: 14, vol: 0.03, margin: 0.05, growth: 0.04, payout: 0.45, beta: 0.95, icon: "🛒" },
  luxury: { label: "Luxury", pe: 22, vol: 0.034, margin: 0.19, growth: 0.07, payout: 0.35, beta: 1.25, icon: "👑" },
  hotels: { label: "Hotels", pe: 17, vol: 0.032, margin: 0.11, growth: 0.05, payout: 0.4, beta: 1.2, icon: "🏨" },
  travel: { label: "Travel", pe: 11, vol: 0.042, margin: 0.06, growth: 0.05, payout: 0.25, beta: 1.45, icon: "✈️" },
  tech: { label: "Tech", pe: 27, vol: 0.045, margin: 0.18, growth: 0.14, payout: 0.1, beta: 1.4, icon: "💻" },
  media: { label: "Media", pe: 19, vol: 0.038, margin: 0.12, growth: 0.07, payout: 0.2, beta: 1.1, icon: "🎬" },
  finance: { label: "Finance", pe: 11, vol: 0.028, margin: 0.22, growth: 0.04, payout: 0.55, beta: 1.1, icon: "🏦" },
  property: { label: "Property", pe: 15, vol: 0.026, margin: 0.3, growth: 0.03, payout: 0.7, beta: 0.95, icon: "🏢" },
  energy: { label: "Energy", pe: 10, vol: 0.035, margin: 0.12, growth: 0.03, payout: 0.6, beta: 0.9, icon: "⚡" },
  industry: { label: "Industry", pe: 13, vol: 0.032, margin: 0.09, growth: 0.04, payout: 0.4, beta: 1.2, icon: "⚙️" },
  telecom: { label: "Telecom", pe: 13, vol: 0.02, margin: 0.12, growth: 0.02, payout: 0.65, beta: 0.55, icon: "📡" },
  health: { label: "Health", pe: 22, vol: 0.03, margin: 0.14, growth: 0.08, payout: 0.3, beta: 0.7, icon: "🩺" },
  mobility: { label: "Mobility", pe: 15, vol: 0.038, margin: 0.07, growth: 0.07, payout: 0.3, beta: 1.15, icon: "🚆" },
};
export const LISTED_SECTOR_IDS = Object.keys(LISTED_SECTORS) as ListedSector[];

/** What a company does, so that it only gets news that fits it. */
export type CoTag =
  | "cafes" | "roaster" | "food" | "drinks" | "shops" | "online" | "fashion" | "beauty" | "hotel" | "booking" | "airline" | "cruise" | "airport"
  | "software" | "chips" | "ai" | "cyber" | "data" | "film" | "games" | "press" | "live" | "bank" | "asset" | "insurer" | "payments"
  | "homes" | "offices" | "sheds" | "renewable" | "oil" | "grid" | "steel" | "cement" | "machines" | "aero" | "phone" | "sat"
  | "hospital" | "labs" | "care" | "pharma" | "transit" | "cars" | "shipping";

export type CoInfo = readonly [sector: ListedSector, ticker: string, name: string, about: string, tags: readonly CoTag[]];

/** On the exchange from the start. The first thirty keep their place: older saves already have them. */
export const LISTED: readonly CoInfo[] = [
  ["coffee", "CRMA", "Crema Holdings", "Coffee bars in train stations and airports.", ["cafes"]],
  ["coffee", "DAYB", "Daybreak Roasters", "Roasts beans for supermarkets and offices.", ["roaster"]],
  ["coffee", "KTTL", "Kettle & Co.", "A budget chain of coffee and bakery shops.", ["cafes"]],
  ["food", "HRVT", "Harvest Table", "Ready meals and soups.", ["food"]],
  ["food", "GRNF", "Greenfield Foods", "Dairy and plant-based drinks.", ["food", "drinks"]],
  ["food", "SALT", "Saltline", "Snacks and crackers sold in 40 countries.", ["food"]],
  ["retail", "MKWY", "Marketway", "Discount supermarkets.", ["shops"]],
  ["retail", "BRMB", "Bramble Stores", "Department stores in city centres.", ["shops", "fashion"]],
  ["retail", "NGTE", "Northgate Retail", "Home and garden stores.", ["shops"]],
  ["hotels", "SBRT", "Seabright Hotels", "Beach resorts.", ["hotel"]],
  ["hotels", "LNTN", "Lantern Inns", "Budget hotels near motorways.", ["hotel"]],
  ["hotels", "GMRD", "Grand Meridian", "Luxury city hotels.", ["hotel"]],
  ["tech", "QUIL", "Quillsoft", "Accounting software for small firms.", ["software"]],
  ["tech", "ARCW", "Arcwave", "Chips for phones and cars.", ["chips"]],
  ["tech", "HLXD", "Helix Data", "Cloud storage and data centres.", ["data"]],
  ["tech", "BRLM", "Brightloom", "Ordering apps for restaurants.", ["software", "online"]],
  ["finance", "ASHB", "Ashford Bank", "A high-street bank.", ["bank"]],
  ["finance", "KYST", "Keystone Capital", "Asset manager and pensions.", ["asset"]],
  ["finance", "FAIR", "Fairmont Insurance", "Home and car insurance.", ["insurer"]],
  ["energy", "SOLN", "Solenne Power", "Solar parks and batteries.", ["renewable"]],
  ["energy", "NWND", "Northwind Energy", "Offshore wind farms.", ["renewable"]],
  ["energy", "BSLT", "Basalt Oil", "Oil and gas fields.", ["oil"]],
  ["telecom", "RLAY", "Relay Telecom", "Fixed lines and fibre.", ["phone"]],
  ["telecom", "SKYM", "Skyline Mobile", "Mobile networks.", ["phone"]],
  ["health", "MEDO", "Medora Health", "Hospitals and clinics.", ["hospital"]],
  ["health", "CLVW", "Clearview Labs", "Lab tests and diagnostics.", ["labs"]],
  ["health", "PINE", "Pinewood Care", "Care homes.", ["care"]],
  ["mobility", "TRML", "Tramline", "Trams and city buses.", ["transit"]],
  ["mobility", "VLCT", "Velocity Motors", "Electric scooters and small cars.", ["cars"]],
  ["mobility", "BAYL", "Bayline Logistics", "Ports and container ships.", ["shipping"]],
  // From version 0.29.
  ["coffee", "CPPR", "Copperpot", "Coffee machines and capsules for at home.", ["roaster", "online"]],
  ["food", "ORVN", "Orchard & Vine", "Juices, lemonades and iced tea.", ["drinks"]],
  ["food", "NSEA", "Northsea Catch", "Fresh and frozen fish.", ["food"]],
  ["retail", "THRF", "Thriftly", "Second-hand clothes, sold online.", ["online", "fashion"]],
  ["retail", "PRCL", "Parcelbox", "A web shop for almost everything.", ["online"]],
  ["luxury", "AURL", "Maison Aurelle", "Handbags and perfume.", ["fashion", "beauty"]],
  ["luxury", "TSSR", "Tessaro", "Watches and jewellery.", ["fashion"]],
  ["luxury", "HLCN", "Halcyon Sport", "Running shoes and sportswear.", ["fashion"]],
  ["luxury", "NRDL", "Nordlys Beauty", "Make-up and skin care.", ["beauty"]],
  ["hotels", "WNDR", "Wanderloft", "A booking site for holiday homes.", ["booking", "online"]],
  ["travel", "SWFT", "Swiftwing", "A budget airline with 180 planes.", ["airline"]],
  ["travel", "LARK", "Larkair", "Long flights from five big airports.", ["airline"]],
  ["travel", "AZRC", "Azure Cruises", "Cruise ships in warm seas.", ["cruise"]],
  ["travel", "GATE", "Gatehouse Airports", "Runs eleven airports.", ["airport"]],
  ["tech", "MNDG", "Mindgrove", "AI models for offices and call centres.", ["ai", "software"]],
  ["tech", "SNTR", "Sentrygate", "Keeps hackers out of companies.", ["cyber", "software"]],
  ["media", "STRL", "Starling Studios", "Films and series.", ["film"]],
  ["media", "PXFG", "Pixelforge", "Video games.", ["games"]],
  ["media", "CLRN", "Clarion Press", "Newspapers, radio and podcasts.", ["press"]],
  ["media", "ENCR", "Encore Live", "Concerts and festivals.", ["live"]],
  ["finance", "PRGN", "Peregrine Pay", "Card payments for shops.", ["payments", "online"]],
  ["property", "HRTH", "Hearthstead", "Rents out 90,000 homes.", ["homes"]],
  ["property", "CTYW", "Citywise Offices", "Office towers in big cities.", ["offices"]],
  ["property", "WRHS", "Warehaus", "Warehouses for web shops.", ["sheds"]],
  ["energy", "HWIR", "Highwire Grid", "Power lines between countries.", ["grid"]],
  ["industry", "IRNB", "Ironbridge Steel", "Steel for cars, ships and bridges.", ["steel"]],
  ["industry", "CSTL", "Castellan Cement", "Cement and concrete.", ["cement"]],
  ["industry", "BRWL", "Brightwell Machines", "Machines for food factories.", ["machines"]],
  ["industry", "FLKN", "Falkner Aero", "Parts for planes and rockets.", ["aero"]],
  ["telecom", "SKLT", "Skylattice", "Internet from satellites.", ["sat", "phone"]],
  ["health", "VRDA", "Veridia Pharma", "Medicines for heart and lungs.", ["pharma"]],
  ["health", "CRVN", "Corvane Therapeutics", "New treatments for rare diseases.", ["pharma"]],
  ["mobility", "KSTL", "Kestrel Motors", "Electric family cars.", ["cars"]],
];

/** Private for now. They list one by one, and fill the places of companies that are bought or go under. */
export const LATER: readonly CoInfo[] = [
  ["food", "MNMK", "Moonmilk", "Oat drinks and oat ice cream.", ["food", "drinks"]],
  ["tech", "CLDC", "Cloudcastle", "Lets companies rent computer power.", ["data", "software"]],
  ["health", "SLCE", "Solace Therapeutics", "Medicines against migraine.", ["pharma"]],
  ["retail", "QCKB", "Quickbasket", "Groceries at your door within the hour.", ["online"]],
  ["industry", "HLIA", "Helia Launch", "Small rockets that carry satellites.", ["aero"]],
  ["media", "LPBK", "Loopback", "An app with short videos.", ["online", "press"]],
  ["energy", "KNVT", "Kinvolt", "Batteries as big as a house.", ["renewable"]],
  ["coffee", "BRKL", "Bricklane Coffee", "Small coffee bars in old streets.", ["cafes"]],
  ["finance", "OKMT", "Oakmint", "A bank that is only an app.", ["bank", "online"]],
  ["travel", "SFRN", "Saffron Sky", "A holiday airline.", ["airline"]],
  ["mobility", "ZPHR", "Zephyr Rail", "Night trains between big cities.", ["transit"]],
  ["luxury", "ATNN", "Atelier Nine", "Clothes made to measure.", ["fashion"]],
  ["hotels", "DRML", "Dreamloft", "Capsule hotels at stations.", ["hotel"]],
  ["property", "FRNH", "Fernhill Living", "Flats for students.", ["homes"]],
  ["tech", "LMNT", "Lumintel", "Sensors that see in the dark.", ["chips"]],
  ["media", "TPLY", "Topplay", "Games for on your phone.", ["games", "online"]],
];

/** For a long game: names for new companies once the list above is used up. */
export const NEW_NAMES: readonly string[] = [
  "Alder", "Amber", "Beacon", "Birch", "Cedar", "Cinder", "Comet", "Cove", "Delta", "Dune", "Ember", "Falcon", "Fable", "Garnet", "Glade", "Harbor", "Hazel", "Indigo",
  "Juniper", "Karst", "Linden", "Lyric", "Maple", "Marlow", "Mosaic", "Nova", "Onyx", "Opal", "Pepper", "Quarry", "Raven", "Ridge", "Sable", "Sierra", "Tundra", "Umber", "Vesper", "Willow", "Yarrow", "Zenith",
];
export const NEW_KINDS: Record<ListedSector, readonly (readonly [end: string, about: string, tags: readonly CoTag[]])[]> = {
  coffee: [["Coffee", "A young chain of coffee bars.", ["cafes"]], ["Roasters", "Roasts beans for cafés and shops.", ["roaster"]]],
  food: [["Kitchen", "Fresh meals for busy people.", ["food"]], ["Drinks", "Drinks without sugar.", ["drinks"]]],
  retail: [["Stores", "Shops with things for the home.", ["shops"]], ["Direct", "A web shop that delivers the same day.", ["online"]]],
  luxury: [["Atelier", "Bags and shoes for the happy few.", ["fashion"]], ["Beauty", "Creams and perfume.", ["beauty"]]],
  hotels: [["Hotels", "Hotels for young travellers.", ["hotel"]], ["Stays", "A booking site for small hotels.", ["booking", "online"]]],
  travel: [["Air", "A young airline.", ["airline"]], ["Voyages", "Cruises to cold places.", ["cruise"]]],
  tech: [["Software", "Software for shops and offices.", ["software"]], ["Semi", "Fast chips for AI.", ["chips"]], ["AI", "AI that answers the phone.", ["ai", "software"]]],
  media: [["Pictures", "Films and series.", ["film"]], ["Games", "Video games.", ["games"]]],
  finance: [["Bank", "A small bank that grows fast.", ["bank"]], ["Pay", "Payments by phone.", ["payments", "online"]]],
  property: [["Homes", "Builds and rents out homes.", ["homes"]], ["Offices", "Offices you rent by the month.", ["offices"]]],
  energy: [["Power", "Wind and solar parks.", ["renewable"]], ["Grid", "Cables and power lines.", ["grid"]]],
  industry: [["Works", "Machines for factories.", ["machines"]], ["Aero", "Drones and plane parts.", ["aero"]]],
  telecom: [["Mobile", "A cheap mobile network.", ["phone"]], ["Orbit", "Internet from satellites.", ["sat"]]],
  health: [["Pharma", "New medicines.", ["pharma"]], ["Clinics", "Clinics for eyes and skin.", ["hospital"]]],
  mobility: [["Motors", "Electric cars and vans.", ["cars"]], ["Freight", "Ships and trucks.", ["shipping"]]],
};

/** Investors that buy whole companies. */
export const BUYOUT_FIRMS = ["Harrow Capital", "Stonegate Partners", "Bluewater Equity", "Larchmont & Sons", "Tidewell Partners"] as const;
/** Investors that buy a small part and make a lot of noise. */
export const ACTIVISTS = ["Redwing Investors", "Magpie Capital", "Thornbury Fund", "Copperfield Associates"] as const;
/** They look for companies that cheat, and earn when the share falls. */
export const SHORT_SELLERS = ["Lynx Research", "Coldwater Reports", "Foxglove Research"] as const;
