import { useState } from "react";
import api from "../services/api";
import { useAuth } from "../context";
import { Card, Layout } from "../components";

export default function Settings() {
  const { user, setUser } = useAuth();
  const [theme, setTheme] = useState(user?.theme || "light");
  const [msg, setMsg] = useState("");

  async function save() {
    const r = await api.put("/auth/settings", { theme });
    setUser(r.data.user);
    localStorage.setItem("collab_user", JSON.stringify(r.data.user));
    setMsg("Settings saved.");
  }

  return (
    <Layout>
      <div className="mx-auto max-w-3xl px-5 py-8">
        <h1 className="text-4xl font-black">Settings</h1>

        <Card className="mt-7 p-7">
          <h2 className="text-xl font-black">Appearance</h2>

          <div className="mt-4 grid grid-cols-3 gap-2">
            {["light", "dark", "system"].map((x) => (
              <button
                key={x}
                onClick={() => setTheme(x)}
                className={`rounded-2xl border p-4 text-sm font-black ${
                  theme === x
                    ? "border-[#806ef0] bg-[#eeeafe]"
                    : "bg-white"
                }`}
              >
                {x}
              </button>
            ))}
          </div>

          <button
            onClick={save}
            className="mt-5 rounded-2xl bg-[#17352f] px-5 py-3 font-black text-white"
          >
            Save settings
          </button>

          {msg && (
            <p className="mt-3 text-sm font-bold text-green-700">{msg}</p>
          )}
        </Card>
      </div>
    </Layout>
  );
}
