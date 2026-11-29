import { existsSync } from 'node:fs';
import { spawn } from 'node:child_process';
import path from 'node:path';
import process from 'node:process';

const root = path.resolve(process.cwd());
const backend = path.join(root, 'backend');
const windowsPython = path.join(backend, '.venv', 'Scripts', 'python.exe');
const unixPython = path.join(backend, '.venv', 'bin', 'python');
const python = existsSync(windowsPython) ? windowsPython : existsSync(unixPython) ? unixPython : 'python';

const child = spawn(python, ['-m', 'uvicorn', 'main:app', '--reload', '--port', '8000'], {
  cwd: backend,
  stdio: 'inherit',
  shell: false,
});

child.on('exit', (code) => process.exit(code ?? 0));
