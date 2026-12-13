import { useState } from 'react'
import { KeyRound } from 'lucide-react'
import { Link } from 'react-router-dom'
import Button from '../components/common/Button.jsx'
import FormField from '../components/common/FormField.jsx'
import SectionHeading from '../components/common/SectionHeading.jsx'
import { useForgotPasswordMutation } from '../services/api/authApi.js'
import { apiErrorMessage } from '../utils/apiErrors.js'

export default function ForgotPassword() {
  const [email, setEmail] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [forgotPassword, { isLoading }] = useForgotPasswordMutation()

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setMessage('')
    try {
      const result = await forgotPassword({ email }).unwrap()
      setMessage(result.message)
    } catch (requestError) {
      setError(apiErrorMessage(requestError))
    }
  }

  return (
    <div className="auth-page page-container">
      <section className="auth-card">
        <div className="auth-card__icon"><KeyRound size={22} /></div>
        <SectionHeading
          align="center"
          eyebrow="Account recovery"
          title="Forgot your password?"
          description="Enter the email address for your account and we'll send you a link to choose a new password."
        />
        {message && (
          <div className="success-message" role="status">
            {message} Check your inbox and spam folder. The link expires soon and works once.
          </div>
        )}
        {error && <div className="form-alert" role="alert">{error}</div>}
        <form className="auth-form" onSubmit={handleSubmit}>
          <FormField
            label="Account email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />
          <Button type="submit" className="auth-form__submit" disabled={isLoading}>
            {isLoading ? 'Sending…' : 'Send reset link'}
          </Button>
        </form>
        <p className="auth-card__switch">
          Remembered it? <Link to="/login">Back to log in</Link>
        </p>
      </section>
    </div>
  )
}
