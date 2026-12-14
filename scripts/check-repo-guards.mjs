import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const skip = new Set(['node_modules', '.git', 'dist', '.next', 'coverage', 'backups']);
const failures = [];

function walk(directory) {
  for (const entry of readdirSync(directory)) {
    if (skip.has(entry)) {
      continue;
    }
    const fullPath = path.join(directory, entry);
    const stat = statSync(fullPath);
    if (stat.isDirectory()) {
      walk(fullPath);
      continue;
    }
    if (entry === '.env' || (entry.startsWith('.env.') && !entry.endsWith('.example'))) {
      failures.push(`${path.relative(root, fullPath)} must not be committed`);
    }
    if (stat.size > 1_000_000) {
      continue;
    }
    const text = readFileSync(fullPath, 'utf8');
    if (text.includes(['BEGIN', 'PRIVATE', 'KEY'].join(' ')) || text.includes(['BEGIN', 'RSA', 'PRIVATE', 'KEY'].join(' '))) {
      failures.push(`${path.relative(root, fullPath)} contains a private key`);
    }
    for (const line of text.split('\n')) {
      const match = line.match(/^\s*(?:export\s+)?SEED_ADMIN_PASSWORD=(.*)$/);
      const yamlMatch = line.match(/^\s*SEED_ADMIN_PASSWORD:\s*(.*)$/);
      const rawValue = match?.[1] ?? yamlMatch?.[1];
      if (rawValue === undefined) {
        continue;
      }
      const value = rawValue
        .trim()
        .replace(/,+$/, '')
        .replace(/^["']|["']$/g, '');
      const allowed =
        value === '' ||
        value === 'change-me' ||
        value === 'replace_with_a_long_random_password' ||
        value.startsWith('${SEED_ADMIN_PASSWORD');
      if (!allowed) {
        failures.push(`${path.relative(root, fullPath)} sets SEED_ADMIN_PASSWORD to a real value`);
      }
    }
  }
}

walk(root);

const compose = readFileSync(path.join(root, 'infra/docker-compose.yml'), 'utf8');
const pinned = compose.split('twentycrm/twenty:v2.70.0').length - 1;
if (pinned < 2) {
  failures.push('infra/docker-compose.yml must pin twentycrm/twenty:v2.70.0 for server and worker');
}
if (/twentycrm\/twenty:(latest|main)\b/.test(compose)) {
  failures.push('infra/docker-compose.yml points Twenty at latest or main');
}

const decisions = readFileSync(path.join(root, 'docs/DECISIONS.md'), 'utf8');
if (!decisions.includes('v2.70.0')) {
  failures.push('docs/DECISIONS.md must record the Twenty pin');
}

if (failures.length > 0) {
  console.error(failures.join('\n'));
  process.exit(1);
}

console.log('Repo guards passed.');
