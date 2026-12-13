import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import AuthSession from '../models/AuthSession.js'
import EmailVerificationToken from '../models/EmailVerificationToken.js'
import SellerApplication from '../models/SellerApplication.js'
import User from '../models/User.js'
import request from 'supertest'
import app from '../app.js'
import * as authService from '../services/auth.service.js'
import {
  loginBodySchema,
  registerBodySchema,
} from '../validators/auth.validators.js'
import { updateProfileBodySchema } from '../validators/user.validators.js'
import { createAccessToken, createOpaqueToken, hashToken, verifyAccessToken } from '../utils/tokens.js'
import authorize from '../middlewares/authorize.js'
import { logger } from '../config/logger.js'

function mockEmailVerificationStorage(t) {
  t.mock.method(User, 'exists', async () => null)
  t.mock.method(EmailVerificationToken, 'deleteMany', async () => ({ deletedCount: 0 }))
  t.mock.method(EmailVerificationToken, 'create', async (fields) => fields)
  t.mock.method(logger, 'info', () => {})
}

describe('authentication and request validation', () => {
  it('normalizes email addresses and rejects weak registration input', () => {
    const result = registerBodySchema.safeParse({
      name: 'Sana Ahmed',
      email: '  SANA@example.com ',
      phone: '+92 300 0000000',
      password: 'a-valid-pass-123',
    })

    assert.equal(result.success, true)
    assert.equal(result.data.email, 'sana@example.com')
    assert.equal(result.data.signupType, 'user')
    assert.equal(registerBodySchema.safeParse({
      name: 'S',
      email: 'invalid',
      phone: '1',
      password: 'short',
    }).success, false)
  })

  it('accepts seller signup details without allowing a user to grant seller privileges', () => {
    const result = registerBodySchema.safeParse({
      name: 'Sana Ahmed',
      email: 'sana@example.com',
      phone: '+92 300 0000000',
      password: 'a-valid-pass-123',
      signupType: 'seller',
      sellerApplication: {
        sellerType: 'owner',
        phone: '+92 300 0000000',
        message: 'I own properties that I would like to list.',
      },
    })

    assert.equal(result.success, true)
    assert.equal(result.data.signupType, 'seller')
    assert.equal(result.data.role, undefined)
    assert.equal(registerBodySchema.safeParse({
      name: 'Sana Ahmed',
      email: 'sana@example.com',
      phone: '+92 300 0000000',
      password: 'a-valid-pass-123',
      signupType: 'admin',
    }).success, false)
    assert.equal(registerBodySchema.safeParse({
      name: 'Sana Ahmed',
      email: 'sana@example.com',
      phone: '+92 300 0000000',
      password: 'a-valid-pass-123',
      signupType: 'seller',
    }).success, false)
    assert.equal(registerBodySchema.safeParse({
      name: 'Sana Ahmed',
      email: 'sana@example.com',
      phone: '+92 300 0000000',
      password: 'a-valid-pass-123',
      signupType: 'user',
      sellerApplication: {
        sellerType: 'owner',
        phone: '+92 300 0000000',
        message: 'I own properties that I would like to list.',
      },
    }).success, false)
  })

  it('allows buyer registration without a phone and requires phone details for seller signup', () => {
    assert.equal(registerBodySchema.safeParse({
      name: 'Sana Ahmed',
      email: 'sana@example.com',
      password: 'a-valid-pass-123',
    }).success, true)
    assert.equal(registerBodySchema.safeParse({
      name: 'Sana Ahmed',
      email: 'sana@example.com',
      password: 'a-valid-pass-123',
      signupType: 'seller',
      sellerApplication: {
        sellerType: 'owner',
        phone: '+92 300 0000000',
        message: 'I own properties that I would like to list.',
      },
    }).success, false)
  })

  it('creates seller applications at signup without granting the seller role', async (t) => {
    const userId = '507f191e810c19729de860ea'
    const createdAt = new Date('2026-01-01T00:00:00.000Z')
    let createdUserFields
    let createdApplicationFields
    mockEmailVerificationStorage(t)
    t.mock.method(User, 'hashPassword', async () => 'hashed-password')
    t.mock.method(User, 'create', async (fields) => {
      createdUserFields = fields
      return {
        _id: userId,
        id: userId,
        ...fields,
        role: 'user',
        accountStatus: 'active',
        createdAt,
        updatedAt: createdAt,
      }
    })
    t.mock.method(SellerApplication, 'create', async (fields) => {
      createdApplicationFields = fields
      return { id: 'application-id', status: 'pending', createdAt }
    })

    const registration = await authService.register({
      name: 'Sana Ahmed',
      email: 'sana@example.com',
      phone: '+92 300 0000000',
      password: 'a-valid-pass-123',
      signupType: 'seller',
      sellerApplication: {
        sellerType: 'owner',
        phone: '+92 300 0000000',
        message: 'I own properties that I would like to list.',
      },
    })

    assert.equal(createdUserFields.signupType, 'seller')
    assert.equal(createdUserFields.role, undefined)
    assert.equal(registration.user.role, 'user')
    assert.equal(registration.user.signupType, 'seller')
    assert.deepEqual(createdApplicationFields, {
      applicant: userId,
      sellerType: 'owner',
      phone: '+92 300 0000000',
      message: 'I own properties that I would like to list.',
    })
    assert.equal(registration.sellerApplication.status, 'pending')
    assert.equal('passwordHash' in registration.user, false)
  })

  it('removes the new account if seller application creation fails', async (t) => {
    const userId = '507f191e810c19729de860ea'
    const applicationError = new Error('application write failed')
    let deletedUserId
    mockEmailVerificationStorage(t)
    t.mock.method(User, 'hashPassword', async () => 'hashed-password')
    t.mock.method(User, 'create', async () => ({
      _id: userId,
      id: userId,
      name: 'Sana Ahmed',
      email: 'sana@example.com',
      phone: '+92 300 0000000',
      role: 'user',
      signupType: 'seller',
      accountStatus: 'active',
    }))
    t.mock.method(SellerApplication, 'create', async () => {
      throw applicationError
    })
    t.mock.method(User, 'deleteOne', async ({ _id }) => {
      deletedUserId = _id
      return { deletedCount: 1 }
    })

    await assert.rejects(
      authService.register({
        name: 'Sana Ahmed',
        email: 'sana@example.com',
        phone: '+92 300 0000000',
        password: 'a-valid-pass-123',
        signupType: 'seller',
        sellerApplication: {
          sellerType: 'owner',
          phone: '+92 300 0000000',
          message: 'I own properties that I would like to list.',
        },
      }),
      (error) => error === applicationError,
    )
    assert.equal(deletedUserId, userId)
  })

  it('rejects registration when the email is already in use', async (t) => {
    t.mock.method(User, 'exists', async (filter) => (filter.email ? { _id: 'existing' } : null))
    t.mock.method(User, 'create', async () => assert.fail('must not create a duplicate account'))

    await assert.rejects(
      authService.register({ name: 'Sana Ahmed', email: 'sana@example.com', password: 'a-valid-pass-123' }),
      (error) => error.statusCode === 409 && error.code === 'EMAIL_ALREADY_REGISTERED',
    )
  })

  it('rejects registration when the phone number is already in use, ignoring formatting', async (t) => {
    let phoneFilter
    t.mock.method(User, 'exists', async (filter) => {
      if (filter.phone) {
        phoneFilter = filter.phone
        return { _id: 'existing' }
      }
      return null
    })
    t.mock.method(User, 'create', async () => assert.fail('must not create a duplicate account'))

    await assert.rejects(
      authService.register({
        name: 'Sana Ahmed',
        email: 'new@example.com',
        phone: '+92 300-000 0000',
        password: 'a-valid-pass-123',
      }),
      (error) => error.statusCode === 409 && error.code === 'PHONE_ALREADY_REGISTERED',
    )
    assert.equal(phoneFilter, '+923000000000')
  })

  it('lets administrators log in without email verification', async (t) => {
    const userId = '507f191e810c19729de860ea'
    t.mock.method(User, 'findOne', () => ({
      select: async () => ({
        _id: userId,
        id: userId,
        email: 'admin@example.com',
        role: 'admin',
        emailVerifiedAt: null,
        verifyPassword: async () => true,
      }),
    }))
    t.mock.method(AuthSession, 'create', async () => ({ id: '507f1f77bcf86cd799439011' }))

    const session = await authService.login({ email: 'admin@example.com', password: 'valid-password' })
    assert.ok(session.accessToken)
  })

  it('rejects unknown registration fields to prevent mass assignment', () => {
    const result = registerBodySchema.safeParse({
      name: 'Sana Ahmed',
      email: 'sana@example.com',
      phone: '+92 300 0000000',
      password: 'a-valid-pass-123',
      role: 'admin',
      accountStatus: 'active',
    })

    assert.equal(result.success, false)
  })

  it('requires a non-empty profile update and accepts only editable fields', () => {
    assert.equal(updateProfileBodySchema.safeParse({}).success, false)
    assert.equal(updateProfileBodySchema.safeParse({ role: 'admin' }).success, false)
    assert.equal(updateProfileBodySchema.safeParse({ name: 'Sana Ahmed' }).success, true)
  })

  it('issues signed access tokens and one-way refresh token hashes', () => {
    const refreshToken = createOpaqueToken()
    const sessionId = '507f1f77bcf86cd799439011'
    const userId = '507f191e810c19729de860ea'
    const accessToken = createAccessToken(userId, sessionId)
    const payload = verifyAccessToken(accessToken)

    assert.equal(payload.sub, userId)
    assert.equal(payload.sid, sessionId)
    assert.notEqual(hashToken(refreshToken), refreshToken)
    assert.notEqual(createOpaqueToken(), refreshToken)
  })

  it('returns structured field errors for invalid registration requests', async () => {
    const response = await request(app)
      .post('/api/v1/auth/register')
      .send({ name: 'S', email: 'bad', phone: '1', password: 'tiny' })

    assert.equal(response.status, 400)
    assert.equal(response.body.error.code, 'VALIDATION_ERROR')
    assert.ok(response.body.error.details.some((issue) => issue.field === 'body.phone'))
  })

  it('returns a generic authentication error for malformed login input', async () => {
    const response = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'bad', password: '' })

    assert.equal(response.status, 400)
    assert.equal(response.body.error.code, 'VALIDATION_ERROR')
  })

  it('blocks password login until the account email is verified', async (t) => {
    mockEmailVerificationStorage(t)
    t.mock.method(EmailVerificationToken, 'findOne', async () => null)
    t.mock.method(User, 'findOne', () => ({
      select: async () => ({
        _id: '507f191e810c19729de860ea',
        email: 'buyer@example.com',
        emailVerifiedAt: null,
        verifyPassword: async () => true,
      }),
    }))

    await assert.rejects(
      authService.login({ email: 'buyer@example.com', password: 'valid-password' }),
      (error) => error.code === 'EMAIL_NOT_VERIFIED' && 'verificationEmailSent' in error.details,
    )
    assert.equal(EmailVerificationToken.create.mock.callCount(), 1)
  })

  it('does not resend a login verification email within the cooldown window', async (t) => {
    mockEmailVerificationStorage(t)
    t.mock.method(EmailVerificationToken, 'findOne', async () => ({ _id: 'recent-token' }))
    t.mock.method(User, 'findOne', () => ({
      select: async () => ({
        _id: '507f191e810c19729de860ea',
        email: 'buyer@example.com',
        emailVerifiedAt: null,
        verifyPassword: async () => true,
      }),
    }))

    await assert.rejects(
      authService.login({ email: 'buyer@example.com', password: 'valid-password' }),
      (error) => error.code === 'EMAIL_NOT_VERIFIED' && error.details.verificationEmailSent === true,
    )
    assert.equal(EmailVerificationToken.create.mock.callCount(), 0)
  })

  it('keeps legacy accounts without an email verification field usable', async (t) => {
    const userId = '507f191e810c19729de860ea'
    t.mock.method(User, 'findOne', () => ({
      select: async () => ({
        _id: userId,
        id: userId,
        name: 'Legacy Buyer',
        email: 'legacy@example.com',
        role: 'user',
        signupType: 'user',
        accountStatus: 'active',
        emailVerifiedAt: undefined,
        verifyPassword: async () => true,
      }),
    }))
    t.mock.method(AuthSession, 'create', async () => ({ id: '507f1f77bcf86cd799439011' }))

    const session = await authService.login({
      email: 'legacy@example.com',
      password: 'valid-password',
    })

    assert.ok(session.accessToken)
    assert.equal(session.user.emailVerifiedAt, undefined)
  })

  it('creates a normal session when an administrator logs in with a password', async (t) => {
    const userId = '507f191e810c19729de860ea'
    t.mock.method(User, 'findOne', () => ({
      select: async () => ({
        _id: userId,
        id: userId,
        name: 'PropertyHub Admin',
        email: 'admin@example.com',
        role: 'admin',
        signupType: 'user',
        accountStatus: 'active',
        emailVerifiedAt: new Date(),
        verifyPassword: async () => true,
      }),
    }))
    t.mock.method(AuthSession, 'create', async () => ({ id: '507f1f77bcf86cd799439011' }))

    const session = await authService.login({
      email: 'admin@example.com',
      password: 'valid-password',
    })

    assert.ok(session.accessToken)
    assert.equal(session.user.role, 'admin')
  })

  it('requires an access token for protected user routes', async () => {
    const response = await request(app).get('/api/v1/users/me')

    assert.equal(response.status, 401)
    assert.equal(response.body.error.code, 'AUTHENTICATION_REQUIRED')
  })

  it('does not expose seller application submission after account registration', async (t) => {
    const userId = '507f191e810c19729de860ea'
    const sessionId = '507f1f77bcf86cd799439011'
    t.mock.method(User, 'findById', () => ({
      select: async () => ({
        _id: userId,
        name: 'Sana Ahmed',
        email: 'sana@example.com',
        phone: '+92 300 0000000',
        role: 'user',
        signupType: 'user',
        accountStatus: 'active',
        emailVerifiedAt: new Date(),
      }),
    }))
    t.mock.method(AuthSession, 'findOne', async () => ({ id: sessionId }))

    const response = await request(app)
      .post('/api/v1/seller-applications')
      .set('Authorization', `Bearer ${createAccessToken(userId, sessionId)}`)
      .send({
        sellerType: 'owner',
        phone: '+92 300 0000000',
        message: 'I own properties that I would like to list.',
      })

    assert.equal(response.status, 404)
    assert.equal(response.body.error.code, 'ROUTE_NOT_FOUND')
  })

  it('blocks suspended sellers from seller-only operations but preserves user access', () => {
    let sellerError
    authorize('seller')(
      { user: { role: 'seller', accountStatus: 'suspended' } },
      {},
      (error) => { sellerError = error },
    )
    assert.equal(sellerError?.code, 'SELLER_SUSPENDED')

    let userError
    authorize('user')(
      { user: { role: 'user', accountStatus: 'active' } },
      {},
      (error) => { userError = error },
    )
    assert.equal(userError, undefined)
  })

})
