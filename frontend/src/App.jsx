import { Routes, Route, Navigate } from "react-router-dom";
import { Provider, useAuth } from "./context";
import Auth from "./pages/Auth";
import Dashboard from "./pages/Dashboard";
import Workspaces from "./pages/Workspaces";
import Workspace from "./pages/Workspace";
import Profile from "./pages/Profile";
import Directory from "./pages/Directory";
import UserProfile from "./pages/UserProfile";
import Messages from "./pages/Messages";
import Search from "./pages/Search";
import Notifications from "./pages/Notifications";
import Tasks from "./pages/Tasks";
import Analytics from "./pages/Analytics";
import Settings from "./pages/Settings";

function Guard({ children }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f4f6f1]">
        <div className="flex flex-col items-center gap-3">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-[#153b32] border-t-transparent" />
          <p className="text-sm font-bold text-[#153b32]">Loading CollabSpace...</p>
        </div>
      </div>
    );
  }
  return user ? children : <Navigate to="/login" replace />;
}

export default function App() {
  return (
    <Provider>
      <Routes>
        <Route path="/login" element={<Auth />} />
        <Route path="/register" element={<Auth register />} />

        <Route
          path="*"
          element={
            <Guard>
              <Routes>
                <Route path="/dashboard" element={<Dashboard />} />
                <Route path="/workspaces" element={<Workspaces />} />
                <Route path="/workspace/:id" element={<Workspace />} />
                <Route path="/workspace/:id/members" element={<Workspace defaultTab="members" />} />
                <Route path="/workspace/:id/analytics" element={<Analytics />} />
                <Route path="/profile" element={<Profile />} />
                <Route path="/directory" element={<Directory />} />
                <Route path="/user/:id" element={<UserProfile />} />
                <Route path="/messages" element={<Messages />} />
                <Route
                  path="/messages/:conversationId"
                  element={<Messages />}
                />
                <Route path="/search" element={<Search />} />
                <Route path="/notifications" element={<Notifications />} />
                <Route path="/tasks" element={<Tasks />} />
                <Route path="/analytics" element={<Analytics />} />
                <Route path="/analytics/:id" element={<Analytics />} />
                <Route path="/settings" element={<Settings />} />
                <Route
                  path="*"
                  element={<Navigate to="/dashboard" replace />}
                />
              </Routes>
            </Guard>
          }
        />
      </Routes>
    </Provider>
  );
}
