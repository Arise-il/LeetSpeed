
import type { ReactNode } from "react";
import { Link } from "react-router-dom";

type AuthCardProps = {
  mode: "signin" | "signup" | "standalone";
  children: ReactNode;
};

function handleGoogleSignIn() {
  window.location.assign(
    "/api/auth/google"
  );
}

export default function AuthCard({
  mode,
  children,
}: AuthCardProps) {

  const tabBase =
    "flex h-[50px] min-w-0 flex-1 items-center justify-center rounded-[17.5px] text-base font-normal transition-colors sm:text-[20px]";

  const activeTab =
    "bg-brand text-primary-foreground";

  const inactiveTab =
    "border border-foreground/20 bg-accent/50 text-foreground hover:bg-accent";

  return (
    <div className="w-full rounded-[35px] border border-border bg-surface px-5 py-5 sm:px-10 sm:py-7 xl:px-[79px] xl:py-8">
      <div className="mx-auto w-full max-w-[440px]">

        {mode !== "standalone" && (
          <>
            {/* Authentication tabs */}
            <nav aria-label="Authentication" className="flex w-full">
              <Link
                to="/login"
                aria-current={mode === "signin" ? "page" : undefined}
                className={`${tabBase} ${mode === "signin" ? activeTab : inactiveTab
                  }`}
              >
                Sign in
              </Link>

              <Link
                to="/register"
                aria-current={mode === "signup" ? "page" : undefined}
                className={`${tabBase} ${mode === "signup" ? activeTab : inactiveTab
                  }`}
              >
                Sign up
              </Link>
            </nav>

            {import.meta.env.VITE_PUBLIC_DEMO !== "true" && (
              <>
                <button
                  type="button"
                  onClick={handleGoogleSignIn}
                  className="mt-5 flex h-[50px] w-full items-center justify-center gap-3 rounded-[17.5px] border border-foreground/20 bg-border px-4 text-sm font-medium text-foreground disabled:cursor-not-allowed sm:text-[18px]"
                >
                  <span aria-hidden="true" className="font-bold text-brand">
                    G
                  </span>
                  Continue with Google
                </button>

                {/* Divider */}
                <div className="my-5 flex items-center gap-4">
                  <span className="h-px flex-1 bg-border" />
                  <span className="text-sm text-foreground">or</span>
                  <span className="h-px flex-1 bg-border" />
                </div>
              </>
            )}
          </>
        )}

        {/* Authentication content */}
        {children}
      </div>
    </div>
  );
}
