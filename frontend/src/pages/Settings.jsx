import { useState } from "react";
import {
  Bell,
  Check,
  Lock,
  Monitor,
  Moon,
  Palette,
  Shield,
  Sun,
  UserRound,
  AlertCircle,
  KeyRound,
  Eye,
} from "lucide-react";
import { Link } from "react-router-dom";
import api from "../services/api";
import { useAuth } from "../context";
import { Card, Layout, SectionLabel, Avatar } from "../components";

const themes = [
  ["light", "Light", "Bright and focused", Sun],
  ["dark", "Dark", "Easy on the eyes", Moon],
  ["system", "System", "Follow your device", Monitor],
];

export default function Settings() {
  const { user, setUser } = useAuth();
  const [activeTab, setActiveTab] = useState("Appearance");

  // Appearance state
  const [theme, setTheme] = useState(user?.theme || "light");
  const [appearanceMsg, setAppearanceMsg] = useState("");
  const [savingAppearance, setSavingAppearance] = useState(false);

  // Profile state
  const [profileForm, setProfileForm] = useState({
    name: user?.name || "",
    jobTitle: user?.jobTitle || "",
    bio: user?.bio || "",
  });
  const [profileMsg, setProfileMsg] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);

  // Notification preferences state
  const [notifSettings, setNotifSettings] = useState({
    messages: user?.notificationSettings?.messages !== false,
    mentions: user?.notificationSettings?.mentions !== false,
    directMessages: user?.notificationSettings?.directMessages !== false,
  });
  const [notifMsg, setNotifMsg] = useState("");
  const [savingNotifs, setSavingNotifs] = useState(false);

  // Privacy state
  const [privacySettings, setPrivacySettings] = useState({
    showOnlineStatus: user?.status !== "offline",
  });
  const [privacyMsg, setPrivacyMsg] = useState("");

  // Security (Change Password) state
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [securityMsg, setSecurityMsg] = useState({ text: "", type: "" });
  const [savingSecurity, setSavingSecurity] = useState(false);

  // Save Appearance
  async function saveAppearance() {
    setSavingAppearance(true);
    setAppearanceMsg("");
    try {
      const response = await api.put("/auth/settings", { theme });
      setUser(response.data.user);
      localStorage.setItem("collab_user", JSON.stringify(response.data.user));
      document.documentElement.dataset.theme = theme;
      setAppearanceMsg("Appearance saved successfully");
    } catch {
      setAppearanceMsg("Could not save appearance settings");
    } finally {
      setSavingAppearance(false);
    }
  }

  // Save Profile quick details
  async function saveProfile(e) {
    e.preventDefault();
    setSavingProfile(true);
    setProfileMsg("");
    try {
      const response = await api.put("/auth/profile", profileForm);
      setUser(response.data.user);
      localStorage.setItem("collab_user", JSON.stringify(response.data.user));
      setProfileMsg("Profile updated successfully");
    } catch (err) {
      setProfileMsg(err.response?.data?.message || "Could not update profile");
    } finally {
      setSavingProfile(false);
    }
  }

  // Save Notification preferences
  async function saveNotifications() {
    setSavingNotifs(true);
    setNotifMsg("");
    try {
      const response = await api.put("/auth/settings", {
        notificationSettings: notifSettings,
      });
      setUser(response.data.user);
      localStorage.setItem("collab_user", JSON.stringify(response.data.user));
      setNotifMsg("Notification preferences saved");
    } catch {
      setNotifMsg("Could not save notification preferences");
    } finally {
      setSavingNotifs(false);
    }
  }

  // Save Password
  async function savePassword(e) {
    e.preventDefault();
    setSecurityMsg({ text: "", type: "" });

    if (passwordForm.newPassword.length < 6) {
      setSecurityMsg({ text: "New password must be at least 6 characters", type: "error" });
      return;
    }

    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      setSecurityMsg({ text: "New passwords do not match", type: "error" });
      return;
    }

    setSavingSecurity(true);
    try {
      await api.post("/auth/change-password", {
        currentPassword: passwordForm.currentPassword,
        newPassword: passwordForm.newPassword,
      });
      setSecurityMsg({ text: "Password changed successfully!", type: "success" });
      setPasswordForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
    } catch (err) {
      setSecurityMsg({
        text: err.response?.data?.message || "Failed to change password",
        type: "error",
      });
    } finally {
      setSavingSecurity(false);
    }
  }

  const tabs = [
    [Palette, "Appearance"],
    [UserRound, "Profile"],
    [Bell, "Notifications"],
    [Shield, "Privacy"],
    [Lock, "Security"],
  ];

  return (
    <Layout>
      <div className="mx-auto max-w-5xl px-4 py-7 sm:px-6 sm:py-10">
        <div className="max-w-2xl">
          <SectionLabel>Workspace preferences</SectionLabel>
          <h1 className="text-4xl font-black tracking-[-.045em] text-[#17352f]">Settings</h1>
          <p className="mt-2 text-sm leading-6 text-[#71807a]">
            Tune CollabSpace to fit the way you work.
          </p>
        </div>

        <div className="mt-8 grid gap-6 lg:grid-cols-[220px_1fr]">
          {/* Settings Navigation Sidebar */}
          <aside className="hidden lg:block">
            <div className="sticky top-28 space-y-1">
              {tabs.map(([Icon, label]) => {
                const active = activeTab === label;
                return (
                  <button
                    key={label}
                    onClick={() => setActiveTab(label)}
                    className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-left text-sm font-bold transition ${
                      active
                        ? "bg-[#153b32] text-white shadow-sm"
                        : "text-[#71807a] hover:bg-white hover:text-[#153b32]"
                    }`}
                  >
                    <Icon size={16} />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>
          </aside>

          {/* Settings Content Area */}
          <div>
            {/* Appearance Tab */}
            {activeTab === "Appearance" && (
              <Card className="overflow-hidden">
                <div className="border-b border-[#e5ebe6] p-5 sm:p-7">
                  <div className="flex items-start gap-3">
                    <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#e4f3ec] text-[#39705c]">
                      <Palette size={19} />
                    </span>
                    <div>
                      <h2 className="text-lg font-black text-[#17352f]">Appearance</h2>
                      <p className="mt-1 text-xs text-[#84918a]">
                        Choose how CollabSpace looks on this device.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="p-5 sm:p-7">
                  <div className="grid gap-3 sm:grid-cols-3">
                    {themes.map(([value, label, description, Icon]) => (
                      <button
                        key={value}
                        onClick={() => {
                          setTheme(value);
                          document.documentElement.dataset.theme = value;
                        }}
                        className={`relative rounded-2xl border p-4 text-left transition hover:-translate-y-0.5 ${
                          theme === value
                            ? "border-[#153b32] bg-[#eaf4ee] shadow-[0_8px_20px_rgba(21,59,50,.08)]"
                            : "border-[#dce5df] bg-white hover:border-[#9eb8aa]"
                        }`}
                      >
                        <Icon
                          size={18}
                          className={theme === value ? "text-[#39705c]" : "text-[#84918a]"}
                        />
                        <p className="mt-5 text-sm font-black text-[#30483f]">{label}</p>
                        <p className="mt-1 text-xs text-[#89958f]">{description}</p>
                        {theme === value && (
                          <span className="absolute right-3 top-3 grid h-5 w-5 place-items-center rounded-full bg-[#153b32] text-white">
                            <Check size={12} />
                          </span>
                        )}
                      </button>
                    ))}
                  </div>

                  <div className="mt-7 flex items-center justify-between border-t border-[#e5ebe6] pt-5">
                    <p
                      className={`text-xs font-bold ${
                        appearanceMsg.includes("Could") ? "text-red-600" : "text-[#39705c]"
                      }`}
                    >
                      {appearanceMsg}
                    </p>
                    <button
                      onClick={saveAppearance}
                      disabled={savingAppearance}
                      className="rounded-xl bg-[#153b32] px-5 py-3 text-xs font-black text-white transition hover:bg-[#205746] disabled:opacity-50"
                    >
                      {savingAppearance ? "Saving..." : "Save changes"}
                    </button>
                  </div>
                </div>
              </Card>
            )}

            {/* Profile Tab */}
            {activeTab === "Profile" && (
              <Card className="overflow-hidden">
                <div className="border-b border-[#e5ebe6] p-5 sm:p-7">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#e4f3ec] text-[#39705c]">
                        <UserRound size={19} />
                      </span>
                      <div>
                        <h2 className="text-lg font-black text-[#17352f]">Profile Preferences</h2>
                        <p className="mt-1 text-xs text-[#84918a]">
                          Quick settings for your account and identity.
                        </p>
                      </div>
                    </div>
                    <Link
                      to="/profile"
                      className="rounded-xl border border-[#dce3dc] px-3 py-1.5 text-xs font-bold text-[#173d32] hover:bg-[#f0f3ef]"
                    >
                      Full Profile Editor
                    </Link>
                  </div>
                </div>

                <form onSubmit={saveProfile} className="p-5 sm:p-7 space-y-4">
                  <div>
                    <label className="mb-1 block text-xs font-bold text-[#30483f]">Full Name</label>
                    <input
                      required
                      value={profileForm.name}
                      onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
                      className="w-full rounded-xl border border-[#dce3dc] p-3 text-sm outline-none focus:border-[#153b32]"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-bold text-[#30483f]">Job Title</label>
                    <input
                      value={profileForm.jobTitle}
                      onChange={(e) => setProfileForm({ ...profileForm, jobTitle: e.target.value })}
                      placeholder="e.g. Senior Software Engineer"
                      className="w-full rounded-xl border border-[#dce3dc] p-3 text-sm outline-none focus:border-[#153b32]"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-bold text-[#30483f]">Bio</label>
                    <textarea
                      rows={3}
                      value={profileForm.bio}
                      onChange={(e) => setProfileForm({ ...profileForm, bio: e.target.value })}
                      placeholder="Short summary about you..."
                      className="w-full resize-none rounded-xl border border-[#dce3dc] p-3 text-sm outline-none focus:border-[#153b32]"
                    />
                  </div>

                  <div className="flex items-center justify-between border-t border-[#e5ebe6] pt-4">
                    <p className="text-xs font-bold text-[#39705c]">{profileMsg}</p>
                    <button
                      type="submit"
                      disabled={savingProfile}
                      className="rounded-xl bg-[#153b32] px-5 py-3 text-xs font-black text-white hover:bg-[#205746]"
                    >
                      {savingProfile ? "Saving..." : "Save Profile"}
                    </button>
                  </div>
                </form>
              </Card>
            )}

            {/* Notifications Tab */}
            {activeTab === "Notifications" && (
              <Card className="overflow-hidden">
                <div className="border-b border-[#e5ebe6] p-5 sm:p-7">
                  <div className="flex items-start gap-3">
                    <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#fff0d0] text-[#a16b21]">
                      <Bell size={19} />
                    </span>
                    <div>
                      <h2 className="text-lg font-black text-[#17352f]">
                        Notification Preferences
                      </h2>
                      <p className="mt-1 text-xs text-[#84918a]">
                        Choose which events trigger real-time notification alerts.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="p-5 sm:p-7 space-y-4">
                  {[
                    [
                      "directMessages",
                      "Direct Messages",
                      "Notify when a colleague sends you a 1-to-1 direct message.",
                    ],
                    [
                      "mentions",
                      "@Mentions",
                      "Notify when someone mentions your username in a channel message.",
                    ],
                    [
                      "messages",
                      "Channel Activity",
                      "Notify when new threads or updates occur in your active spaces.",
                    ],
                  ].map(([key, label, desc]) => (
                    <div
                      key={key}
                      className="flex items-center justify-between rounded-2xl border border-[#dce3dc] p-4"
                    >
                      <div>
                        <p className="text-sm font-bold text-[#173d32]">{label}</p>
                        <p className="mt-0.5 text-xs text-[#718078]">{desc}</p>
                      </div>
                      <input
                        type="checkbox"
                        checked={notifSettings[key]}
                        onChange={(e) =>
                          setNotifSettings((prev) => ({ ...prev, [key]: e.target.checked }))
                        }
                        className="h-5 w-5 accent-[#153b32] cursor-pointer"
                      />
                    </div>
                  ))}

                  <div className="flex items-center justify-between border-t border-[#e5ebe6] pt-4">
                    <p className="text-xs font-bold text-[#39705c]">{notifMsg}</p>
                    <button
                      onClick={saveNotifications}
                      disabled={savingNotifs}
                      className="rounded-xl bg-[#153b32] px-5 py-3 text-xs font-black text-white hover:bg-[#205746]"
                    >
                      {savingNotifs ? "Saving..." : "Save Preferences"}
                    </button>
                  </div>
                </div>
              </Card>
            )}

            {/* Privacy Tab */}
            {activeTab === "Privacy" && (
              <Card className="overflow-hidden">
                <div className="border-b border-[#e5ebe6] p-5 sm:p-7">
                  <div className="flex items-start gap-3">
                    <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#e4f3ec] text-[#39705c]">
                      <Shield size={19} />
                    </span>
                    <div>
                      <h2 className="text-lg font-black text-[#17352f]">Privacy & Visibility</h2>
                      <p className="mt-1 text-xs text-[#84918a]">
                        Control how your presence and activity is shared with teammates.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="p-5 sm:p-7 space-y-4">
                  <div className="flex items-center justify-between rounded-2xl border border-[#dce3dc] p-4">
                    <div>
                      <p className="text-sm font-bold text-[#173d32]">Online Presence Indicator</p>
                      <p className="mt-0.5 text-xs text-[#718078]">
                        Show a green dot when you are actively connected to CollabSpace.
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={privacySettings.showOnlineStatus}
                      onChange={(e) =>
                        setPrivacySettings({ showOnlineStatus: e.target.checked })
                      }
                      className="h-5 w-5 accent-[#153b32] cursor-pointer"
                    />
                  </div>

                  <p className="text-xs text-[#718078]">
                    Your email address is kept private and is never shown to members outside of your workspaces.
                  </p>
                </div>
              </Card>
            )}

            {/* Security Tab */}
            {activeTab === "Security" && (
              <Card className="overflow-hidden">
                <div className="border-b border-[#e5ebe6] p-5 sm:p-7">
                  <div className="flex items-start gap-3">
                    <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#fff0d0] text-[#a16b21]">
                      <Lock size={19} />
                    </span>
                    <div>
                      <h2 className="text-lg font-black text-[#17352f]">Security & Password</h2>
                      <p className="mt-1 text-xs text-[#84918a]">
                        Update your password to keep your account secure.
                      </p>
                    </div>
                  </div>
                </div>

                <form onSubmit={savePassword} className="p-5 sm:p-7 space-y-4">
                  {securityMsg.text && (
                    <div
                      className={`flex items-center gap-2 rounded-xl p-3 text-xs font-bold ${
                        securityMsg.type === "error"
                          ? "bg-red-50 text-red-700"
                          : "bg-green-50 text-green-700"
                      }`}
                    >
                      {securityMsg.type === "error" ? <AlertCircle size={15} /> : <Check size={15} />}
                      <span>{securityMsg.text}</span>
                    </div>
                  )}

                  <div>
                    <label className="mb-1 block text-xs font-bold text-[#30483f]">
                      Current Password
                    </label>
                    <input
                      required
                      type="password"
                      value={passwordForm.currentPassword}
                      onChange={(e) =>
                        setPasswordForm({ ...passwordForm, currentPassword: e.target.value })
                      }
                      placeholder="••••••••"
                      className="w-full rounded-xl border border-[#dce3dc] p-3 text-sm outline-none focus:border-[#153b32]"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-bold text-[#30483f]">
                      New Password (min 6 characters)
                    </label>
                    <input
                      required
                      minLength={6}
                      type="password"
                      value={passwordForm.newPassword}
                      onChange={(e) =>
                        setPasswordForm({ ...passwordForm, newPassword: e.target.value })
                      }
                      placeholder="••••••••"
                      className="w-full rounded-xl border border-[#dce3dc] p-3 text-sm outline-none focus:border-[#153b32]"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-bold text-[#30483f]">
                      Confirm New Password
                    </label>
                    <input
                      required
                      minLength={6}
                      type="password"
                      value={passwordForm.confirmPassword}
                      onChange={(e) =>
                        setPasswordForm({ ...passwordForm, confirmPassword: e.target.value })
                      }
                      placeholder="••••••••"
                      className="w-full rounded-xl border border-[#dce3dc] p-3 text-sm outline-none focus:border-[#153b32]"
                    />
                  </div>

                  <div className="pt-2">
                    <button
                      type="submit"
                      disabled={savingSecurity}
                      className="rounded-xl bg-[#153b32] px-5 py-3 text-xs font-black text-white transition hover:bg-[#205746] disabled:opacity-50"
                    >
                      {savingSecurity ? "Updating Password..." : "Change Password"}
                    </button>
                  </div>
                </form>
              </Card>
            )}
          </div>
        </div>
      </div>
    </Layout>
  );
}