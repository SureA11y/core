// Types for @surea11y/core/in-page-engine: the in-page engine as a driver
// sends it to a page.

export interface InPageEngine {
  /** Changes whenever the engine or a locale table changes: the package version and a content hash. */
  readonly id: string;
  /**
   * ASCII-only source of an expression that evaluates to runa11yCoreInPage,
   * with English built in. Defines no globals. Its fifth parameter takes
   * the parsed result of localeSource() and reads that dictionary as built in.
   */
  source(): string;
  /**
   * ASCII-only JSON of the dictionary a scan in `locale` reads besides
   * English, matched as the engine matches it (exact, ignoring case, then
   * the base language); null for English or a locale with no dictionary.
   */
  localeSource(locale: string): string | null;
}

export const inPageEngine: InPageEngine;
