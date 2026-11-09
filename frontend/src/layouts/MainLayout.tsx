import { Outlet } from "react-router-dom";

import Header from "../components/layout/Header";
import Footer from "../components/layout/Footer";

import backgroundImage from "../assets/images/background.png";

export default function MainLayout() {
  return (
    <div className="relative flex h-dvh flex-col overflow-hidden bg-background">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-cover bg-center bg-no-repeat opacity-55"
        style={{
          backgroundImage: `url(${backgroundImage})`,
        }}
      />

      <div className="relative z-40 shrink-0">
        <Header />
      </div>

      <main className="relative flex z-0 min-h-0 flex-1 overflow-hidden">
        <Outlet />
      </main>

      <div className="relative z-10 shrink-0">
        <Footer />
      </div>
    </div>
  );
}
