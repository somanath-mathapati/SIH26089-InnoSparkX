const { spawn } = require('node:child_process');

const processes = [
  { name: 'server', command: 'npm run dev --prefix server' },
  { name: 'client', command: 'npm run dev --prefix client' },
];

const children = processes.map(({ name, command }) => {
  const child = spawn(command, { stdio: 'inherit', shell: true });
  child.on('exit', (code) => {
    if (code && code !== 0) {
      console.error(`[${name}] exited with code ${code}`);
    }
  });
  return child;
});

function shutdown() {
  for (const child of children) {
    if (!child.killed) {
      child.kill('SIGINT');
    }
  }
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
