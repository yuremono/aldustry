import fs from 'fs/promises';
import path from 'path';
import { ensurePreviewInspectorScript } from '@/lib/utils/preview-inspector';

async function writeFileIfMissing(filePath: string, contents: string) {
  try {
    await fs.access(filePath);
    return;
  } catch {
    // continue
  }
  const dir = path.dirname(filePath);
  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(filePath, contents, 'utf8');
}

export async function scaffoldBasicNextApp(
  projectPath: string,
  projectId: string
) {
  await fs.mkdir(projectPath, { recursive: true });

  const packageJson = {
    name: projectId,
    private: true,
    version: '0.1.0',
    scripts: {
      dev: 'node scripts/run-dev.js',
      build: 'next build',
      start: 'next start',
      lint: 'next lint',
    },
    dependencies: {
      next: '15.1.0',
      react: '19.0.0',
      'react-dom': '19.0.0',
    },
    devDependencies: {
      typescript: '^5.7.2',
      '@types/react': '^19.0.0',
      '@types/node': '^22.10.0',
      eslint: '^9.17.0',
      'eslint-config-next': '15.1.0',
    },
  };

  await writeFileIfMissing(
    path.join(projectPath, 'package.json'),
    `${JSON.stringify(packageJson, null, 2)}\n`
  );

  await writeFileIfMissing(
    path.join(projectPath, 'next.config.js'),
    // Keep this free of experimental options: `next dev --turbopack` exits on unsupported ones such as typedRoutes
    `/** @type {import('next').NextConfig} */
const nextConfig = {};

module.exports = nextConfig;
`
  );

  await writeFileIfMissing(
    path.join(projectPath, 'tsconfig.json'),
    `{
  "compilerOptions": {
    "target": "ES2022",
    "lib": ["DOM", "DOM.Iterable", "ES2022"],
    "allowJs": false,
    "skipLibCheck": true,
    "strict": true,
    "forceConsistentCasingInFileNames": true,
    "noEmit": true,
    "esModuleInterop": true,
    "module": "ESNext",
    "moduleResolution": "Bundler",
    "resolveJsonModule": true,
    "isolatedModules": true,
    "jsx": "preserve",
    "incremental": true
  },
  "include": ["next-env.d.ts", "**/*.ts", "**/*.tsx"],
  "exclude": ["node_modules"]
}
`
  );

  await writeFileIfMissing(
    path.join(projectPath, 'next-env.d.ts'),
    `/// <reference types="next" />
/// <reference types="next/navigation-types/navigation" />
/// <reference types="next/image-types/global" />

// NOTE: This file should not be edited
// see https://nextjs.org/docs/basic-features/typescript for more information.
`
  );

  await writeFileIfMissing(
    path.join(projectPath, 'app/layout.tsx'),
    `import type { ReactNode } from 'react';
import './globals.css';

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        {children}
        {process.env.NODE_ENV !== 'production' ? (
          <script src="/__claudable_inspector.js" defer />
        ) : null}
      </body>
    </html>
  );
}
`
  );

  await writeFileIfMissing(
    path.join(projectPath, 'app/page.tsx'),
    `export default function Home() {
  return (
    <div style={{
      display: 'grid',
      gridTemplateRows: '20px 1fr 20px',
      alignItems: 'center',
      justifyItems: 'center',
      minHeight: '100vh',
      padding: '80px',
      gap: '64px',
      fontFamily: 'var(--font-geist-sans)',
    }}>
      <main style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '32px',
        gridRow: 2,
        alignItems: 'center',
      }}>
        <h1 style={{
          fontSize: '3rem',
          fontWeight: 600,
          textAlign: 'center',
        }}>
          Get started by editing
        </h1>
        <code style={{
          fontFamily: 'monospace',
          fontSize: '1rem',
          padding: '12px 20px',
          background: 'rgba(0, 0, 0, 0.05)',
          borderRadius: '8px',
        }}>
          app/page.tsx
        </code>
      </main>
      <footer style={{
        gridRow: 3,
        display: 'flex',
        gap: '24px',
        flexWrap: 'wrap',
        justifyContent: 'center',
      }}>
        <a
          href="https://nextjs.org/learn"
          target="_blank"
          rel="noopener noreferrer"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            textDecoration: 'none',
            color: 'inherit',
          }}
        >
          Learn →
        </a>
        <a
          href="https://vercel.com/templates"
          target="_blank"
          rel="noopener noreferrer"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            textDecoration: 'none',
            color: 'inherit',
          }}
        >
          Examples →
        </a>
        <a
          href="https://nextjs.org"
          target="_blank"
          rel="noopener noreferrer"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            textDecoration: 'none',
            color: 'inherit',
          }}
        >
          Next.js →
        </a>
      </footer>
    </div>
  );
}
`
  );

  await writeFileIfMissing(
    path.join(projectPath, 'app/globals.css'),
    `:root {
  color-scheme: light;
}

*,
*::before,
*::after {
  box-sizing: border-box;
}

body {
  margin: 0;
  min-height: 100vh;
}
`
  );

  await writeFileIfMissing(
    path.join(projectPath, 'scripts/run-dev.js'),
    `#!/usr/bin/env node

const { spawn } = require('child_process');
const path = require('path');

const projectRoot = path.join(__dirname, '..');
const isWindows = process.platform === 'win32';

function parseCliArgs(argv) {
  const passthrough = [];
  let preferredPort;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];

    if (arg === '--port' || arg === '-p') {
      const value = argv[i + 1];
      if (value && !value.startsWith('-')) {
        const parsed = Number.parseInt(value, 10);
        if (!Number.isNaN(parsed)) {
          preferredPort = parsed;
        }
        i += 1;
        continue;
      }
    } else if (arg.startsWith('--port=')) {
      const value = arg.slice('--port='.length);
      const parsed = Number.parseInt(value, 10);
      if (!Number.isNaN(parsed)) {
        preferredPort = parsed;
      }
      continue;
    } else if (arg.startsWith('-p=')) {
      const value = arg.slice('-p='.length);
      const parsed = Number.parseInt(value, 10);
      if (!Number.isNaN(parsed)) {
        preferredPort = parsed;
      }
      continue;
    }

    passthrough.push(arg);
  }

  return { preferredPort, passthrough };
}

function resolvePort(preferredPort) {
  const candidates = [
    preferredPort,
    process.env.PORT,
    process.env.WEB_PORT,
    process.env.PREVIEW_PORT_START,
    3100,
  ];

  for (const candidate of candidates) {
    if (candidate === undefined || candidate === null) {
      continue;
    }

    const numeric =
      typeof candidate === 'number'
        ? candidate
        : Number.parseInt(String(candidate), 10);

    if (!Number.isNaN(numeric) && numeric > 0 && numeric <= 65535) {
      return numeric;
    }
  }

  return 3100;
}

(async () => {
  const argv = process.argv.slice(2);
  const { preferredPort, passthrough } = parseCliArgs(argv);
  const port = resolvePort(preferredPort);
  const url =
    process.env.NEXT_PUBLIC_APP_URL || \`http://localhost:\${port}\`;

  process.env.PORT = String(port);
  process.env.WEB_PORT = String(port);
  process.env.NEXT_PUBLIC_APP_URL = url;

  console.log(\`🚀 Starting Next.js dev server on \${url}\`);

  const useTurbopack = process.env.CLAUDABLE_DISABLE_TURBOPACK !== '1';
  const nextDevArgs = ['next', 'dev', '--port', String(port)];
  if (useTurbopack && !passthrough.includes('--turbopack') && !passthrough.includes('--no-turbopack')) {
    nextDevArgs.push('--turbopack');
  }

  const child = spawn(
    'npx',
    [...nextDevArgs, ...passthrough],
    {
      cwd: projectRoot,
      stdio: 'inherit',
      shell: isWindows,
      env: {
        ...process.env,
        PORT: String(port),
        WEB_PORT: String(port),
        NEXT_PUBLIC_APP_URL: url,
        NEXT_TELEMETRY_DISABLED: '1',
      },
    }
  );

  child.on('exit', (code) => {
    if (typeof code === 'number' && code !== 0) {
      console.error(\`❌ Next.js dev server exited with code \${code}\`);
      process.exit(code);
    }
  });

  child.on('error', (error) => {
    console.error('❌ Failed to start Next.js dev server');
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
})();
`
  );

  await ensurePreviewInspectorScript(projectPath);
}

/**
 * 静的サイトの雛形。Next.js を使わず、content.json → build.mjs → index.html で作る。
 * プレビューは site-kit/dev.mjs（依存なし）が配信する。
 * 作り方の決まりは aldustry スキルを .claude/skills/ に写して AI に読ませる。
 */
export async function scaffoldStaticSite(projectPath: string, projectId: string) {
  await fs.mkdir(projectPath, { recursive: true });
  const kitDir = path.join(process.cwd(), 'site-kit');

  await writeFileIfMissing(
    path.join(projectPath, 'package.json'),
    `${JSON.stringify(
      { name: projectId, private: true, version: '0.1.0', type: 'module', scripts: { dev: 'node .site/dev.mjs', build: 'node build.mjs' } },
      null,
      2
    )}\n`
  );
  await fs.mkdir(path.join(projectPath, '.site'), { recursive: true });
  await fs.copyFile(path.join(kitDir, 'dev.mjs'), path.join(projectPath, '.site/dev.mjs'));

  // 同梱のスキル（scripts/sync-skill.sh で正本から写す）。ALDUSTRY_SKILL_DIR で差し替えられる
  const skillSrc = process.env.ALDUSTRY_SKILL_DIR || path.join(kitDir, 'skill');
  const skillDest = path.join(projectPath, '.claude', 'skills', 'aldustry');
  try {
    await fs.cp(skillSrc, skillDest, { recursive: true, dereference: true });
  } catch (error) {
    console.warn('[Scaffold] aldustry skill was not copied:', error);
  }

  await writeFileIfMissing(path.join(projectPath, 'AGENTS.md'), SITE_AGENTS_MD);
  await writeFileIfMissing(path.join(projectPath, 'CLAUDE.md'), '@AGENTS.md\n');
  // スキルとプレビュー用のスクリプトは作業の道具なので、依頼主の版の履歴に入れない
  await writeFileIfMissing(path.join(projectPath, '.gitignore'), 'node_modules/\n.history/\n.claude/\n.site/\n');
  await ensurePreviewInspectorScript(projectPath);
}

const SITE_AGENTS_MD = `# このフォルダ

依頼主のサイトを1つ作り、更新する場所。作り方は \`.claude/skills/aldustry/SKILL.md\` に従う。

- サイトのフォルダはこのフォルダ（\`--dir .\`）。スクリプトは \`node .claude/skills/aldustry/scripts/<名前> --dir .\` で実行する。
- プレビューはこの画面が自動で出す。\`serve.mjs\` は使わない。配信や開発サーバーを自分で立てない。\`content.json\` などを保存すると、プレビューが自動で書き出し直して再読み込みする。
- 控えと前に戻すは、この画面の「Version History」が受け持つ。\`history.mjs\` は使わない。
- 依存パッケージを入れない。React・Next.js・Tailwind などのフレームワークを使わない。
- 依頼主への報告に URL は書かない（プレビューは画面の右に出ている）。
- 公開は aldustry スキルの「公開する」に従い、\`publish.mjs\` で Cloudflare に出す。公開した URL は依頼主に伝える。
`;
