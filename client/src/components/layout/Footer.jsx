import { Link } from 'react-router-dom'
import { lahoreAreas } from '../../data/locations.js'

const searches = [
  { label: 'Houses for sale', to: '/properties?purpose=sale&type=house' },
  { label: 'Houses for rent', to: '/properties?purpose=rent&type=house' },
  { label: 'Apartments for rent', to: '/properties?purpose=rent&type=apartment' },
  { label: 'Residential plots', to: '/properties?purpose=sale&type=plot' },
  { label: 'Shops and offices', to: '/properties?category=commercial' },
  { label: 'Search on the map', to: '/properties?view=map' },
]

export default function Footer() {
  return (
    <footer className="site-footer">
      <div className="page-container site-footer__main">
        <div className="site-footer__brand">
          <Link className="brand brand--footer" to="/">
            <span className="brand__mark" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 10.5 12 3l9 7.5" />
                <path d="M5.5 9v11.5h13V9" />
              </svg>
            </span>
            <span>Property<span className="brand__hub">Hub</span></span>
          </Link>
          <p>
            Buy, sell, and rent property in Lahore. Every listing is checked by our team
            before it goes live, and buyers talk to sellers directly.
          </p>
        </div>
        <nav className="site-footer__column" aria-label="Popular searches">
          <h2>Popular searches</h2>
          {searches.map(({ label, to }) => <Link key={to} to={to}>{label}</Link>)}
        </nav>
        <nav className="site-footer__column site-footer__column--areas" aria-label="Areas">
          <h2>Areas in Lahore</h2>
          {lahoreAreas.map((area) => (
            <Link key={area} to={`/properties?location=${encodeURIComponent(area)}`}>{area}</Link>
          ))}
        </nav>
        <nav className="site-footer__column" aria-label="Your account">
          <h2>Your account</h2>
          <Link to="/register">Create an account</Link>
          <Link to="/login">Log in</Link>
          <Link to="/recommendations">Matched for you</Link>
          <Link to="/favorites">Saved properties</Link>
          <Link to="/seller/application">Sell with PropertyHub</Link>
        </nav>
      </div>
      <div className="site-footer__bottom">
        <div className="page-container">
          <span>© {new Date().getFullYear()} PropertyHub, Lahore</span>
          <span>
            Map data © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors
          </span>
        </div>
      </div>
    </footer>
  )
}
