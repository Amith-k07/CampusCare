import { Route, Routes } from 'react-router-dom'
import { AuthPage } from './pages/AuthPage'
import { LandingPage } from './pages/LandingPage'
import { StudentDashboard } from './pages/StudentDashboard'
import { CommitteeDashboard } from './pages/CommitteeDashboard'

export function App() {
  return <Routes><Route path="/" element={<LandingPage />} /><Route path="/auth/:portal/:mode" element={<AuthPage />} /><Route path="/student" element={<StudentDashboard />} /><Route path="/committee" element={<CommitteeDashboard />} /><Route path="*" element={<LandingPage />} /></Routes>
}
