import { useAuth } from "../../context/AuthContext";
import { useLocation, Navigate, Outlet } from "react-router-dom";

export default function ProtectedRoutes() {
  const { accessToken, authLoading } = useAuth();
  const location = useLocation();

  if (authLoading) {
    return <p>Checking authentication</p>;
  }

  if (!accessToken) {
    return (
      <Navigate
        to="/login"
        state={{ from: location.pathname + location.search }}
        replace
      />
    );
  }

  return <Outlet />;
}
