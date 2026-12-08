import * as ui from "starhermit:ui";
import "./classic.ts";
import type { Cfg, State } from "./classic.ts";
import { T } from "./i18n.ts";
import { localizedStyle } from "./l10n/font.ts";

export type FacetId = "classic" | "kite" | "prism" | "crown" | "comet";
export type FacetGeometry = "icosahedron" | "octahedron" | "prism" | "dodecahedron" | "comet";
interface Facet { id: FacetId; name: string; geometry: FacetGeometry; overdrives?: number; weekend?: true }
export interface RewardProgress { overdrivesInDive: number; weekendWon: boolean; depths: Record<string, number> }
export interface WeekendWindow { date: string; active: boolean; opensAt: number; closesAt: number }
export interface RewardOptions { weekendEntered?: boolean; knownLegacyDepth?: number; knownLegacyOverdrive?: number }

interface RewardApi {
  FACETS: Facet[];
  weekendWindow(nowMs: number): WeekendWindow | null;
  weekendConfig(nowMs: number, version: number): Cfg | null;
  depthKey(cfg: Cfg): string | null;
  bestDepth(rewards: RewardProgress | undefined, cfg: Cfg, knownLegacyDepth?: number): number;
  finishedRun(rewards: RewardProgress | undefined, state: State, options?: RewardOptions): { rewards: RewardProgress; newFacets: FacetId[] };
  earned(id: unknown, rewards: RewardProgress | undefined): boolean;
  selectedFacet(id: unknown, rewards: RewardProgress | undefined): FacetId;
}

export function rewardsModel(): RewardApi {
  return (globalThis as unknown as { CBRunRewards: RewardApi }).CBRunRewards;
}

export function facetMeta(id: unknown): Facet {
  const facets = rewardsModel().FACETS;
  return facets.find(facet => facet.id === id) ?? facets[0]!;
}

export function facetName(id: FacetId): string { return T(facetMeta(id).name); }

/** Attach to the existing Settings card, sharing its normal gamepad focus. */
export function drawFacetPicker(width: number, wanted: unknown, rewards: RewardProgress | undefined, choose: (id: FacetId) => void): void {
  const model = rewardsModel();
  const options = model.FACETS.map(facet => {
    const label = T(facet.name);
    if (model.earned(facet.id, rewards)) return { text: label, disabled: false };
    const requirement = facet.weekend
      ? T("Reach the weekend core")
      : facet.overdrives === 1 ? T("1 overdrive in one dive") : T("{n} overdrives in one dive", { n: facet.overdrives ?? 0 });
    return { text: `${label} · ${requirement}`, disabled: true };
  });
  const chosen = model.selectedFacet(wanted, rewards);
  const idx = model.FACETS.findIndex(facet => facet.id === chosen);
  const label = T("Striker facet");
  const controlWidth = Math.min(width, 340);
  ui.column("striker-facet-picker", () => {
    ui.style(localizedStyle("body")).paragraph(label, controlWidth);
    const current = ui.style(localizedStyle({ width: controlWidth })).id("striker-facet").select(label, idx, options);
    const picked = model.FACETS[current];
    if (picked && current !== idx && !options[current]?.disabled) choose(picked.id);
  }, { width: controlWidth, spacing: 4 });
}
