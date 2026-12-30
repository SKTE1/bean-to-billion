import { applyBank, ensureBanking, runBanking, type BankDecision } from "./banking";
import { tickFarmMarket } from "./farms";
import { applyFranchise, runFranchise, type FranchiseDecision } from "./franchise";
import { applyParty, ensureGoals, type PartyDecision } from "./goals";
import { tickMoguls } from "./moguls";
import type { Cents } from "./money";
import { applyLook, ensureLooks, runLooks, type LookDecision } from "./looks";
import { applyRefit, type RefitDecision } from "./refit";
import { ensureLots } from "./lots";
import { nameRestaurants } from "./restaurant";
import { ensureSuburbs, fillSpare } from "./market";
import { fillOuter } from "./brokers";
import { Rng } from "./rng";
import { applyShow, tickShows, type ShowDecision } from "./shows";
import { applyAvatar, type AvatarDecision } from "./avatar";
import { applyShelf, type ShelfDecision } from "./shelves";
import { applyPart, type PartDecision } from "./unlock";
import { applyTip, type TipDecision } from "./tips";
import { applyMonument, ensureMonuments, runMonuments, type MonumentDecision } from "./monuments";
import { applyTeam, ensureTeams, runTeams, type TeamDecision } from "./teams";
import { applyCrown, tickCrown, type CrownDecision } from "./crown";
import { applySmall, type SmallDecision } from "./small";
import { applyCrisis, tickCrises, type CrisisDecision } from "./crisis";
import { applyPolitics, tickPolitics, type PoliticsDecision } from "./politics";
import type { Account, Entity, GameState, NewsItem, Story } from "./types";

/**
 * Where newer features plug into the game: their decisions, their weekly work and
 * what older saves need. Each lives in a file of its own.
 *
 * Randomness: never use the game's shared streams here, but
 * `Rng.fromSeed(state.seed, "monuments:" + state.week)`, so other numbers stay the same.
 */
export type Say = (text: string, tone?: NewsItem["tone"], story?: Story) => void;
export interface FeatureCtx {
  /** Something that is decided for the player, as if they did it. */
  run?: (d: import("./types").Decision) => void;
  /** This week's profit and loss of a company: book with `expense(e, account, amount, pnlFor(e))`. */
  pnlFor: (e: Entity) => Partial<Record<Account, Cents>>;
  say: Say;
}

export type FeatureDecision = TipDecision | MonumentDecision | TeamDecision | LookDecision | RefitDecision | BankDecision | FranchiseDecision | ShelfDecision | PartyDecision | ShowDecision | AvatarDecision | PoliticsDecision | CrisisDecision | PartDecision | SmallDecision | CrownDecision;

/** Returns what went wrong, or null. */
export function applyFeature(s: GameState, d: FeatureDecision, say: Say, run: (d: import("./types").Decision) => void): string | null {
  switch (d.type) {
    case "buyMonument": case "setMonument": case "monumentCafe": case "restoreMonument": case "payMonument": case "extendMonument": case "leaveMonument": return applyMonument(s, d, say);
    case "setTeam": return applyTeam(s, d, say);
    case "restyle": return applyLook(s, d, say);
    case "refitShop": return applyRefit(s, d, say);
    case "bankPerk": return applyBank(s, d, say);
    case "startFranchise": case "setFranchise": case "answerPartner": case "helpPartner": case "endPartner": return applyFranchise(s, d, say);
    case "fillShelf": case "leaveShelf": return applyShelf(s, d, say);
    case "partySeen": return applyParty(s);
    case "partSeen": return applyPart(s);
    case "tipSeen": return applyTip(s, d);
    case "answerShow": case "closeShow": case "goFinal": return applyShow(s, d, say);
    case "setAvatar": return applyAvatar(s, d);
    case "setLobby": case "askFavour": case "answerState": case "answerProbe": case "hearingSay": case "settleFine": case "letGo": return applyPolitics(s, d, say, run);
    case "crisisPlan": case "answerCrisis": case "closeCrisis": case "spreadCash": return applyCrisis(s, d, say);
    case "setSmall": return applySmall(s, d);
    case "crownAnswer": case "crownPlan": case "crownTeam": case "crownLook": case "crownVote": case "crownSeen": case "crownStop": case "crownAgain": return applyCrown(s, d, say);
  }
}

/** Runs every week, after shops, restaurants, buildings and hotels, before interest and taxes. */
export function runFeatures(s: GameState, c: FeatureCtx): void { runMonuments(s, c); runTeams(s, c); runLooks(s, c); runBanking(s, c); runFranchise(s, c); tickPolitics(s, c); tickCrises(s, c); tickMoguls(s, c); tickCrown(s, c); tickShows(s, c); }

/** Fills in what a new game or an older save does not have yet. Runs on every load. */
export function ensureFeatures(s: GameState): void { fillOuter(s, ensureSuburbs(s), Rng.fromSeed(s.seed, "outer-first"), true); ensureLots(s); if ((s.spread ?? 0) < 2) { const luck = Rng.fromSeed(s.seed, "spare-first"); for (const c of s.cities) fillSpare(s, c, luck); s.spread = 2; } nameRestaurants(s); ensureMonuments(s); ensureTeams(s); ensureLooks(s); ensureBanking(s); ensureGoals(s); if (s.supply && !s.supply.farmsOpen) tickFarmMarket(s); }
