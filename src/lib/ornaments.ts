// Dynamically load devotional SVG ornaments owned by @design (src/assets/ornaments/)
// when merged, falling back to minimal clean inline SVGs in standalone branch builds.
const ornamentModules = import.meta.glob('../assets/ornaments/*.svg', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

export type OrnamentName =
  | 'divider-floral'
  | 'flourish-center'
  | 'corner-frame'
  | 'chapter-end';

const FALLBACK_ORNAMENTS: Record<OrnamentName, string> = {
  'divider-floral': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 20" width="240" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.2"><line x1="8" y1="10" x2="96" y2="10"/><path d="M120 3 L127 10 L120 17 L113 10 Z" fill="currentColor" opacity="0.25"/><circle cx="104" cy="10" r="2" fill="currentColor"/><circle cx="136" cy="10" r="2" fill="currentColor"/><line x1="144" y1="10" x2="232" y2="10"/></svg>`,
  'flourish-center': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 16" width="120" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.2"><line x1="10" y1="8" x2="48" y2="8"/><circle cx="60" cy="8" r="3.5"/><line x1="72" y1="8" x2="110" y2="8"/></svg>`,
  'corner-frame': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 28 28" width="28" height="28" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.4"><path d="M2 26 V6 Q2 2 6 2 H26"/><path d="M7 20 V9 Q7 7 9 7 H20" opacity="0.5"/></svg>`,
  'chapter-end': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 18" width="80" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.2"><line x1="6" y1="9" x2="28" y2="9"/><path d="M40 3 L46 9 L40 15 L34 9 Z"/><line x1="52" y1="9" x2="74" y2="9"/></svg>`,
};

export function getOrnamentSvg(name: OrnamentName): string {
  const suffix = `/${name}.svg`;
  for (const [path, svg] of Object.entries(ornamentModules)) {
    if (path.endsWith(suffix) && typeof svg === 'string' && svg.trim().length > 0) {
      return svg;
    }
  }
  return FALLBACK_ORNAMENTS[name];
}
