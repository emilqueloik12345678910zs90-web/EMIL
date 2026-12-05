// Parámetros de la URL: ?systems=world,player,camera · ?q=low|med|high · ?demo=1 · ?debug=1 · ?seed=123

import type { QualityLevel } from './events';

export interface UrlParams {
  systems: Set<string> | null;
  quality: QualityLevel | null;
  demo: boolean;
  debug: boolean;
  seed: number;
}

export function parseParams(search: string): UrlParams {
  const p = new URLSearchParams(search);
  const sys = p.get('systems');
  const q = p.get('q');
  const seed = Number(p.get('seed'));
  return {
    systems: sys
      ? new Set(
          sys
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
        )
      : null,
    quality: q === 'low' || q === 'med' || q === 'high' ? q : null,
    demo: p.get('demo') === '1',
    debug: p.get('debug') === '1',
    seed: Number.isFinite(seed) && seed > 0 ? seed : 1337,
  };
}
