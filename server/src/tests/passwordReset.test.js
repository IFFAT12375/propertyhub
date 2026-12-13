import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import request from 'supertest'
import app from '../app.js'
import { logger } from '../config/logger.js'
import AuthSession from '../models/AuthSession.js'
import PasswordResetToken from '../models/PasswordResetToken.js'
import User from '../models/User.js'
import * as passwordResetService from '../services/passwordReset.service.js'
import { hashToken } from '../utils/tokens.js'

const userId = '507f191e810c19729de860ea'

function activeUser(overrides = {}) {
  return {
    _id: userId,
    id: userId,
    email: 'buyer@example.com',
    accountStatus: 'active',
    emailVerifiedAt: new Date(),
    save: async () => {},
    ...overrides,
  }
}

describe('password reset', () => {
  it('does nothing for an unknown email so accounts cannot be discovered', async (t) => {
    t.mock.method(User, 'findOne', async () => null)
    const create = t.mock.method(PasswordResetToken, 'create', async () => assert.fail('no token expected'))

    await passwordResetService.requestPasswordReset('nobody@example.com')
    assert.equal(create.mock.callCount(), 0)
  })

  it('stores only a hash of the emailed reset token', async (t) => {
    let stored
    let resetUrl
    t.mock.method(User, 'findOne', async () => activeUser())
    t.mock.method(PasswordResetToken, 'findOne', async () => null)
    t.mock.method(PasswordResetToken, 'deleteMany', async () => ({ deletedCount: 0 }))
    t.mock.method(PasswordResetToken, 'create', async (fields) => { stored = fields })
    t.mock.method(logger, 'info', (entry) => { resetUrl = entry.resetUrl })

    await passwordResetService.requestPasswordReset('buyer@example.com')

    const token = new URL(resetUrl).searchParams.get('token')
    assert.match(resetUrl, /\/reset-password\?token=/)
    assert.equal(stored.tokenHash, hashToken(token))
    assert.notEqual(stored.tokenHash, token)
    assert.ok(stored.expiresAt > new Date())
  })

  it('does not send another reset link within the cooldown window', async (t) => {
    t.mock.method(User, 'findOne', async () => activeUser())
    t.mock.method(PasswordResetToken, 'findOne', async () => ({ _id: 'recent' }))
    const create = t.mock.method(PasswordResetToken, 'create', async () => assert.fail('no token expected'))

    await passwordResetService.requestPasswordReset('buyer@example.com')
    assert.equal(create.mock.callCount(), 0)
  })

  it('does not send reset links to suspended accounts', async (t) => {
    t.mock.method(User, 'findOne', async () => activeUser({ accountStatus: 'suspended' }))
    const create = t.mock.method(PasswordResetToken, 'create', async () => assert.fail('no token expected'))

    await passwordResetService.requestPasswordReset('buyer@example.com')
    assert.equal(create.mock.callCount(), 0)
  })

  it('rejects an unknown reset token', async (t) => {
    t.mock.method(PasswordResetToken, 'findOne', async () => null)

    await assert.rejects(
      passwordResetService.resetPassword('a'.repeat(43), 'new-valid-pass-123'),
      (error) => error.statusCode === 400 && error.code === 'PASSWORD_RESET_TOKEN_INVALID',
    )
  })

  it('rejects an expired reset token', async (t) => {
    t.mock.method(PasswordResetToken, 'findOne', async () => ({
      _id: 'token-id',
      user: userId,
      expiresAt: new Date(Date.now() - 1000),
    }))

    await assert.rejects(
      passwordResetService.resetPassword('a'.repeat(43), 'new-valid-pass-123'),
      (error) => error.statusCode === 410 && error.code === 'PASSWORD_RESET_TOKEN_EXPIRED',
    )
  })

  it('updates the password, verifies the email, and signs out every session', async (t) => {
    const user = activeUser({ emailVerifiedAt: null })
    let saved = false
    user.save = async () => { saved = true }
    t.mock.method(PasswordResetToken, 'findOne', async () => ({
      _id: 'token-id',
      user: userId,
      expiresAt: new Date(Date.now() + 60_000),
    }))
    t.mock.method(PasswordResetToken, 'findOneAndDelete', async () => ({ _id: 'token-id' }))
    t.mock.method(PasswordResetToken, 'deleteMany', async () => ({ deletedCount: 0 }))
    t.mock.method(User, 'findById', async () => user)
    t.mock.method(User, 'hashPassword', async (password) => `hashed:${password}`)
    const revoke = t.mock.method(AuthSession, 'updateMany', async () => ({ modifiedCount: 2 }))

    const result = await passwordResetService.resetPassword('a'.repeat(43), 'new-valid-pass-123')

    assert.deepEqual(result, { passwordReset: true, email: 'buyer@example.com' })
    assert.equal(user.passwordHash, 'hashed:new-valid-pass-123')
    assert.ok(user.emailVerifiedAt instanceof Date)
    assert.equal(saved, true)
    assert.deepEqual(revoke.mock.calls[0].arguments[0], { user: userId, revokedAt: null })
  })

  it('rejects a reset link that was already used by a concurrent request', async (t) => {
    t.mock.method(PasswordResetToken, 'findOne', async () => ({
      _id: 'token-id',
      user: userId,
      expiresAt: new Date(Date.now() + 60_000),
    }))
    t.mock.method(PasswordResetToken, 'findOneAndDelete', async () => null)

    await assert.rejects(
      passwordResetService.resetPassword('a'.repeat(43), 'new-valid-pass-123'),
      (error) => error.code === 'PASSWORD_RESET_TOKEN_INVALID',
    )
  })

  it('returns the same generic response whether or not the email exists', async (t) => {
    t.mock.method(User, 'findOne', async () => null)

    const response = await request(app)
      .post('/api/v1/auth/password/forgot')
      .send({ email: 'nobody@example.com' })

    assert.equal(response.status, 200)
    assert.match(response.body.data.message, /If an account exists/)
  })

  it('validates the new password before resetting', async () => {
    const response = await request(app)
      .post('/api/v1/auth/password/reset')
      .send({ token: 'a'.repeat(43), password: 'short' })

    assert.equal(response.status, 400)
    assert.equal(response.body.error.code, 'VALIDATION_ERROR')
  })
})
