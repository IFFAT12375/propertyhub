import { BadgeCheck, Clock3 } from 'lucide-react'
import { useSelector } from 'react-redux'
import Badge from '../components/common/Badge.jsx'
import Button from '../components/common/Button.jsx'
import EmptyState from '../components/common/EmptyState.jsx'
import { useGetMyApplicationsQuery } from '../services/api/applicationsApi.js'
import { apiErrorMessage } from '../utils/apiErrors.js'

export default function SellerApplication() {
  const user = useSelector((state) => state.auth.user)
  const isSellerApplicant = user.role === 'user' && user.signupType === 'seller'
  const { data, isLoading, error, refetch } = useGetMyApplicationsQuery(
    { page: 1, limit: 50 },
    { skip: user.role !== 'user' },
  )
  const applications = data?.applications || []
  const application = applications[0]

  if (user.role === 'seller' && user.accountStatus === 'suspended') {
    return (
      <div className="account-page page-container">
        <div className="application-status application-status--pending">
          <h1>Seller access is suspended</h1>
          <p>Your profile and ordinary user features remain available. Seller operations are disabled.</p>
          <Button as="link" to="/profile">Go to profile</Button>
        </div>
      </div>
    )
  }

  if (user.role === 'seller') {
    return (
      <div className="account-page page-container">
        <div className="application-status application-status--approved">
          <BadgeCheck size={26} />
          <span className="eyebrow">Seller access approved</span>
          <h1>Your seller workspace is ready.</h1>
          <p>Manage your properties and follow-up with verified inquiries.</p>
          <Button as="link" to="/seller">Open seller dashboard</Button>
        </div>
      </div>
    )
  }

  if (isLoading) {
    return <div className="account-page page-container" role="status">Loading your application status…</div>
  }
  if (error) {
    return (
      <div className="account-page page-container">
        <EmptyState
          title="Seller application status could not be loaded"
          description={apiErrorMessage(error)}
          action={<Button variant="outline" onClick={refetch}>Try again</Button>}
        />
      </div>
    )
  }

  if (!application && !isSellerApplicant) {
    return (
      <div className="account-page page-container">
        <div className="application-status application-status--pending">
          <span className="eyebrow">Seller access</span>
          <h1>Choose Seller when creating your account</h1>
          <p>Seller applications are submitted during registration and require administrator approval.</p>
          <Button as="link" to="/properties">Browse properties</Button>
        </div>
      </div>
    )
  }

  if (!application) {
    return (
      <div className="account-page page-container">
        <EmptyState
          title="No seller application was found"
          description="Seller applications are created during seller account registration."
          action={<Button as="link" to="/properties">Browse properties</Button>}
        />
      </div>
    )
  }

  if (application.status === 'pending') {
    return (
      <div className="account-page page-container">
        <div className="application-status application-status--pending">
          <Clock3 size={26} />
          <Badge status="pending" />
          <h1>Application submitted</h1>
          <p>Your application is awaiting administrator review.</p>
          <p>Submitted {new Date(application.createdAt).toLocaleDateString()}</p>
        </div>
        {applications.length > 1 && <ApplicationHistory applications={applications.slice(1)} />}
      </div>
    )
  }

  return (
    <div className="account-page page-container">
      <div className={`application-status application-status--${application.status}`}>
        <Badge status={application.status} />
        <h1>
          {application.status === 'approved'
            ? 'Seller access approved'
            : 'Seller application not approved'}
        </h1>
        {application.status === 'approved' ? (
          <>
            <p>Your seller access is approved. Log in again to open your seller workspace.</p>
            <Button as="link" to="/login">Log in</Button>
          </>
        ) : (
          <p>Seller applications are submitted during registration and cannot be resubmitted.</p>
        )}
        {application.rejectionReason && <p>{application.rejectionReason}</p>}
      </div>
      {applications.length > 1 && <ApplicationHistory applications={applications.slice(1)} />}
    </div>
  )
}

function ApplicationHistory({ applications }) {
  return (
    <details className="admin-history">
      <summary>Application history ({applications.length})</summary>
      <div className="admin-history__list">
        {applications.map((item) => (
          <article className="admin-history__item" key={item.id}>
            <div>
              <strong>{item.sellerType === 'agent' ? item.agencyName || 'Agent application' : 'Owner application'}</strong>
              <span>{new Date(item.createdAt).toLocaleDateString()}</span>
              {item.rejectionReason && <p>{item.rejectionReason}</p>}
            </div>
            <Badge status={item.status} />
          </article>
        ))}
      </div>
    </details>
  )
}
