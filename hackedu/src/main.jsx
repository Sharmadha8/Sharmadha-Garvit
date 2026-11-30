import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import AuthProvider from './auth/AuthProvider'
import ConversationsProvider from './messages/ConversationsProvider'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <AuthProvider>
      <ConversationsProvider>
        <App />
      </ConversationsProvider>
    </AuthProvider>
  </StrictMode>,
)
