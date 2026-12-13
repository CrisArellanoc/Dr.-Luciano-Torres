const { createServer } = require('node:http')
const { readFile, mkdir } = require('node:fs/promises')
const { join, dirname, resolve } = require('node:path')
const { randomBytes, randomUUID, scryptSync, timingSafeEqual, createHash } = require('node:crypto')
const { DatabaseSync } = require('node:sqlite')
const M = require('./public/model')

const demo = process.argv.includes('--demo')
const port = Number(process.env.CLINIC_PORT || 4173)
const databasePath = resolve(process.env.CLINIC_DB_PATH || join(__dirname, '.data', 'consultorio.sqlite'))
const publicRoot = join(__dirname, 'public')
const types = {
  '/': ['index.html', 'text/html; charset=utf-8'],
  '/index.html': ['index.html', 'text/html; charset=utf-8'],
  '/app.js': ['app.js', 'text/javascript; charset=utf-8'],
  '/model.js': ['model.js', 'text/javascript; charset=utf-8'],
  '/surgery.js': ['surgery.js', 'text/javascript; charset=utf-8'],
  '/assets/formato-ug.js': ['assets/formato-ug.js', 'text/javascript; charset=utf-8'],
  '/assets/pdf-lib.min.js': ['assets/pdf-lib.min.js', 'text/javascript; charset=utf-8'],
  '/assets/LICENSE.md': ['assets/LICENSE.md', 'text/plain; charset=utf-8'],
  '/styles.css': ['styles.css', 'text/css; charset=utf-8'],
  '/assets/logo.png': ['assets/logo.png', 'image/png'],
  '/assets/manos.webp': ['assets/manos.webp', 'image/webp'],
}
const sessionAge = 8 * 60 * 60
const sessions = new Map()
const sessionName = 'consultorio_session'
let retryAfter = 0
let failures = 0
let db

class HttpError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

function send(res, status, body, type = 'application/json; charset=utf-8') {
  res.writeHead(status, {
    'Content-Type': type,
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'no-referrer',
    'Content-Security-Policy': "default-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
  })
  res.end(type.startsWith('application/json') ? JSON.stringify(body) : body)
}

function read(key) {
  const record = db.prepare('SELECT value FROM settings WHERE key = ?').get(key)
  return record ? JSON.parse(record.value) : null
}

function write(key, value) {
  db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value')
    .run(key, JSON.stringify(value))
}

function transaction(action) {
  db.exec('BEGIN IMMEDIATE')
  try {
    const result = action()
    db.exec('COMMIT')
    return result
  } catch (error) {
    db.exec('ROLLBACK')
    throw error
  }
}

const hashToken = (token) => createHash('sha256').update(token).digest('hex')

function tokenFrom(req) {
  return req.headers.cookie?.match(new RegExp('(?:^|;\\s*)' + sessionName + '=([a-f0-9]{64})(?:;|$)'))?.[1]
}

function validSession(req) {
  const token = tokenFrom(req)
  if (!token) return false
  const key = hashToken(token)
  const expires = sessions.get(key)
  if (expires > Date.now()) return true
  sessions.delete(key)
  return false
}

function setCookie(res, token, age) {
  res.setHeader('Set-Cookie', `${sessionName}=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${age}`)
}

function grantSession(req, res) {
  const previous = tokenFrom(req)
  if (previous) sessions.delete(hashToken(previous))
  for (const [key, expires] of sessions) {
    if (expires <= Date.now()) sessions.delete(key)
  }
  const token = randomBytes(32).toString('hex')
  sessions.set(hashToken(token), Date.now() + sessionAge * 1000)
  setCookie(res, token, sessionAge)
}

async function parseBody(req) {
  if (!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type'] || '')) {
    throw new HttpError(415, 'Envía los datos en formato JSON.')
  }
  const chunks = []
  let size = 0
  for await (const chunk of req) {
    size += chunk.length
    if (size > 96 * 1024) throw new HttpError(413, 'La información es demasiado extensa.')
    chunks.push(chunk)
  }
  try {
    const body = JSON.parse(Buffer.concat(chunks).toString('utf8'))
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw new Error()
    return body
  } catch {
    throw new HttpError(400, 'La solicitud no es válida.')
  }
}

function createPassword(value) {
  if (typeof value !== 'string' || value.length < 12 || value.length > 128 || !value.trim()) {
    throw new HttpError(400, 'Usa una contraseña de entre 12 y 128 caracteres.')
  }
  const salt = randomBytes(16).toString('hex')
  return { salt, digest: scryptSync(value, salt, 64).toString('hex') }
}

function verifyPassword(value, credential) {
  if (retryAfter > Date.now()) throw new HttpError(429, 'Demasiados intentos. Espera un minuto y vuelve a intentarlo.')
  if (typeof value !== 'string' || value.length > 128 || !credential
      || !timingSafeEqual(scryptSync(value, credential.salt, 64), Buffer.from(credential.digest, 'hex'))) {
    failures += 1
    if (failures >= 5) {
      retryAfter = Date.now() + 60_000
      failures = 0
    }
    throw new HttpError(403, 'La contraseña es incorrecta.')
  }
  failures = 0
}

async function api(req, res, path) {
  if (req.method === 'GET' && path === '/api/session') {
    send(res, 200, demo ? { mode: 'demo' } : {
      mode: 'private', authenticated: validSession(req), setup: !read('credential'),
    })
    return
  }
  if (demo) throw new HttpError(404, 'La ruta no existe.')
  if (req.method === 'POST' && req.headers.origin !== 'http://' + req.headers.host) {
    throw new HttpError(403, 'El origen de la solicitud no está autorizado.')
  }
  if (req.method === 'POST' && (path === '/api/login' || path === '/api/setup')) {
    const { password } = await parseBody(req)
    if (path === '/api/setup') {
      transaction(() => {
        if (read('credential')) throw new HttpError(409, 'El acceso ya está configurado. Recarga la página para ingresar.')
        write('credential', createPassword(password))
      })
    } else {
      verifyPassword(password, read('credential'))
    }
    grantSession(req, res)
    send(res, 200, { ok: true })
    return
  }
  if (req.method === 'POST' && path === '/api/logout') {
    const token = tokenFrom(req)
    if (token) sessions.delete(hashToken(token))
    setCookie(res, '', 0)
    send(res, 200, { ok: true })
    return
  }
  if (!validSession(req)) throw new HttpError(401, 'Ingresa al consultorio para continuar.')
  if (req.method === 'GET' && path === '/api/data') {
    send(res, 200, read('clinic') || M.emptyState())
    return
  }
  if (req.method === 'POST' && path === '/api/command') {
    const command = await parseBody(req)
    if (!validSession(req)) throw new HttpError(401, 'Ingresa al consultorio para continuar.')
    const result = transaction(() => {
      const updated = M.apply(read('clinic') || M.emptyState(), command, { id: randomUUID() })
      write('clinic', updated.state)
      return updated
    })
    send(res, 200, result)
    return
  }
  throw new HttpError(404, 'La ruta no existe.')
}

async function start() {
  if (!demo) {
    await mkdir(dirname(databasePath), { recursive: true, mode: 0o700 })
    db = new DatabaseSync(databasePath)
    db.exec('PRAGMA busy_timeout = 5000; CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL) STRICT')
  }
  const server = createServer({ requestTimeout: 20_000 }, async (req, res) => {
    try {
      if (!['localhost:' + port, '127.0.0.1:' + port].includes(req.headers.host)) {
        throw new HttpError(403, 'Abre el consultorio desde la dirección local indicada.')
      }
      const path = new URL(req.url, 'http://127.0.0.1').pathname
      if (path.startsWith('/api/')) {
        await api(req, res, path)
        return
      }
      if (req.method !== 'GET' || !Object.hasOwn(types, path)) throw new HttpError(404, 'La ruta no existe.')
      const [file, type] = types[path]
      send(res, 200, await readFile(join(publicRoot, file)), type)
    } catch (error) {
      if (res.headersSent || res.destroyed) return
      if (error instanceof HttpError) send(res, error.status, { error: error.message })
      else if (error instanceof M.ValidationError) send(res, 400, { error: error.message })
      else {
        console.error('Error interno del consultorio', error.code || error.name)
        send(res, 500, { error: 'No se pudo completar la solicitud.' })
      }
    }
  })
  server.listen(port, '127.0.0.1', () => {
    console.log(`Consultorio del Dr. Luciano Torres · ${demo ? 'Demostración' : 'Modo privado'}`)
    console.log(`http://127.0.0.1:${port}`)
  })
}

start().catch((error) => {
  console.error('No se pudo iniciar el consultorio:', error.message)
  process.exitCode = 1
})
