import { Outlet } from 'react-router'
import { useAuth } from '../../hooks/use-auth.tsx'
import { LoginPage } from '../../routes/login.tsx'
import { SetupPage } from '../../routes/setup.tsx'

export function AuthGuard(): React.ReactElement {
  const { isLoading, isAuthenticated, isSetup } = useAuth()

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <span className="loading loading-spinner loading-lg text-primary" />
      </div>
    )
  }

  if (isAuthenticated) {
    return <Outlet />
  }

  if (isSetup === false) {
    return <SetupPage />
  }

  return <LoginPage />
}
