import nodemailer from 'nodemailer'
import { env } from '../config/env.js'
import { logger } from '../config/logger.js'

const smtpTransport = env.EMAIL_PROVIDER === 'smtp'
  ? nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_SECURE,
      requireTLS: !env.SMTP_SECURE,
      auth: {
        user: env.SMTP_USER,
        pass: env.SMTP_PASSWORD,
      },
    })
  : null

async function sendWithResend({ email, subject, text }) {
  let response
  try {
    response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: env.EMAIL_FROM,
        to: [email],
        subject,
        text,
      }),
      signal: AbortSignal.timeout(10000),
    })
  } catch (error) {
    logger.warn({
      message: 'Resend email request failed',
      errorName: error.name,
      errorCode: error.code,
    })
    throw new Error('Resend could not deliver the email.')
  }

  if (!response.ok) {
    logger.warn({
      message: 'Resend rejected an email request',
      statusCode: response.status,
    })
    throw new Error('Resend could not deliver the email.')
  }

  const result = await response.json()
  if (!result.id) {
    throw new Error('Resend did not return an email identifier.')
  }
  return result.id
}

async function sendEmail({ email, subject, text }) {
  if (env.EMAIL_PROVIDER === 'smtp') {
    const result = await smtpTransport.sendMail({
      from: env.EMAIL_FROM,
      to: email,
      subject,
      text,
    })
    if (!result.accepted?.length) {
      throw new Error('SMTP did not accept the email recipient.')
    }
    return result.messageId
  }
  if (env.EMAIL_PROVIDER === 'resend') {
    return sendWithResend({ email, subject, text })
  }
  return null
}

export async function sendInquiryVerification({ email, verificationUrl }) {
  if (env.EMAIL_PROVIDER === 'mock') {
    logger.info({
      message: 'Development-only inquiry verification link (email not sent)',
      email,
      verificationUrl,
    })
    return false
  }

  const messageId = await sendEmail({
    email,
    subject: 'Verify your PropertyHub inquiry',
    text: [
      'Please verify your email address to share your inquiry with the property seller.',
      '',
      `This link expires in ${env.INQUIRY_VERIFICATION_TTL_MINUTES} minutes:`,
      verificationUrl,
    ].join('\n'),
  })

  logger.info({
    message: 'Inquiry verification email sent',
    messageId,
  })
  return true
}

export async function sendAccountVerification({ email, verificationUrl }) {
  if (env.EMAIL_PROVIDER === 'mock') {
    logger.info({
      message: 'Development-only account verification link (email not sent)',
      verificationUrl,
    })
    return false
  }

  const messageId = await sendEmail({
    email,
    subject: 'Verify your PropertyHub email',
    text: [
      'Verify your email address to activate your PropertyHub account.',
      '',
      `This link expires in ${env.EMAIL_VERIFICATION_TTL_MINUTES} minutes:`,
      verificationUrl,
    ].join('\n'),
  })

  logger.info({
    message: 'Account verification email sent',
    messageId,
  })
  return true
}

export async function sendPasswordReset({ email, resetUrl }) {
  if (env.EMAIL_PROVIDER === 'mock') {
    logger.info({
      message: 'Development-only password reset link (email not sent)',
      resetUrl,
    })
    return false
  }

  const messageId = await sendEmail({
    email,
    subject: 'Reset your PropertyHub password',
    text: [
      'We received a request to reset the password for your PropertyHub account.',
      '',
      `Use this link within ${env.PASSWORD_RESET_TTL_MINUTES} minutes to choose a new password:`,
      resetUrl,
      '',
      'If you did not request a password reset, you can ignore this email. Your password will not change.',
    ].join('\n'),
  })

  logger.info({
    message: 'Password reset email sent',
    messageId,
  })
  return true
}

export async function sendNotificationEmail({ email, title, message, link }) {
  if (env.EMAIL_PROVIDER === 'mock') {
    logger.info({ message: 'Development-only notification email (email not sent)', title })
    return false
  }
  const url = link ? new URL(link, env.PUBLIC_WEB_URL).toString() : env.PUBLIC_WEB_URL
  await sendEmail({
    email,
    subject: `PropertyHub: ${title}`,
    text: [
      message,
      '',
      `View it on PropertyHub: ${url}`,
      '',
      'You receive these emails because email alerts are on in your PropertyHub preferences.',
    ].join('\n'),
  })
  return true
}
