import { env } from 'node:process';

const backendOrigin = env.SIPPP_BACKEND_ORIGIN?.trim();
const browserApiOrigin = env.VITE_API_ORIGIN;

if (Boolean(backendOrigin) === Boolean(browserApiOrigin)) {
  throw new Error(
    'Set exactly one of SIPPP_BACKEND_ORIGIN (same-origin proxy) or VITE_API_ORIGIN (direct API).',
  );
}

const origin = new URL(backendOrigin || browserApiOrigin);

if (
  origin.protocol !== 'https:' ||
  origin.origin !== (backendOrigin || browserApiOrigin).replace(/\/$/, '')
) {
  throw new Error(
    'The configured API URL must be an HTTPS origin without a path or credentials.',
  );
}

const apiRewrites = backendOrigin
  ? ['/api', '/sanctum'].map((prefix) => ({
      source: `${prefix}/:path*`,
      destination: `${origin.origin}${prefix}/:path*`,
    }))
  : [];

export const config = {
  rewrites: [
    ...apiRewrites,
    {
      source: '/((?!api(?:/|$)|sanctum(?:/|$)).*)',
      destination: '/index.html',
    },
  ],
};
