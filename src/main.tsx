import { createRoot } from 'react-dom/client'
import './index.css'
import '@/app/i18n.ts'
import App from './App.tsx'
import { rootStore } from '@/store/RootStore'

void rootStore.authStore.restoreSession()

createRoot(document.getElementById('root')!).render(<App />)
