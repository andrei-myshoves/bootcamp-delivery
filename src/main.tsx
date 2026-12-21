import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { rootStore } from '@/store/RootStore'

void rootStore.authStore.restoreSession()
void rootStore.deliveryCalculatorStore.loadReferenceData()

createRoot(document.getElementById('root')!).render(<App />)
