import fs from 'node:fs'
import path from 'node:path'
import bcrypt from 'bcryptjs'
import dotenv from 'dotenv'
import { pool } from './db.js'

dotenv.config()

async function main() {
  const sql = fs.readFileSync(path.join(process.cwd(), 'src', 'schema.sql'), 'utf8')
  await pool.query(sql)

  const email = process.env.ADMIN_EMAIL!
  const password = process.env.ADMIN_PASSWORD!
  const hash = await bcrypt.hash(password, 10)

  await pool.query(
    `INSERT INTO admins (email, password_hash)
     VALUES ($1, $2)
     ON CONFLICT (email) DO NOTHING`,
    [email, hash],
  )

  console.log('Schema created and admin seeded:', email)
  await pool.end()
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})