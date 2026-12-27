"use client";

import React, { useState } from "react";
import { Eye, EyeOff, Landmark, Lock, LogIn, ShieldCheck } from "lucide-react";

interface LoginScreenProps {
  onSuccess: (role: "admin" | "bendahara") => void;
}

export default function LoginScreen({ onSuccess }: LoginScreenProps) {
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!password.trim()) {
      setError("Masukkan password admin terlebih dahulu.");
      return;
    }

    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.message || "Password salah.");
        return;
      }
      onSuccess(json.role || "admin");
    } catch {
      setError("Gagal menghubungi server. Silakan coba lagi.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-indigo-950 to-violet-950 flex items-center justify-center p-4 relative overflow-hidden">
      {/* Decorative Glowing Orbs */}
      <div className="absolute -top-24 -left-24 w-80 h-80 rounded-full bg-indigo-500/20 blur-3xl pointer-events-none" />
      <div className="absolute -bottom-24 -right-24 w-80 h-80 rounded-full bg-fuchsia-500/20 blur-3xl pointer-events-none" />

      <div className="relative w-full max-w-md bg-white/10 backdrop-blur-xl border border-white/15 rounded-3xl p-7 sm:p-9 shadow-2xl text-white">
        <div className="flex flex-col items-center text-center mb-7">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-indigo-500 via-violet-500 to-fuchsia-500 flex items-center justify-center shadow-lg shadow-indigo-500/40 ring-1 ring-white/25 mb-4">
            <Landmark className="w-7 h-7 text-white" />
          </div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-[10px] font-bold uppercase tracking-widest text-indigo-200 mb-2">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
            Portal Admin Desa
          </span>
          <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight">
            Sertifikat Desa Batetangnga
          </h1>
          <p className="text-xs text-slate-300 mt-1">
            Masukkan password Admin atau akun khusus Bendahara
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-indigo-200 mb-1.5">
              Password Admin
            </label>
            <div className="relative flex items-center">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 pointer-events-none" />
              <input
                type={showPassword ? "text" : "password"}
                autoFocus
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (error) setError("");
                }}
                placeholder="Masukkan password..."
                className="w-full pl-10 pr-11 py-3 rounded-xl bg-slate-900/70 border border-white/15 text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-400/30 transition"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 text-slate-400 hover:text-white transition"
                aria-label="Tampilkan atau sembunyikan password"
              >
                {showPassword ? (
                  <EyeOff className="w-4 h-4" />
                ) : (
                  <Eye className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-red-500/20 border border-red-400/40 text-xs font-semibold text-red-200">
              ⚠️ {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3.5 rounded-xl bg-gradient-to-r from-indigo-500 via-violet-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700 disabled:opacity-60 text-white text-sm font-extrabold shadow-lg shadow-indigo-600/30 flex items-center justify-center gap-2 transition"
          >
            <LogIn className="w-4 h-4" />
            <span>{loading ? "Memverifikasi..." : "Masuk ke Panel Admin"}</span>
          </button>
        </form>

        <div className="mt-6 pt-4 border-t border-white/10 text-center text-[11px] text-slate-400">
          Pemerintah Desa Batetangnga • Kec. Binuang, Kab. Polewali Mandar
        </div>
      </div>
    </div>
  );
}
