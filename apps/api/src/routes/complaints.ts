import { Router } from 'express'
import multer from 'multer'
import { unlink } from 'node:fs/promises'
import { z } from 'zod'
import { requireUser, type AuthenticatedRequest } from '../middleware/auth.js'
import { serviceClient } from '../lib/supabase.js'

const router = Router()
const upload = multer({ dest: '/private/tmp', limits: { fileSize: 314572800, files: 5 } })
const reportSchema = z.object({ mode: z.enum(['anonymous', 'confidential']), category: z.enum(['ragging', 'harassment', 'bullying', 'teasing', 'threats', 'other_misconduct']), incidentDate: z.string().date(), incidentLocation: z.string().trim().min(2).max(300), description: z.string().trim().min(20).max(12000), aiConsent: z.literal(true), preferredOfficialId: z.string().uuid().optional() })
const messageSchema = z.object({ body: z.string().trim().min(1).max(5000), trackingSecret: z.string().uuid().optional() })

function requireService(response: import('express').Response) { if (!serviceClient) { response.status(503).json({ error: 'Server storage configuration is incomplete.' }); return false } return true }
async function privateAiAdvice(description: string) {
  try {
    const response = await fetch(`${process.env.AI_SERVICE_URL ?? 'http://localhost:8000'}/analyze`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ description }), signal: AbortSignal.timeout(3000) })
    if (!response.ok) return null
    return await response.json() as { suggested_category: string; suggested_severity: string; summary: string }
  } catch { return null }
}
async function complaintAccess(complaintId: string, userId: string, trackingSecret?: string) {
  const { data: complaint } = await serviceClient!.from('complaints').select('id, reporter_id, tracking_secret').eq('id', complaintId).maybeSingle()
  if (!complaint) return { complaint: null, kind: null }
  const { data: assignment } = await serviceClient!.from('complaint_assignments').select('official_id').eq('complaint_id', complaintId).eq('official_id', userId).maybeSingle()
  if (assignment) return { complaint, kind: 'official' as const }
  if (complaint.reporter_id === userId) return { complaint, kind: 'student' as const }
  if (complaint.reporter_id === null && trackingSecret === complaint.tracking_secret) return { complaint, kind: 'anonymous' as const }
  return { complaint: null, kind: null }
}

router.post('/', requireUser, async (request: AuthenticatedRequest, response) => {
  if (!requireService(response)) return
  const parsed = reportSchema.safeParse(request.body)
  if (!parsed.success) return response.status(400).json({ error: 'Invalid complaint data.', details: parsed.error.flatten() })
  const report = parsed.data
  if (report.preferredOfficialId) {
    const { data: official } = await serviceClient!.from('profiles').select('id').eq('id', report.preferredOfficialId).eq('role', 'official').eq('is_authorized_official', true).maybeSingle()
    if (!official) return response.status(400).json({ error: 'The selected official is unavailable.' })
  }
  const { data: complaint, error } = await serviceClient!.from('complaints').insert({ mode: report.mode, category: report.category, incident_date: report.incidentDate, incident_location: report.incidentLocation, description: report.description, reporter_id: report.mode === 'confidential' ? request.userId : null, ai_consent_at: new Date().toISOString() }).select('id, tracking_id, tracking_secret').single()
  if (error || !complaint) return response.status(500).json({ error: 'Unable to create complaint.' })
  const advice = await privateAiAdvice(report.description)
  if (advice) await serviceClient!.from('complaints').update({ suggested_category: advice.suggested_category, ai_severity: advice.suggested_severity, ai_summary: advice.summary }).eq('id', complaint.id)
  if (report.preferredOfficialId) await serviceClient!.from('complaint_assignments').insert({ complaint_id: complaint.id, official_id: report.preferredOfficialId, assigned_by: request.userId })
  await serviceClient!.from('complaint_activity_logs').insert({ complaint_id: complaint.id, actor_id: report.mode === 'confidential' ? request.userId : null, event_type: 'complaint_submitted' })
  return response.status(201).json({ id: complaint.id, trackingId: complaint.tracking_id, trackingSecret: complaint.tracking_secret })
})

router.get('/mine', requireUser, async (request: AuthenticatedRequest, response) => {
  if (!requireService(response)) return
  const { data, error } = await serviceClient!.from('complaints').select('id, tracking_id, category, mode, status, created_at, updated_at').eq('reporter_id', request.userId!).order('created_at', { ascending: false })
  if (error) return response.status(500).json({ error: 'Unable to load complaints.' })
  return response.json({ complaints: data })
})

router.get('/officials', requireUser, async (_request, response) => {
  if (!requireService(response)) return
  const { data, error } = await serviceClient!.from('profiles').select('id, full_name, department').eq('role', 'official').eq('is_authorized_official', true).order('full_name')
  if (error) return response.status(500).json({ error: 'Unable to load the official directory.' })
  return response.json({ officials: data })
})

router.get('/:complaintId/messages', requireUser, async (request: AuthenticatedRequest, response) => {
  if (!requireService(response)) return
  const id = z.string().uuid().safeParse(request.params.complaintId); if (!id.success) return response.status(400).json({ error: 'Invalid complaint ID.' })
  const access = await complaintAccess(id.data, request.userId!, request.header('x-tracking-secret'))
  if (!access.complaint) return response.status(403).json({ error: 'You cannot access this conversation.' })
  const { data, error } = await serviceClient!.from('messages').select('id, sender_kind, body, created_at').eq('complaint_id', id.data).order('created_at')
  if (error) return response.status(500).json({ error: 'Unable to load messages.' })
  return response.json({ messages: data })
})

router.post('/:complaintId/messages', requireUser, async (request: AuthenticatedRequest, response) => {
  if (!requireService(response)) return
  const id = z.string().uuid().safeParse(request.params.complaintId); const parsed = messageSchema.safeParse(request.body)
  if (!id.success || !parsed.success) return response.status(400).json({ error: 'Invalid message.' })
  const access = await complaintAccess(id.data, request.userId!, parsed.data.trackingSecret)
  if (!access.complaint || !access.kind) return response.status(403).json({ error: 'You cannot send a message for this complaint.' })
  const { data, error } = await serviceClient!.from('messages').insert({ complaint_id: id.data, sender_id: access.kind === 'anonymous' ? null : request.userId, sender_kind: access.kind, body: parsed.data.body }).select('id, sender_kind, body, created_at').single()
  if (error) return response.status(500).json({ error: 'Unable to send message.' })
  await serviceClient!.from('complaint_activity_logs').insert({ complaint_id: id.data, actor_id: access.kind === 'anonymous' ? null : request.userId, event_type: 'message_sent' })
  return response.status(201).json({ message: data })
})

router.get('/:complaintId/discussions', requireUser, async (request: AuthenticatedRequest, response) => {
  if (!requireService(response)) return
  const id = z.string().uuid().safeParse(request.params.complaintId); if (!id.success) return response.status(400).json({ error: 'Invalid complaint ID.' })
  const access = await complaintAccess(id.data, request.userId!); if (access.kind !== 'official') return response.status(403).json({ error: 'Official assignment required.' })
  const { data, error } = await serviceClient!.from('committee_discussions').select('id, body, created_at').eq('complaint_id', id.data).order('created_at')
  if (error) return response.status(500).json({ error: 'Unable to load discussion.' }); return response.json({ discussions: data })
})

router.post('/:complaintId/discussions', requireUser, async (request: AuthenticatedRequest, response) => {
  if (!requireService(response)) return
  const id = z.string().uuid().safeParse(request.params.complaintId); const parsed = messageSchema.safeParse(request.body)
  if (!id.success || !parsed.success) return response.status(400).json({ error: 'Invalid discussion message.' })
  const access = await complaintAccess(id.data, request.userId!); if (access.kind !== 'official') return response.status(403).json({ error: 'Official assignment required.' })
  const { data, error } = await serviceClient!.from('committee_discussions').insert({ complaint_id: id.data, author_id: request.userId, body: parsed.data.body }).select('id, body, created_at').single()
  if (error) return response.status(500).json({ error: 'Unable to post discussion.' }); return response.status(201).json({ discussion: data })
})

router.post('/:complaintId/evidence', requireUser, upload.array('files', 5), async (request: AuthenticatedRequest, response) => {
  if (!requireService(response)) return
  const complaintId = z.string().uuid().safeParse(request.params.complaintId)
  if (!complaintId.success) return response.status(400).json({ error: 'Invalid complaint ID.' })
  const { data: complaint } = await serviceClient!.from('complaints').select('id, reporter_id, tracking_secret').eq('id', complaintId.data).maybeSingle()
  const { data: assignment } = await serviceClient!.from('complaint_assignments').select('official_id').eq('complaint_id', complaintId.data).eq('official_id', request.userId!).maybeSingle()
  const anonymousTrackingAccess = complaint?.reporter_id === null && request.header('x-tracking-secret') === complaint.tracking_secret
  if (!complaint || (complaint.reporter_id !== request.userId && !assignment && !anonymousTrackingAccess)) return response.status(403).json({ error: 'You cannot upload evidence for this complaint.' })
  const files = (request.files as Express.Multer.File[] | undefined) ?? []
  if (!files.length) return response.status(400).json({ error: 'Select at least one file.' })
  try {
    const evidence = []
    for (const file of files) {
      const path = `${complaintId.data}/${crypto.randomUUID()}-${file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_')}`
      const bytes = await import('node:fs').then(({ readFileSync }) => readFileSync(file.path))
      const { error } = await serviceClient!.storage.from('complaint-evidence').upload(path, bytes, { contentType: file.mimetype, upsert: false })
      if (error) throw error
      const { data, error: recordError } = await serviceClient!.from('complaint_evidence').insert({ complaint_id: complaintId.data, storage_path: path, original_name: file.originalname, content_type: file.mimetype, bytes: file.size }).select('id, original_name, bytes').single()
      if (recordError) throw recordError
      evidence.push(data); await unlink(file.path)
    }
    return response.status(201).json({ evidence })
  } catch { await Promise.all(files.map((file) => unlink(file.path).catch(() => undefined))); return response.status(500).json({ error: 'Evidence upload failed.' }) }
})

export default router
