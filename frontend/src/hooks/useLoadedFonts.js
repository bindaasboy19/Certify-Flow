import { useEffect, useState } from 'react';
import { apiUrl } from '../services/api.js';

const loadedFamilyCache = new Set();

export function useLoadedFonts(fonts) {
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (!fonts?.length) return;
    let cancelled = false;

    (async () => {
      let changed = false;
      await Promise.all(
        fonts.map(async (font) => {
          const resolvedUrl = apiUrl(font.url);
          const cacheKey = `${font.family}::${resolvedUrl}`;
          if (loadedFamilyCache.has(cacheKey)) return;
          try {
            const face = new FontFace(font.family, `url(${resolvedUrl})`, {
              weight: font.weightRange || font.weight || 'normal',
            });
            const loaded = await face.load();
            document.fonts.add(loaded);
            loadedFamilyCache.add(cacheKey);
            changed = true;
          } catch (err) {
            console.warn(`Failed to load font ${font.label}:`, err);
          }
        })
      );
      if (!cancelled && changed) {
        setVersion((v) => v + 1);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [fonts]);

  return version;
}
