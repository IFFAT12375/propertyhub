import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import Button from '../components/common/Button.jsx'
import FormField from '../components/common/FormField.jsx'
import SectionHeading from '../components/common/SectionHeading.jsx'
import {
  useResendEmailVerificationMutation,
  useVerifyEmailMutation,
} from '../services/api/authApi.js'
import { apiErrorMessage } from '../utils/apiErrors.js'

export default function EmailVerification() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const token = searchParams.get('token') || ''
  const [email, setEmail] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [verifyEmail, { isLoading: isVerifying }] = useVerifyEmailMutation()
  const [resendVerification, { isLoading: isResending }] = useResendEmailVerificationMutation()

  async function handleVerify() {
    setError('')
    setMessage('')
    try {
      const result = await verifyEmail({ token }).unwrap()
      navigate('/login', {
        replace: true,
        state: { emailVerified: true, email: result.email },
      })
    } catch (requestError) {
      setError(apiErrorMessage(requestError))
    }
  }

  async function handleResend(event) {
    event.preventDefault()
    setError('')
    setMessage('')
    try {
      const result = await resendVerification({ email }).unwrap()
      setMessage(result.message)
    } catch (requestError) {
      setError(apiErrorMessage(requestError))
    }
  }

  return (
    <div className="auth-page page-container">
      <section className="auth-card">
        <SectionHeading
          align="center"
          eyebrow="Email verification"
          title="Verify your email address"
          description="Confirm the email address associated with your PropertyHub account."
        />
        {message && <div className="success-message" role="status">{message}</div>}
        {error && <div className="form-alert" role="alert">{error}</div>}
        {token ? (
          <Button
            type="button"
            className="auth-form__submit"
            onClick={handleVerify}
            disabled={isVerifying}
          >
            {isVerifying ? 'Verifying…' : 'Verify email address'}
          </Button>
        ) : (
          <p className="form-alert" role="alert">
            This verification link is missing its token. Request a new link below.
          </p>
        )}
        <form className="auth-form" onSubmit={handleResend}>
          <FormField
            label="Account email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />
          <Button type="submit" variant="outline" disabled={isResending}>
            {isResending ? 'Sending…' : 'Request a new verification link'}
          </Button>
        </form>
        <p className="auth-card__switch">
          Ready to continue? <Link to="/login">Log in</Link>
        </p>
      </section>
    </div>
  )
}
