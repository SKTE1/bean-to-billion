import type { CityId, DistrictKind, SegmentId } from "../types";

export interface DistrictTemplate {
  kind: DistrictKind;
  label: string;
  /** Daily potential coffee buyers walking past a typical spot (before city size factor). */
  footfall: number;
  rentMultiplier: number;
  competitors: number;
  segmentMix: Record<SegmentId, number>;
  /** Weekend demand relative to weekdays. */
  weekendFactor: number;
}

export const DISTRICT_TEMPLATES: Record<DistrictKind, DistrictTemplate> = {
  old_town: {
    kind: "old_town", label: "Old Town", footfall: 15000, rentMultiplier: 1.35, competitors: 10, weekendFactor: 1.3,
    segmentMix: { students: 0.1, office: 0.15, tourists: 0.45, snobs: 0.15, families: 0.15 },
  },
  business: {
    kind: "business", label: "Business District", footfall: 18000, rentMultiplier: 1.5, competitors: 12, weekendFactor: 0.35,
    segmentMix: { students: 0.05, office: 0.7, tourists: 0.05, snobs: 0.15, families: 0.05 },
  },
  university: {
    kind: "university", label: "University Quarter", footfall: 12000, rentMultiplier: 0.85, competitors: 8, weekendFactor: 0.7,
    segmentMix: { students: 0.6, office: 0.1, tourists: 0.05, snobs: 0.15, families: 0.1 },
  },
  residential: {
    kind: "residential", label: "Residential", footfall: 8000, rentMultiplier: 0.7, competitors: 5, weekendFactor: 1.2,
    segmentMix: { students: 0.1, office: 0.25, tourists: 0.02, snobs: 0.13, families: 0.5 },
  },
  shopping: {
    kind: "shopping", label: "Shopping Street", footfall: 22000, rentMultiplier: 1.8, competitors: 14, weekendFactor: 1.4,
    segmentMix: { students: 0.15, office: 0.2, tourists: 0.3, snobs: 0.1, families: 0.25 },
  },
};

export const DISTRICT_KINDS: DistrictKind[] = ["old_town", "business", "university", "residential", "shopping"];

/** Local names per city, in DISTRICT_KINDS order. */
export const DISTRICT_NAMES: Record<CityId, [string, string, string, string, string]> = {
  lisbon: ["Alfama", "Avenidas Novas", "Cidade Universitária", "Campo de Ourique", "Chiado"],
  madrid: ["La Latina", "AZCA", "Moncloa", "Chamberí", "Gran Vía"],
  brussels: ["Sablon", "European Quarter", "Ixelles–ULB", "Uccle", "Rue Neuve"],
  paris: ["Le Marais", "La Défense", "Quartier Latin", "Batignolles", "Saint-Germain"],
  london: ["Covent Garden", "The City", "Bloomsbury", "Clapham", "Oxford Street"],
  dubai: ["Al Fahidi", "DIFC", "Academic City", "Jumeirah", "Dubai Mall District"],
  osaka: ["Dōtonbori", "Umeda", "Suita Campus", "Tennōji", "Shinsaibashi"],
  sydney: ["The Rocks", "CBD", "Newtown", "Bondi", "Pitt Street"],
  new_york: ["Greenwich Village", "Midtown", "Morningside Heights", "Park Slope", "SoHo"],
  los_angeles: ["Downtown Arts District", "Century City", "Westwood", "Silver Lake", "Melrose"],
};

export const STREET_NAMES: Record<CityId, string[]> = {
  lisbon: ["Rua Augusta", "Rua da Prata", "Av. da República", "Rua Garrett", "Rua do Ouro", "Rua Ferreira Borges"],
  madrid: ["Calle Mayor", "Calle de Toledo", "Paseo de la Castellana", "Calle de Fuencarral", "Calle de Alcalá"],
  brussels: ["Rue des Minimes", "Rue de la Loi", "Avenue de la Couronne", "Chaussée de Waterloo", "Rue Neuve", "Rue Haute"],
  paris: ["Rue des Rosiers", "Rue de Rivoli", "Bd Saint-Michel", "Rue des Dames", "Rue du Bac"],
  london: ["Long Acre", "Cheapside", "Marchmont St", "Abbeville Rd", "Oxford St", "Carnaby St"],
  dubai: ["Al Fahidi St", "Gate Ave", "Academic City Rd", "Jumeirah Beach Rd", "Sheikh Zayed Rd"],
  osaka: ["Dōtonbori-dōri", "Midōsuji", "Yamada-nishi", "Abeno-suji", "Shinsaibashi-suji"],
  sydney: ["George St", "Pitt St", "King St", "Campbell Pde", "Kent St"],
  new_york: ["Bleecker St", "Madison Ave", "Amsterdam Ave", "7th Ave", "Prince St", "Spring St"],
  los_angeles: ["Traction Ave", "Ave of the Stars", "Westwood Blvd", "Sunset Blvd", "Melrose Ave"],
};
