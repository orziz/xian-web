import { createRoot } from 'react-dom/client'
import { App, Guard } from './App'

const root = document.getElementById('yunyou')
if (root) {
  createRoot(root.shadowRoot?.querySelector('#yunyou-root') || root).render(
    <Guard>
      <App />
    </Guard>
  )
}
