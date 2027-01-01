import type { APIRoute } from 'astro';
import { getSiteUrl, isNoIndex } from '../lib/i18n';

export const prerender = true;

export const GET: APIRoute = () => {
  const body = isNoIndex()
    ? 'User-agent: *\nDisallow: /\n'
    : [
        'User-agent: *',
        'Allow: /',
        'Disallow: /admin/',
        'Disallow: /pa/account',
        'Disallow: /hi/account',
        '',
        `Sitemap: ${getSiteUrl()}/sitemap-index.xml`,
        '',
      ].join('\n');

  return new Response(body, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
    },
  });
};
