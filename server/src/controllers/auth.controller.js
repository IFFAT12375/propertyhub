import * as authService from '../services/auth.service.js'
import * as passwordResetService from '../services/passwordReset.service.js'
import { env } from '../config/env.js'

const cookieOptions = {
  httpOnly: true,
  secure: env.NODE_ENV === 'production',
  sameSite: 'strict',
  path: '/api/v1/auth',
  maxAge: env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000,
}

function sendRefreshCookie(res, token) {
  res.cookie('refreshToken', token, cookieOptions)
}

function clearRefreshCookie(res) {
  res.clearCookie('refreshToken', {
    httpOnly: true,
    secure: cookieOptions.secure,
    sameSite: cookieOptions.sameSite,
    path: cookieOptions.path,
  })
}

export async function register(req, res) {
  const result = await authService.register(req.validated.body)
  res.status(201).json({ success: true, data: result })
}

export async function login(req, res) {
  const result = await authService.login(req.validated.body)
  sendRefreshCookie(res, result.refreshToken)
  res.status(200).json({
    success: true,
    data: { user: result.user, accessToken: result.accessToken },
  })
}

export async function verifyEmail(req, res) {
  const result = await authService.verifyEmail(req.validated.body.token)
  res.status(200).json({ success: true, data: result })
}

export async function resendEmailVerification(req, res) {
  await authService.resendEmailVerification(req.validated.body.email)
  res.status(200).json({
    success: true,
    data: { message: 'If that account needs verification, a new link has been sent.' },
  })
}

export async function refresh(req, res) {
  const result = await authService.refresh(req.cookies.refreshToken)
  sendRefreshCookie(res, result.refreshToken)
  res.status(200).json({
    success: true,
    data: { user: result.user, accessToken: result.accessToken },
  })
}

export async function logout(req, res) {
  await authService.logout(req.cookies.refreshToken)
  clearRefreshCookie(res)
  res.status(200).json({ success: true, message: 'You have been signed out.' })
}

export async function forgotPassword(req, res) {
  await passwordResetService.requestPasswordReset(req.validated.body.email)
  res.status(200).json({
    success: true,
    data: { message: 'If an account exists for that email, a password reset link has been sent.' },
  })
}

export async function resetPassword(req, res) {
  const { token, password } = req.validated.body
  const result = await passwordResetService.resetPassword(token, password)
  clearRefreshCookie(res)
  res.status(200).json({ success: true, data: result })
}
