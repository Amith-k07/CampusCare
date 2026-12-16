import { Router } from 'express'
import { z } from 'zod'
import { requireUser, type AuthenticatedRequest } from '../middleware/auth.js'
import { serviceClient } from '../lib/supabase.js'

const router = Router()
const schema = z.object({ latitude: z.number().finite().optional(), longitude: z.number().finite().optional(), shareLocation: z.boolean() })
router.post('/', requireUser, async (request: AuthenticatedRequest, response) => {
  if (!serviceClient) return response.status(503).json({ error: 'Server configuration is incomplete.' })
  const parsed = schema.safeParse(request.body); if (!parsed.success) return response.status(400).json({ error: 'Invalid SOS request.' })
  const { shareLocation, latitude, longitude } = parsed.data
  if (shareLocation && (latitude === undefined || longitude === undefined)) return response.status(400).json({ error: 'Location permission was not granted.' })
  const { data, error } = await serviceClient.from('sos_alerts').insert({ reporter_id: request.userId, latitude: shareLocation ? latitude : null, longitude: shareLocation ? longitude : null, location_shared_at: shareLocation ? new Date().toISOString() : null, delivery_status: 'created' }).select('id, delivery_status, created_at').single()
  if (error) return response.status(500).json({ error: 'Unable to create SOS alert.' })
  return response.status(201).json({ alert: data, emergencyNumber: '112', notice: 'No responder acknowledgement has been recorded. Call 112 for immediate assistance.' })
})
export default router
