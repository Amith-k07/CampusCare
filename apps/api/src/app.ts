import cors from 'cors'
import express from 'express'
import helmet from 'helmet'
import rateLimit from 'express-rate-limit'
import complaintRouter from './routes/complaints.js'
import sosRouter from './routes/sos.js'

export const app = express()
app.use(helmet())
app.use(cors({ origin: process.env.WEB_ORIGIN ?? 'http://localhost:5173', credentials: true }))
app.use(express.json({ limit: '1mb' }))
app.use('/api', rateLimit({ windowMs: 15 * 60 * 1000, max: 100, standardHeaders: true, legacyHeaders: false }))
app.get('/api/health', (_request, response) => response.status(200).json({ status: 'ok' }))
app.use('/api/complaints', complaintRouter)
app.use('/api/sos', sosRouter)
