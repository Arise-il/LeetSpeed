import {
  createBrowserRouter,
  createRoutesFromElements,
  Route,
  RouterProvider,
  useNavigate,
} from "react-router-dom";

import MainLayout from "./layouts/MainLayout";
import ProtectedRoutes from "./components/auth/ProtectedRoutes";

import AdminRoute from "./admin/routes/AdminRoute";
import AdminLayout from "./admin/layouts/AdminLayout";
import OverviewPage from "./admin/pages/OverviewPage";
import UsersPage from "./admin/pages/UsersPage";
import ParagraphsPage from "./admin/pages/ParagraphsPage";

import HomePage from "./pages/HomePage";
import SignInPage from "./pages/SignInPage";
import SignUpPage from "./pages/SignUpPage";
import ForgotPasswordPage from "./pages/ForgotPasswordPage";
import VerifyEmailPage from "./pages/VerifyEmailPage";
import ResetPasswordPage from "./pages/ResetPasswordPage";
import PlacementTestsPage from "./pages/PlacementTestsPage";
import LeaderboardPage from "./pages/LeaderboardPage";
import About from "./pages/AboutPage";
import PrivacyPolicyPage from "./pages/PrivacyPolicyPage";
import TermsOfServicePage from "./pages/TermsOfServicePage";
import ProfilePage from "./pages/ProfilePage";
import SettingsPage from "./pages/SettingsPage";
import PrivateRacePage from "./pages/PrivateRacePage";
import RoomPage from "./pages/RoomPage";
import QuickRacePage from "./pages/QuickRacePage";
import MatchFoundPage from "./pages/MatchFoundPage";
import MatchPage from "./pages/MatchPage";
import RacePage from "./pages/RacePage";
import FriendsPage from "./pages/FriendsPage";
import NotFoundPage from "./pages/NotFoundPage";
import GoogleCallback from "./components/auth/GoogleCallback";

function TestRacePage() {
  const navigate = useNavigate();
  return <RacePage onExit={() => navigate("/")} />;
}

const router = createBrowserRouter(
  createRoutesFromElements(
    <>
      <Route element={<MainLayout />}>
        {/* Public routes */}
        <Route path="/" element={<HomePage />} />
        <Route path="/login" element={<SignInPage />} />
        <Route path="/register" element={<SignUpPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/verify-email" element={<VerifyEmailPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="/leaderboard" element={<LeaderboardPage />} />
        <Route path="/about" element={<About />} />
        <Route path="/privacy-policy" element={<PrivacyPolicyPage />} />
        <Route path="/terms-of-service" element={<TermsOfServicePage />} />
        <Route path="/auth/google/callback" element={<GoogleCallback />} />

        {/* Protected routes */}
        <Route element={<ProtectedRoutes />}>
          <Route path="/placement-tests" element={<PlacementTestsPage />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/profile/:userId" element={<ProfilePage />} />
          <Route path="/friends" element={<FriendsPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/race/private/create" element={<PrivateRacePage />} />
          <Route path="/room/:roomId" element={<RoomPage />} />
          <Route path="/race/quick" element={<QuickRacePage />} />
          <Route path="/match-found" element={<MatchFoundPage />} />
          <Route path="/match/:matchId" element={<MatchPage />} />
        </Route>

        {/* to test the race page */}
        <Route path="/race" element={<TestRacePage />} />

        <Route path="*" element={<NotFoundPage />} />
      </Route>

      {/* Admin routes — separate from MainLayout */}
      <Route element={<AdminRoute />}>
        <Route path="/admin" element={<AdminLayout />}>
          <Route index element={<OverviewPage />} />
          <Route path="users" element={<UsersPage />} />
          <Route path="paragraphs" element={<ParagraphsPage />} />
        </Route>
      </Route>
    </>,
  ),
);

export default function App() {
  return <RouterProvider router={router} />;
}
