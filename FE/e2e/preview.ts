import type { FullConfig } from '@playwright/test';
import { build, preview } from 'vite';

export default async function startPreview(config: FullConfig) {
  const origin = config.projects[0].use.baseURL;
  if (!origin) throw new Error('Playwright requires a preview URL.');
  const { hostname, port } = new URL(origin);
  const output = { outDir: 'node_modules/.vite/e2e' };

  // Keep mocked requests on the preview origin regardless of local development settings.
  await build({
    define: { 'import.meta.env.VITE_API_ORIGIN': JSON.stringify(origin) },
    build: output,
  });
  const server = await preview({
    build: output,
    preview: { host: hostname, port: Number(port), strictPort: true },
  });
  return () => server.close();
}
