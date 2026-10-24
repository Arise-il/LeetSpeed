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

// import { useState, SubmitEventHandler } from "react";
// import { Link } from "react-router-dom";

// export default function SignInPage() {
//   const [email, setEmail] = useState("");
//   const [password, setPassword] = useState("");

//   const handleSubmit: SubmitEventHandler<HTMLFormElement> = (e) => {
//     e.preventDefault();
//     console.log("Form submitted!");
//   };

//   return (
//     <>
//       <h1>
//         Welcome <span className="text-primary">Back</span>
//       </h1>
//       <p>Sign in to continue you typing journey</p>
//       <Link to="/login">Sign in</Link>
//       <Link to="/register">Sign up</Link>
//       <form onSubmit={handleSubmit}>
//         <label htmlFor="email">Email</label>
//         <input
//           type="email"
//           value={email}
//           name="email"
//           id="email"
//           onChange={(e) => setEmail(e.target.value)}
//           placeholder="you@example.com"
//           autoComplete="email"
//           required
//         />
//         <label htmlFor="password">Password</label>
//         <input
//           type="password"
//           value={password}
//           name="password"
//           id="password"
//           onChange={(e) => setPassword(e.target.value)}
//           placeholder="Enter you password"
//           required
//         />
//         <button type="submit">Sign in </button>
//       </form>
//     </>
//   );
// }
