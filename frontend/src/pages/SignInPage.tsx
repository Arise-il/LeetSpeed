import { useState, SubmitEvent } from "react";
import { Link } from "react-router-dom";

export default function SignInPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  function handleSubmit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    console.log("Email: " + email);
    console.log("Password: " + password);
  }

  return (
    <>
      <h1>Welcome <span className="text-primary">Back</span></h1>
      <p>Sign in to continue you typing journey</p>
      <Link to="/login">Sign in</Link>
      <Link to="/register">Sign up</Link>
      <form onSubmit={handleSubmit}>
        <label htmlFor="email">Email</label>
        <input type="email"
          onChange={(e)=>setEmail(e.target.value)}
          placeholder="you@example.com" required/>
        <label htmlFor="password">Password</label>
        <input type="password"
          onChange={(e)=>setPassword(e.target.value)}
          placeholder="Enter you password" required/>
        <button type="submit">Sign  in </button>
      </form>
    </>
  );
}
