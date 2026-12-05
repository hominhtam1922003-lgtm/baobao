import { defineConfig, type Plugin } from 'vite';
import fs from 'node:fs';
import path from 'node:path';

function copyDirSync(src: string, dest: string) {
  if (!fs.existsSync(src)) return;
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copyDirSync(srcPath, destPath);
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

function contentStaticPlugin(base: string): Plugin {
  const contentRoot = path.resolve(__dirname, 'content');
  const prefix = `${base.replace(/\/$/, '')}/content/`;

  return {
    name: 'baobao-content-static',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const reqPath = (req.url || '').split('?')[0];
        if (!reqPath.startsWith(prefix)) return next();
        const rel = decodeURIComponent(reqPath.slice(prefix.length));
        const resolved = path.resolve(contentRoot, rel);
        const isInsideRoot = resolved === contentRoot || resolved.startsWith(`${contentRoot}${path.sep}`);
        if (!isInsideRoot || !fs.existsSync(resolved) || fs.statSync(resolved).isDirectory()) {
          res.statusCode = 404;
          res.end('Not found');
          return;
        }
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        fs.createReadStream(resolved).pipe(res);
      });
    },
    writeBundle(options) {
      const outDir = options.dir ? path.resolve(options.dir) : path.resolve(__dirname, 'dist');
      copyDirSync(contentRoot, path.join(outDir, 'content'));
    },
  };
}

function scanPublicAssets(publicRoot: string): string[] {
  const roots = ['icons', 'characters', 'pets', 'vehicles', 'world', 'fishing', 'items', 'layers'];
  const out: string[] = [];
  const walk = (dir: string, relPrefix: string) => {
    if (!fs.existsSync(dir)) return;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      const rel = relPrefix ? `${relPrefix}/${entry.name}` : entry.name;
      if (entry.isDirectory()) {
        walk(full, rel);
      } else if (/\.(webp|png|jpe?g)$/i.test(entry.name)) {
        out.push(rel);
      }
    }
  };
  for (const r of roots) {
    walk(path.join(publicRoot, r), r);
  }
  return out.sort();
}

function world2dAssetManifestPlugin(): Plugin {
  const publicRoot = path.resolve(__dirname, 'public');
  const manifestFile = path.resolve(__dirname, 'src/world2d/assetManifest.ts');
  const syncManifest = () => {
    const assets = scanPublicAssets(publicRoot);
    const content =
      `// Tự động đồng bộ bởi world2dAssetManifestPlugin (vite.config.ts) — danh sách asset .webp/.png hiện có trong public/.\n` +
      `export const WORLD2D_PUBLIC_ASSETS: readonly string[] = [\n` +
      assets.map((a) => `  ${JSON.stringify(a)},`).join('\n') +
      `\n] as const;\n`;
    const prev = fs.existsSync(manifestFile) ? fs.readFileSync(manifestFile, 'utf8') : '';
    if (prev !== content) {
      fs.writeFileSync(manifestFile, content, 'utf8');
    }
  };

  return {
    name: 'baobao-world2d-asset-manifest',
    buildStart() {
      syncManifest();
    },
    configureServer() {
      syncManifest();
    },
  };
}

export default defineConfig(({ command }) => {
  const isPreview = process.argv.includes('preview');
  const base = command === 'build' || isPreview ? (process.env.VITE_BASE || '/') : '/';
  return {
    base,
    plugins: [contentStaticPlugin(base), world2dAssetManifestPlugin()],
    build: {
      outDir: 'dist',
      sourcemap: false,
    },
  };
});
