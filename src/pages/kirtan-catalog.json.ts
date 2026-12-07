import type { APIRoute } from 'astro';
import { getRecordings } from '../lib/catalog';

export const prerender = true;

export const GET: APIRoute = () => {
  const tracks = getRecordings().map((t) => ({
    id: t.id,
    titlePa: t.titlePa,
    titleHi: t.titleHi,
    titleRoman: t.titleRoman,
    artistPa: t.artistPa,
    artistHi: t.artistHi,
    artistRoman: t.artistRoman,
    categoryPa: t.categoryPa,
    categoryHi: t.categoryHi,
    categoryRoman: t.categoryRoman,
    durationSec: t.durationSec ?? null,
    audioUrl: t.audioUrl,
    artworkUrl: t.artworkUrl,
    youtubeId: t.youtubeId ?? null,
    playable: t.playable,
  }));

  return new Response(JSON.stringify(tracks), {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
    },
  });
};
