import { supabase } from '../lib/supabase'

const apiUrl = import.meta.env.VITE_API_URL ?? 'http://localhost:4000/api'
type ReportPayload = { mode: 'anonymous' | 'confidential'; category: string; incidentDate: string; incidentLocation: string; description: string; aiConsent: true; preferredOfficialId?: string }
async function authorizationHeader() { const { data } = await supabase!.auth.getSession(); if (!data.session) throw new Error('Please sign in again before submitting a report.'); return { Authorization: `Bearer ${data.session.access_token}` } }
export async function submitComplaint(payload: ReportPayload, files: File[]) {
  if (!supabase) throw new Error('Supabase authentication is not configured.')
  const response = await fetch(`${apiUrl}/complaints`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(await authorizationHeader()) }, body: JSON.stringify(payload) })
  const created = await response.json(); if (!response.ok) throw new Error(created.error ?? 'Unable to submit complaint.')
  if (files.length) { const body = new FormData(); files.forEach((file) => body.append('files', file)); const evidence = await fetch(`${apiUrl}/complaints/${created.id}/evidence`, { method: 'POST', headers: { ...(await authorizationHeader()), ...(payload.mode === 'anonymous' ? { 'X-Tracking-Secret': created.trackingSecret } : {}) }, body }); const result = await evidence.json(); if (!evidence.ok) throw new Error(result.error ?? 'Report created, but evidence upload failed.') }
  return created as { trackingId: string; trackingSecret: string }
}
export async function getOfficials() {
  if (!supabase) throw new Error('Supabase authentication is not configured.')
  const response = await fetch(`${apiUrl}/complaints/officials`, { headers: await authorizationHeader() })
  const result = await response.json(); if (!response.ok) throw new Error(result.error ?? 'Unable to load official directory.')
  return result.officials as { id: string; full_name: string; department: string | null }[]
}
