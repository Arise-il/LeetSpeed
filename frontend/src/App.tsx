import { Routes, Route } from "react-router-dom";

import MainLayout from "./layouts/MainLayout";

import HomePage from "./pages/HomePage";
import SignInPage from "./pages/SignInPage";
import SignUpPage from "./pages/SignUpPage";
import ForgotPasswordPage from "./pages/ForgotPasswordPage";
import PlacementTestsPage from "./pages/PlacementTestsPage";
import LeaderboardPage from "./pages/LeaderboardPage";
import About from "./pages/AboutPage";
import ProfilePage from "./pages/ProfilePage";
import SettingsPage from "./pages/SettingsPage";
import PrivateRacePage from "./pages/PrivateRacePage";
import RoomPage from "./pages/RoomPage";
import QuickRacePage from "./pages/QuickRacePage";
import MatchFoundPage from "./pages/MatchFoundPage";
import MatchPage from "./pages/MatchPage";
import NotFoundPage from "./pages/NotFoundPage";

export default function App() {
  return (
    <Routes>
      <Route element={<MainLayout />}>
        <Route path="/" element={<HomePage />} />
        <Route path="/login" element={<SignInPage />} />
        <Route path="/register" element={<SignUpPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/placement-tests" element={<PlacementTestsPage />} />

        <Route path="/leaderboard" element={<LeaderboardPage />} />
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="/about" element={<About/>}/>

        <Route path="/race/private" element={<PrivateRacePage />} />
        <Route path="/room/:roomId" element={<RoomPage />} />
        <Route path="/race/quick" element={<QuickRacePage />} />
        <Route path="/match-found" element={<MatchFoundPage />} />
        <Route path="/match/:matchId" element={<MatchPage />} />

        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}