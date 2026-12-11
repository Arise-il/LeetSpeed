import { Outlet } from "react-router-dom";
import AdminSidebar from "../components/AdminSidebar";
import backgroundImage from "../../assets/images/background.png";

export default function AdminLayout() {
  return (
    <div className="relative flex h-dvh flex-col overflow-hidden bg-background font-sans text-foreground md:flex-row">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-cover bg-center bg-no-repeat opacity-55"
        style={{ backgroundImage: `url(${backgroundImage})` }}
      />
      <AdminSidebar />
      <main className="relative min-h-0 min-w-0 flex-1 overflow-y-auto p-4 md:p-8 xl:p-12 2xl:p-16">
        <Outlet />
      </main>
    </div>
  );
}
