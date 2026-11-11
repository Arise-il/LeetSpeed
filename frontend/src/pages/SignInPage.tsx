import AuthCard from "../components/auth/AuthCard";
import AuthLayout from "../layouts/AuthLayout";
import SignInForm from "../components/auth/SignInForm";

export default function SignInPage() {
  return (
    <AuthLayout
      title={
        <>
          Welcome <span className="text-brand">Back</span>
        </>
      }
      subtitle="Sign in to continue your typing journey."
    >
      <AuthCard mode="signin">
        <SignInForm/>
      </AuthCard>
    </AuthLayout>
  );
}
