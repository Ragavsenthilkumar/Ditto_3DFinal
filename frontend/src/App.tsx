import React, { useState } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useNavigate } from 'react-router-dom'
import { StudioShell } from './components/StudioShell'
import { CombineModelsPage } from './pages/CombineModelsPage'
import { InspectModelPage } from './pages/InspectModelPage'
import { LandingPage } from './pages/LandingPage'
import { LoginPage } from './pages/LoginPage'
import { ProjectWorkspacePage } from './pages/ProjectWorkspacePage'
import { StudioDashboardPage } from './pages/StudioDashboardPage'
import type { ReconstructionStatusResponse } from './types/api'

const WORKSPACE_ACCESS_KEY = 'ditto3d_local_studio_access'

function readInitialWorkspaceAccess(): boolean {
  try {
    return window.sessionStorage.getItem(WORKSPACE_ACCESS_KEY) === 'open'
  } catch {
    return false
  }
}

const AppRoutes: React.FC = () => {
  const navigate = useNavigate()
  const [hasWorkspaceAccess, setHasWorkspaceAccess] = useState<boolean>(
    readInitialWorkspaceAccess
  )
  const [recentJobs, setRecentJobs] = useState<ReconstructionStatusResponse[]>([])

  const handleEnterLocalStudio = (_redirectPath: string) => {
    try {
      window.sessionStorage.setItem(WORKSPACE_ACCESS_KEY, 'open')
    } catch {
      // Ignore storage failures
    }
    setHasWorkspaceAccess(true)
  }

  const handleExitStudio = () => {
    try {
      window.sessionStorage.removeItem(WORKSPACE_ACCESS_KEY)
    } catch {
      // Ignore storage failures
    }
    setHasWorkspaceAccess(false)
  }

  const handleProtectedAction = (targetPath: string) => {
    if (hasWorkspaceAccess) {
      navigate(targetPath)
    } else {
      navigate(`/login?redirect=${encodeURIComponent(targetPath)}`)
    }
  }

  const handleJobUpdated = (job: ReconstructionStatusResponse) => {
    setRecentJobs((prev) => {
      const idx = prev.findIndex((j) => j.job_id === job.job_id)
      if (idx === -1) return [job, ...prev].slice(0, 6)
      const next = [...prev]
      next[idx] = job
      return next
    })
  }

  const protect = (element: React.ReactNode, path: string) => {
    if (!hasWorkspaceAccess) {
      return <Navigate to={`/login?redirect=${encodeURIComponent(path)}`} replace />
    }
    return <StudioShell onExitStudio={handleExitStudio}>{element}</StudioShell>
  }

  return (
    <Routes>
      <Route
        path="/"
        element={
          <LandingPage
            onProtectedAction={handleProtectedAction}
            hasWorkspaceAccess={hasWorkspaceAccess}
          />
        }
      />
      <Route
        path="/login"
        element={<LoginPage onEnterLocalStudio={handleEnterLocalStudio} />}
      />
      <Route
        path="/studio"
        element={protect(<StudioDashboardPage recentJobs={recentJobs} />, '/studio')}
      />
      <Route
        path="/studio/create"
        element={protect(<ProjectWorkspacePage onJobUpdated={handleJobUpdated} />, '/studio/create')}
      />
      <Route
        path="/studio/projects/:projectId"
        element={protect(
          <ProjectWorkspacePage onJobUpdated={handleJobUpdated} />,
          window.location.pathname
        )}
      />
      <Route
        path="/studio/combine"
        element={protect(<CombineModelsPage />, '/studio/combine')}
      />
      <Route
        path="/studio/check"
        element={protect(<InspectModelPage />, '/studio/check')}
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

export function App() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  )
}

export default App
