import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { LoaderCircle } from "lucide-react";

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
        navigate("/", { replace: true });
      } catch {
        if (!active) return;

        // Use the same inline error UI if the session exchange fails.
        navigate("/login?oauthError=GOOGLE_AUTH_FAILED", { replace: true });
      }
    }

    void completeGoogleSignIn();

    return () => {
      active = false;
    };
  }, [login, navigate]);

  return (
    <div
      role="status"
      className="flex w-full flex-1 flex-col items-center justify-center gap-4 text-foreground"
    >
      <LoaderCircle
        size={36}
        className="animate-spin text-brand"
        aria-hidden="true"
      />
      <div className="text-center">
        <h2 className="text-xl font-semibold">Completing Google sign-in</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Please wait while we securely sign you in.
        </p>
      </div>
    </div>
  );
}
