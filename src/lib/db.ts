import fs from 'fs'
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
  // runs from .next/standalone, where the schema-relative `file:../db/...`
  // from the build does not resolve — pick the first base dir that actually
  // has the file (repo root during build/dev, standalone dir in production).
  const rawUrl = process.env.DATABASE_URL || 'file:./db/custom.db'
  if (rawUrl.startsWith('file:') && !path.isAbsolute(rawUrl.slice(5))) {
    const rel = rawUrl.slice(5)
    const bases = [process.cwd(), path.join(process.cwd(), '..'), path.join(process.cwd(), '..', '..')]
    for (const base of bases) {
      const abs = path.resolve(base, rel)
      if (fs.existsSync(abs)) {
        process.env.DATABASE_URL = `file:${abs}`
        break
      }
    }
  }

  return new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? [] : undefined,
  })
}

export const db = globalForPrisma.prisma ?? createPrismaClient()

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = db
