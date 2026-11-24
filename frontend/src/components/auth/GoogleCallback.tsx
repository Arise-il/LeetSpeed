
import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { refreshAccessToken } from "../../services/apiClient";
import { useAuth } from "../../context/AuthContext";

export default function GoogleCallback() {
  const { login } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;

    async function completeGoogleSignIn() {
      try {
        const response = await refreshAccessToken();

        if (!active) return;

        login(response.accessToken);
        console.log("accessToken:", response.accessToken);
        navigate("/", { replace: true });
      } catch {
        if (!active) return;

        console.error("Failed to complete Google sign-in.");
        navigate("/login", { replace: true });
      }
    }

    completeGoogleSignIn();

    return () => {
      active = false;
    };
  }, [login, navigate]);

  return <p>Completing Google sign-in...</p>;
}
