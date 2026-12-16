import type { NextFunction, Request, Response } from 'express'
import { authClient } from '../lib/supabase.js'

export type AuthenticatedRequest = Request & { userId?: string }
export async function requireUser(request: AuthenticatedRequest, response: Response, next: NextFunction) {
  const token = request.header('authorization')?.replace(/^Bearer\s+/i, '')
  if (!token || !authClient) return response.status(authClient ? 401 : 503).json({ error: authClient ? 'Authentication required.' : 'Supabase is not configured.' })
  const { data, error } = await authClient.auth.getUser(token)
  if (error || !data.user) return response.status(401).json({ error: 'Invalid or expired session.' })
  request.userId = data.user.id
  next()
}
