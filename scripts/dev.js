const { spawn } = require('node:child_process');

const processes = [
  { name: 'server', cmd: 'npm', args: ['run', 'dev', '--prefix', 'server'] },
  { name: 'client', cmd: 'npm', args: ['run', 'dev', '--prefix', 'client'] },
];

const children = processes.map(({ name, cmd, args }) => {
  const child = spawn(cmd, args, { stdio: 'inherit', shell: true });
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
