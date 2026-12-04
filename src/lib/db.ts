import fs from 'fs'
import os from 'os'
import path from 'path'
import { PrismaClient } from '@prisma/client'

/**
 * Database client with automatic Turso (libSQL) support.
 *
 * - LOCAL DEV: no env vars needed → uses SQLite file (DATABASE_URL)
 * - PRODUCTION (Netlify etc.): set TURSO_DATABASE_URL + TURSO_AUTH_TOKEN
 *   → routes all queries through the Turso remote database
 *
 * Turso is required for production because serverless platforms
 * (Netlify/Vercel) have ephemeral filesystems — a local SQLite file
 * cannot persist admin edits or leads there.
 */

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined
}

function createPrismaClient(): PrismaClient {
  const tursoUrl = process.env.TURSO_DATABASE_URL
  const tursoToken = process.env.TURSO_AUTH_TOKEN

  if (tursoUrl) {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { PrismaLibSQL } = require('@prisma/adapter-libsql')
    const adapter = new PrismaLibSQL({ url: tursoUrl, authToken: tursoToken })
    return new PrismaClient({
      adapter,
      log: process.env.NODE_ENV === 'development' ? [] : undefined,
    })
  }

  // Resolve a relative SQLite path to an absolute one. The standalone server
  // can be started from different dirs per host (app root vs
  // .next/standalone), so try the schema-relative `file:../db/...` AND the
  // stripped `db/...` against a few base dirs and keep the first that exists.
  const rawUrl = process.env.DATABASE_URL || 'file:./db/custom.db'
  if (rawUrl.startsWith('file:') && !path.isAbsolute(rawUrl.slice(5))) {
    const rel = rawUrl.slice(5)
    const stripped = rel.replace(/^(?:\.\.?\/)+/, '')
    const bases = [process.cwd(), path.join(process.cwd(), '..'), path.join(process.cwd(), '..', '..')]
    const candidates = bases.flatMap((base) => [path.resolve(base, rel), path.resolve(base, stripped)])
    const found = candidates.find((candidate) => fs.existsSync(candidate))
    if (found) process.env.DATABASE_URL = `file:${found}`
  }

  // Production (Hostinger etc.): every publish creates a fresh version dir,
  // so a DB resolved inside it would reset products/inquiries/media on each
  // deploy. Keep the live database in a stable per-user data dir instead and
  // seed it from the bundled copy on first run (media lives in the DB, so
  // this also preserves uploads). Set AUREXA_DATA_DIR to override the dir.
  const prodUrl = process.env.DATABASE_URL || ''
  if (process.env.NODE_ENV === 'production' && prodUrl.startsWith('file:')) {
    const bundledDb = path.resolve(process.cwd(), prodUrl.slice(5))
    if (fs.existsSync(bundledDb)) {
      const dataDir = process.env.AUREXA_DATA_DIR || path.join(os.homedir(), 'aurexa-data')
      const liveDb = path.join(dataDir, 'custom.db')
      if (!fs.existsSync(liveDb)) {
        try {
          fs.mkdirSync(dataDir, { recursive: true })
          fs.copyFileSync(bundledDb, liveDb)
          for (const side of ['-wal', '-shm']) {
            if (fs.existsSync(bundledDb + side)) fs.copyFileSync(bundledDb + side, liveDb + side)
          }
        } catch {
          // data dir not writable — fall back to the bundled copy
        }
      }
      if (fs.existsSync(liveDb)) process.env.DATABASE_URL = `file:${liveDb}`
    }
  }

  return new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? [] : undefined,
  })
}

export const db = globalForPrisma.prisma ?? createPrismaClient()

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = db
