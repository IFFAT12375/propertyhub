import { useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { ArrowRight, UserRound } from 'lucide-react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import Button from '../components/common/Button.jsx'
import FormField from '../components/common/FormField.jsx'
import SectionHeading from '../components/common/SectionHeading.jsx'
import { setSession } from '../features/auth/authSlice.js'
import {
  useLoginMutation,
  useResendEmailVerificationMutation,
} from '../services/api/authApi.js'
import { apiErrorMessage } from '../utils/apiErrors.js'

function getDefaultRoute(user) {
  if (user.role === 'admin') return '/admin'
  if (user.role === 'seller') return '/seller'
  return '/profile'
}

export default function Login() {
  const location = useLocation()
  const [values, setValues] = useState({ email: location.state?.email || '', password: '' })
  const [error, setError] = useState('')
  const [errorCode, setErrorCode] = useState('')
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const dispatch = useDispatch()
  const initialized = useSelector((state) => state.auth.initialized)
  const [login, { isLoading }] = useLoginMutation()
  const [resendVerification, { isLoading: isResending }] = useResendEmailVerificationMutation()
  const [verificationMessage, setVerificationMessage] = useState('')

  function handleChange(event) {
    const { name, value } = event.target
    setValues((current) => ({ ...current, [name]: value }))
    setError('')
    setErrorCode('')
    setVerificationMessage('')
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setErrorCode('')
    setVerificationMessage('')
    try {
      const session = await login(values).unwrap()
      dispatch(setSession(session))
      const { user } = session
      const requestedPath = searchParams.get('redirect')
      const safePath =
        requestedPath?.startsWith('/') && !requestedPath.startsWith('//')
          ? requestedPath
          : location.state?.from?.pathname || getDefaultRoute(user)
      navigate(safePath, { replace: true })
    } catch (requestError) {
      setErrorCode(requestError?.data?.error?.code || '')
      setError(apiErrorMessage(requestError))
    }
  }

  async function handleResendVerification() {
    setVerificationMessage('')
    try {
      const result = await resendVerification({ email: values.email }).unwrap()
      setVerificationMessage(result.message)
    } catch (requestError) {
      setError(apiErrorMessage(requestError))
    }
  }

  const registered = location.state?.registered === true
  const emailVerified = location.state?.emailVerified === true
  const passwordReset = location.state?.passwordReset === true
  const emailUnverified = errorCode === 'EMAIL_NOT_VERIFIED'

  return (
    <div className="auth-page page-container">
      <section className="auth-card">
        <div className="auth-card__icon"><UserRound size={22} /></div>
        <SectionHeading
          align="center"
          eyebrow="Welcome back"
          title="Log in to PropertyHub"
          description="Sign in with your account details. Your buyer, seller, or admin access is detected automatically."
        />
        {registered && !location.state?.sellerApplicationSubmitted && (
          <div className="success-message" role="status">
            Your account was created. Verify your email before logging in.
            {location.state.verificationEmailSent === false &&
              ' For local testing, use the verification link printed by the server.'}
          </div>
        )}
        {registered && location.state?.sellerApplicationSubmitted && (
          <div className="success-message" role="status">
            Your account and seller application were submitted. Verify your email before logging in. Seller tools are available after approval.
            {location.state.verificationEmailSent === false &&
              ' For local testing, use the verification link printed by the server.'}
          </div>
        )}
        {emailVerified && !error && (
          <div className="success-message" role="status">
            Your email is verified. Log in to continue.
          </div>
        )}
        {passwordReset && !error && (
          <div className="success-message" role="status">
            Your password was updated and you were signed out of all devices. Log in with your new password.
          </div>
        )}
        {!initialized && (
          <p role="status">Checking for an existing session…</p>
        )}
        {error && (
          <div className={emailUnverified ? 'success-message' : 'form-alert'} role="alert">
            {error}
          </div>
        )}
        {emailUnverified && (
          <Button
            type="button"
            variant="outline"
            disabled={isResending || !values.email}
            onClick={handleResendVerification}
          >
            {isResending ? 'Sending…' : "Didn't get it? Resend verification email"}
          </Button>
        )}
        {verificationMessage && <p className="success-message" role="status">{verificationMessage}</p>}
        <form className="auth-form" onSubmit={handleSubmit}>
          <FormField
            label="Email address"
            name="email"
            type="email"
            autoComplete="email"
            value={values.email}
            onChange={handleChange}
            required
          />
          <FormField
            label="Password"
            name="password"
            type="password"
            autoComplete="current-password"
            value={values.password}
            onChange={handleChange}
            required
          />
          <Link className="auth-form__forgot" to="/forgot-password">Forgot password?</Link>
          <Button type="submit" className="auth-form__submit" disabled={isLoading || !initialized}>
            {isLoading ? 'Logging in…' : 'Log in'} <ArrowRight size={17} />
          </Button>
        </form>
        <p className="auth-card__switch">
          New to PropertyHub? <Link to="/register">Create an account</Link>
        </p>
      </section>
    </div>
  )
}
