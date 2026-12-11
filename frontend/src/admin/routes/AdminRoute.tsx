import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";

export default function AdminRoute() {
  const { accessToken, authLoading, isAdmin } = useAuth();

  if (authLoading) {
    return (
      <div role="status" className="flex h-dvh items-center justify-center bg-background text-foreground">
        Checking authentication...
      </div>
    );
  }

  if (!accessToken) {
    return <Navigate to="/login" replace />;
  }

  if (!isAdmin) {
    return <Navigate to="/" replace />;
  }

  return <Outlet />;
}
