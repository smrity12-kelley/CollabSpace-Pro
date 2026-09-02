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
  const { user } = useAuth();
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
