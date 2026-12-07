import { chart_color_purple_100 } from '@patternfly/react-tokens/dist/esm/chart_color_purple_100';
import { chart_color_purple_300 } from '@patternfly/react-tokens/dist/esm/chart_color_purple_300';

export type EcosystemInfo = {
  name: string;
  supported: boolean;
};

/** Display name by ecosystem key (the backend sends either form). */
const ECOSYSTEM_LABELS: Record<string, string> = {
  java: 'Java',
  javascript: 'JavaScript',
  python: 'Python',
  csharp: 'C#',
};

/** Ecosystems with brand chart colors — keys of `$lw-ecosystem-colors` in `styles/lightwell-coverage-charts.scss`. */
const CHARTED_ECOSYSTEMS = ['java', 'python'];

/** An ecosystem's display name; an em dash when absent, the raw value when unknown. */
export function formatEcosystem(ecosystem?: string): string {
  const normalized = ecosystem?.trim();
  if (!normalized) return '—';
  return ECOSYSTEM_LABELS[normalized.toLowerCase()] ?? normalized;
}

// Applied to unknown ecosystems with no backend mapping:
// https://github.com/content-services/content-sources-backend/blob/fea90711c14c715cae6ad9b13cfb397e3d2807a2/pkg/coverage/parser/parser.go#L11
const ECOSYSTEM_FALLBACK_COLORS = {
  exact: chart_color_purple_300.var,
  partial: chart_color_purple_100.var,
};

/** Bar fill for an ecosystem's exact / partial segment (`--lw-color-{key}-{status}`). */
export const getEcosystemMatchColor = (ecosystem: string, status: 'exact' | 'partial'): string => {
  const key = ecosystem.trim().toLowerCase();
  return CHARTED_ECOSYSTEMS.includes(key)
    ? `var(--lw-color-${key}-${status})`
    : ECOSYSTEM_FALLBACK_COLORS[status];
};
