// Builds the React 19 app into one self-contained script that the SPFx project ships as an asset.
import { build, context } from 'esbuild';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { basename, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('.', import.meta.url));
const serve = process.argv.includes('--serve');

const options = {
  absWorkingDir: root,
  entryPoints: ['src/index.tsx'],
  bundle: true,
  format: 'iife',
  // Must match "globalName" in spfx/config/config.json.
  globalName: 'SpseShellReact19',
  target: 'es2020',
  jsx: 'automatic',
  loader: { '.css': 'text' },
  // Keep the output ASCII so it does not depend on the charset IIS sends.
  charset: 'ascii',
  define: { 'process.env.NODE_ENV': serve ? '"development"' : '"production"' }
};

if (serve) {
  const ctx = await context({ ...options, outfile: 'dev/react19-app.js', sourcemap: 'inline' });
  await ctx.watch();
  const types = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json' };
  createServer(async (request, response) => {
    // SiteAssets maps to ../samples, so the same config works here and on the server.
    // Files are also served through the REST address that the app tries first on SharePoint.
    const pathname = new URL(request.url, 'http://localhost').pathname.replace(
      /^\/_api\/web\/GetFileByServerRelativeUrl\('(.*)'\)\/\$value$/,
      '$1'
    );
    const [folder, name] = pathname.startsWith('/SiteAssets/')
      ? ['../samples', pathname.slice('/SiteAssets/'.length)]
      : ['dev', pathname.slice(1) || 'index.html'];
    try {
      const body = await readFile(join(root, folder, basename(name)));
      response.writeHead(200, { 'content-type': types[extname(name)] ?? 'application/octet-stream' }).end(body);
    } catch {
      response.writeHead(404).end('Not found');
    }
  }).listen(4400, '127.0.0.1', () =>
    console.log('Preview: http://localhost:4400/  (reload the page after a change, Ctrl+C to stop)')
  );
} else {
  await build({ ...options, outfile: '../spfx/vendor/react19-app.js', minify: true, legalComments: 'inline', logLevel: 'info' });
}
