import express from 'express'
import cors from 'cors'
import bcrypt from 'bcryptjs'
import dotenv from 'dotenv'
import { pool } from './db.js'
import { requireAdmin, signToken, type AuthRequest } from './auth.js'

dotenv.config()

const app = express()
const PORT = Number(process.env.PORT) || 4000

app.use(cors())
app.use(express.json())

const SERVICES = [
  'General Consultation',
  'Dental Checkup',
  'Physiotherapy',
  'Blood Test / Lab',
  'Follow-up Visit',
]

const VALID_STATUSES = ['pending', 'confirmed', 'done', 'cancelled']

app.get('/health', (_req, res) => {
  res.json({ ok: true })
})

app.get('/api/services', (_req, res) => {
  res.json({ services: SERVICES })
})

// Public: submit a booking
app.post('/api/bookings', async (req, res) => {
  try {
    const { name, phone, service, preferred_date, notes } = req.body ?? {}

    if (!name || typeof name !== 'string' || !name.trim()) {
      res.status(400).json({ error: 'Name is required' })
      return
    }
    if (!phone || typeof phone !== 'string' || !phone.trim()) {
      res.status(400).json({ error: 'Phone is required' })
      return
    }
    if (!service || !SERVICES.includes(service)) {
      res.status(400).json({ error: 'Valid service is required' })
      return
    }
    if (!preferred_date || !/^\d{4}-\d{2}-\d{2}$/.test(preferred_date)) {
      res.status(400).json({ error: 'preferred_date must be YYYY-MM-DD' })
      return
    }

    const result = await pool.query(
      `INSERT INTO bookings (name, phone, service, preferred_date, notes)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, name, phone, service, preferred_date::text AS preferred_date, notes, status, created_at`,
      [name.trim(), phone.trim(), service, preferred_date, typeof notes === 'string' ? notes.trim() : ''],
    )

    res.status(201).json({ booking: result.rows[0] })
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'Failed to create booking' })
  }
})

// Admin login
app.post('/api/admin/login', async (req, res) => {
  try {
    const { email, password } = req.body ?? {}
    if (!email || !password) {
      res.status(400).json({ error: 'Email and password are required' })
      return
    }

    const result = await pool.query(
      `SELECT id, email, password_hash FROM admins WHERE email = $1`,
      [email],
    )
    const admin = result.rows[0]
    if (!admin) {
      res.status(401).json({ error: 'Invalid credentials' })
      return
    }

    const valid = await bcrypt.compare(password, admin.password_hash)
    if (!valid) {
      res.status(401).json({ error: 'Invalid credentials' })
      return
    }

    const token = signToken({ id: admin.id, email: admin.email })
    res.json({ token, admin: { id: admin.id, email: admin.email } })
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'Login failed' })
  }
})

// Protected: list bookings
app.get('/api/admin/bookings', requireAdmin, async (req: AuthRequest, res) => {
  try {
    const status = typeof req.query.status === 'string' ? req.query.status : ''
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : ''

    const conditions: string[] = []
    const params: unknown[] = []

    if (status && VALID_STATUSES.includes(status)) {
      params.push(status)
      conditions.push(`status = $${params.length}`)
    }
    if (q) {
      params.push(`%${q}%`)
      conditions.push(`(name ILIKE $${params.length} OR phone ILIKE $${params.length} OR service ILIKE $${params.length})`)
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : ''

    const result = await pool.query(
      `SELECT id, name, phone, service, preferred_date::text AS preferred_date, notes, status, created_at
       FROM bookings
       ${where}
       ORDER BY created_at DESC
       LIMIT 100`,
      params,
    )

    res.json({ bookings: result.rows })
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'Failed to load bookings' })
  }
})

// Protected: update booking status
app.patch('/api/admin/bookings/:id/status', requireAdmin, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id)
    const { status } = req.body ?? {}

    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid booking id' })
      return
    }
    if (!VALID_STATUSES.includes(status)) {
      res.status(400).json({ error: 'Invalid status' })
      return
    }

    const result = await pool.query(
      `UPDATE bookings SET status = $1 WHERE id = $2
       RETURNING id, name, phone, service, preferred_date::text AS preferred_date, notes, status, created_at`,
      [status, id],
    )

    if (result.rowCount === 0) {
      res.status(404).json({ error: 'Booking not found' })
      return
    }

    res.json({ booking: result.rows[0] })
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'Failed to update status' })
  }
})

app.listen(PORT, () => {
  console.log(`ClinicFlow API running on http://localhost:${PORT}`)
})