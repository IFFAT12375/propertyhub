import { useState } from 'react'
import { useDispatch } from 'react-redux'
import { LockKeyhole } from 'lucide-react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import Button from '../components/common/Button.jsx'
import FormField from '../components/common/FormField.jsx'
import SectionHeading from '../components/common/SectionHeading.jsx'
import { clearSession } from '../features/auth/authSlice.js'
import { useResetPasswordMutation } from '../services/api/authApi.js'
import { apiErrorMessage } from '../utils/apiErrors.js'

export default function ResetPassword() {
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token') || ''
  const navigate = useNavigate()
  const dispatch = useDispatch()
  const [values, setValues] = useState({ password: '', confirmPassword: '' })
  const [error, setError] = useState('')
  const [resetPassword, { isLoading }] = useResetPasswordMutation()

  function handleChange(event) {
    const { name, value } = event.target
    setValues((current) => ({ ...current, [name]: value }))
    setError('')
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (values.password !== values.confirmPassword) {
      setError('The passwords do not match.')
      return
    }
    try {
      const result = await resetPassword({ token, password: values.password }).unwrap()
      // The server signs the account out everywhere, so drop any local session too.
      dispatch(clearSession())
      navigate('/login', {
        replace: true,
        state: { passwordReset: true, email: result.email },
      })
    } catch (requestError) {
      setError(apiErrorMessage(requestError))
    }
  }

  return (
    <div className="auth-page page-container">
      <section className="auth-card">
        <div className="auth-card__icon"><LockKeyhole size={22} /></div>
        <SectionHeading
          align="center"
          eyebrow="Account recovery"
          title="Choose a new password"
          description="Your new password must be 8 to 72 characters. You'll be signed out of every device after the change."
        />
        {error && <div className="form-alert" role="alert">{error}</div>}
        {token ? (
          <form className="auth-form" onSubmit={handleSubmit}>
            <FormField
              label="New password"
              name="password"
              type="password"
              autoComplete="new-password"
              minLength={8}
              maxLength={72}
              value={values.password}
              onChange={handleChange}
              required
            />
            <FormField
              label="Confirm new password"
              name="confirmPassword"
              type="password"
              autoComplete="new-password"
              minLength={8}
              maxLength={72}
              value={values.confirmPassword}
              onChange={handleChange}
              required
            />
            <Button type="submit" className="auth-form__submit" disabled={isLoading}>
              {isLoading ? 'Updating…' : 'Update password'}
            </Button>
          </form>
        ) : (
          <p className="form-alert" role="alert">
            This reset link is missing its token. Request a new link to continue.
          </p>
        )}
        <p className="auth-card__switch">
          Link expired or not working? <Link to="/forgot-password">Request a new link</Link>
        </p>
      </section>
    </div>
  )
}
