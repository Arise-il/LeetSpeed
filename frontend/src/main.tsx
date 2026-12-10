import React from "react";
import ReactDOM from "react-dom/client";
import AuthProvider from "./context/AuthProvider";
import ToastProvider from "./context/ToastProvider";

import "./index.css";
import App from "./App.tsx";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <ToastProvider>
      <AuthProvider>
        <App />
      </AuthProvider>
    </ToastProvider>
  </React.StrictMode>,
);
