import { spawn } from 'node:child_process'
import path from 'node:path'

const [, , action = 'dev', mode = 'mock', ...extraArgs] = process.argv

const viteBin = path.resolve(process.cwd(), 'node_modules', 'vite', 'bin', 'vite.js')

const env = { ...process.env }
if (mode === 'mock') {
  env.VITE_API_MODE = 'mock'
  env.VITE_API_URL = ''
} else if (mode === 'http') {
  env.VITE_API_MODE = 'http'
}

const viteArgs = action === 'dev' ? [...extraArgs] : [action, ...extraArgs]

if (mode === 'mock') {
  console.log(`[EDULYTICS] Executando Vite (${action}) em modo 100% LOCAL MOCK (sem AWS/API externa).`)
} else {
  console.log(`[EDULYTICS] Executando Vite (${action}) em modo HTTP integrado (${env.VITE_API_URL || 'mesma origem'}).`)
}

const child = spawn(process.execPath, [viteBin, ...viteArgs], {
  stdio: 'inherit',
  env,
})

child.on('exit', (code, signal) => {
  if (signal) {
    process.kill(process.pid, signal)
    return
  }
  process.exit(code ?? 0)
})
