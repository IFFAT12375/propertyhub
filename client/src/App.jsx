import './App.css'
import './styles/components.css'
import './styles/layout.css'
import './styles/property.css'
import './styles/home.css'
import './styles/search.css'
import './styles/details.css'
import './styles/maps.css'
import './styles/pages.css'
import './styles/dashboard.css'
import './styles/admin.css'
import './styles/assistant.css'
import './styles/notifications.css'
import './styles/recommendations.css'
import AppRoutes from './routes/AppRoutes.jsx'
import Footer from './components/layout/Footer.jsx'
import Navbar from './components/layout/Navbar.jsx'
import ChatAssistant from './components/ai/ChatAssistant.jsx'

export default function App() {
  return (
    <div className="app-shell">
      <Navbar />
      <main id="main-content"><AppRoutes /></main>
      <Footer />
      <ChatAssistant />
    </div>
  )
}
