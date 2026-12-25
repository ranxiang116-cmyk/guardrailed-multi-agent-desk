#!/usr/bin/env node
/**
 * Zero-dependency Pre-Push Privacy & Secret Airlock
 * Usage:
 *   node pre-push-privacy-gate.mjs --mode git --policy ./privacy-policy.json [--cwd .]
 *   node pre-push-privacy-gate.mjs --mode dir --target ./submission --policy ./privacy-policy.json
 */
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

function parseArgs(argv) {
  const args = { mode: 'dir', target: '.', cwd: process.cwd(), policy: '' };
  for (let i = 2; i < argv.length; i++) {
    const k = argv[i];
    if (k === '--mode') args.mode = argv[++i];
    else if (k === '--target') args.target = argv[++i];
    else if (k === '--cwd') args.cwd = argv[++i];
    else if (k === '--policy') args.policy = argv[++i];
  }
  return args;
}

const BUILTIN_PATTERNS = [
  { name: 'PERSONAL_EMAIL', regex: /[\w.+-]+@(gmail|outlook|hotmail|yahoo|qq|163|126|foxmail)\.com/i },
  { name: 'WORKSTATION_MAC_PATH', regex: /\/Users\/[a-zA-Z0-9._-]+\// },
  { name: 'WORKSTATION_LINUX_PATH', regex: /\/home\/[a-zA-Z0-9._-]+\// },
  { name: 'WORKSTATION_WIN_PATH', regex: /[A-Za-z]:\\Users\\[a-zA-Z0-9._-]+\\/ },
  { name: 'OPENAI_OR_STRIPE_KEY', regex: /\b(?:sk-[a-zA-Z0-9]{20,}|sk_live_[a-zA-Z0-9]{16,})\b/ },
  { name: 'GITHUB_PAT', regex: /\b(?:ghp_[a-zA-Z0-9]{30,}|github_pat_[a-zA-Z0-9_]{30,})\b/ },
  { name: 'AWS_ACCESS_KEY', regex: /\bAKIA[0-9A-Z]{16}\b/ },
  { name: 'PRIVATE_KEY_PEM', regex: /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/ }
];

function scanContent(label, text, policy) {
  const findings = [];
  for (const literal of policy.forbidden_literals || []) {
    if (!literal || literal.startsWith('REPLACE_WITH_')) continue;
    if (text.includes(literal)) {
      findings.push({ file: label, rule: `FORBIDDEN_LITERAL:${literal}` });
    }
  }
  for (const pat of BUILTIN_PATTERNS) {
    if (pat.regex.test(text)) {
      findings.push({ file: label, rule: pat.name });
    }
  }
  return findings;
}

function walkDir(dir, policy, acc = []) {
  const ignore = new Set(policy.ignore_dirs || ['.git', 'node_modules']);
  const exts = new Set(policy.scan_extensions || ['.md', '.json', '.js', '.mjs', '.ts', '.py', '.html', '.css']);
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (ignore.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkDir(full, policy, acc);
    } else if (exts.has(path.extname(entry.name).toLowerCase())) {
      acc.push(full);
    }
  }
  return acc;
}

function main() {
  const args = parseArgs(process.argv);
  const policy = args.policy && fs.existsSync(args.policy)
    ? JSON.parse(fs.readFileSync(args.policy, 'utf8'))
    : { forbidden_literals: [], scan_extensions: ['.md', '.json', '.js', '.mjs', '.ts', '.html', '.css'] };

  let findings = [];

  if (args.mode === 'git') {
    const email = execSync('git config user.email', { cwd: args.cwd, encoding: 'utf8' }).trim();
    if (policy.expected_git_email && !policy.expected_git_email.startsWith('your-handle@') && email !== policy.expected_git_email) {
      console.error(`BLOCKED: git user.email (${email}) !== expected (${policy.expected_git_email})`);
      process.exit(2);
    }
    const diff = execSync('git diff --cached; git diff', { cwd: args.cwd, encoding: 'utf8', maxBuffer: 20 * 1024 * 1024 });
    findings = scanContent('git-diff', diff, policy);
  } else {
    const targetPath = path.resolve(args.target);
    const files = walkDir(targetPath, policy);
    for (const file of files) {
      // Skip scanning this script itself for regex definitions
      if (path.basename(file) === 'pre-push-privacy-gate.mjs') continue;
      const content = fs.readFileSync(file, 'utf8');
      findings.push(...scanContent(path.relative(targetPath, file), content, policy));
    }
  }

  if (findings.length > 0) {
    console.error('BLOCKED_PRIVACY_LEAK:');
    for (const f of findings) {
      console.error(`  - [${f.rule}] ${f.file}`);
    }
    process.exit(3);
  }

  console.log(`PRIVACY_AIRLOCK_OK mode=${args.mode} target=${args.mode === 'git' ? args.cwd : args.target}`);
}

main();
