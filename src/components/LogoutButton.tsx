"use client";

export default function LogoutButton() {
  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    window.location.href = "/admin/login";
  }
  return <button onClick={logout} style={{ background: "#fff", border: "1px solid var(--line)", padding: "10px 15px", borderRadius: 8, fontSize: 14 }}>ออกจากระบบ</button>;
}
