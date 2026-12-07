/**
 * Lightwell tenant root config — top of the config cascade.
 *
 * Cascade:
 *   lightwell.config.ts  ← here (tenant identity + shared chromatic)
 *     └── components/components.config.ts  (primitive + assembly defaults)
 *           └── Lw* roots  (mergeComponentProps; call-site wins)
 *
 * Presentational paint for these keys lives in `lightwell.config.css`.
 * TS exposes the same keys as `var(...)` refs.
 */
export const lightwellConfig = {
  /** CSS class prefix for all Lightwell kit units. */
  cssPrefix: 'lightwell',
  /** Export / component name prefix for all Lw* kit units. */
  exportPrefix: 'lw',
  /**
   * Class on `<html>` for Lightwell routes.
   * Kit co-located CSS is webpack-scoped to `html.${htmlThemeClass}` (fec KitCssScopePlugin).
   * `LightwellApp` ensures this class while mounted; Chrome may also set it for /lightwell*.
   */
  htmlThemeClass: 'lightwell-v1-theme',
  /**
   * Chrome Lightwell page shell marker (`Page` className in insights-chrome).
   * Stage chrome may also pass PF `isPlain` → `pf-m-plain`; local/dev images often do not yet.
   */
  chromePageClass: 'chr-c-page--lightwell',
  /** PF Page plain modifier — required for Lightwell chrome overrides + PF plain tokens. */
  pagePlainClass: 'pf-m-plain',
  /**
   * Shared chromatic scales. Paint in `lightwell.config.css`. Status paint (match,
   * partial level, pipeline, severity) lives in the status registry, `components.config.ts`.
   *
   * - `matchStatusFallback` — unknown-ecosystem bar segments
   */
  colors: {
    /** Purple fallbacks when an ecosystem has no brand token (Lens bar chart). */
    matchStatusFallback: {
      exact: 'var(--lw-color--match-status-fallback--exact)',
      partial: 'var(--lw-color--match-status-fallback--partial)',
    },
  },
  /**
   * Vulnerability severity scale, ordered most to least severe (matches the
   * backend's `CveCount` bucket keys). Beacon's `Severity` type / filter order and
   * Lens's `CVE_SEVERITIES` order derive from it. Each severity's look is its
   * `status` entry in `components.config.ts`.
   */
  vulnerabilitySeverity: {
    /** Ordered most to least severe. Matches backend CveCount bucket keys. */
    scale: ['Critical', 'Important', 'Moderate', 'Low'] as const,
  },
} as const;

/**
 * Vulnerability severity — `'Critical' | 'Important' | 'Moderate' | 'Low'`.
 * Derived from `lightwellConfig.vulnerabilitySeverity.scale`; import from here
 * rather than declaring a local type per page.
 */
export type LwVulnerabilitySeverity = (typeof lightwellConfig.vulnerabilitySeverity.scale)[number];
