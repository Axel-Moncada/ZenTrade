"use client";

import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";

/**
 * Switch de tema claro/oscuro del sidebar.
 * El selector de idioma se quitó el 2026-12-14: el producto es solo inglés.
 */
export function LandingControls() {
  const [isLight, setIsLight] = useState(false);
  const [mounted, setMounted] = useState(false);

  // Read persisted theme
  useEffect(() => {
    const saved = localStorage.getItem("zentrade-theme");
    setIsLight(saved === "light");
    setMounted(true);
  }, []);

  const toggleTheme = () => {
    const next = !isLight;
    setIsLight(next);
    if (next) {
      document.documentElement.classList.add("light-mode");
      localStorage.setItem("zentrade-theme", "light");
    } else {
      document.documentElement.classList.remove("light-mode");
      localStorage.setItem("zentrade-theme", "dark");
    }
  };

  if (!mounted) return null;

  return (
    <div className="flex items-center gap-2">
      <button
        onClick={toggleTheme}
        role="switch"
        aria-checked={isLight}
        aria-label={isLight ? "Switch to dark mode" : "Switch to light mode"}
        className={`relative inline-flex h-7 w-[52px] shrink-0 items-center rounded-full border transition-all duration-300 ease-in-out
          ${isLight
            ? "bg-slate-100 border-slate-300"
            : "bg-[#0d1117] border-white/20 hover:border-white/35"
          }`}
      >
        {/* Moon icon (left track — dark mode label) */}
        <Moon
          className={`absolute left-1.5 h-3 w-3 transition-opacity duration-200 ${
            isLight ? "opacity-25 text-slate-400" : "opacity-0"
          }`}
          strokeWidth={2.5}
        />
        {/* Sun icon (right track — light mode label) */}
        <Sun
          className={`absolute right-1.5 h-3 w-3 transition-opacity duration-200 ${
            isLight ? "opacity-0" : "opacity-25 text-white"
          }`}
          strokeWidth={2.5}
        />
        {/* Sliding circle with icon inside */}
        <span
          className={`absolute flex h-[22px] w-[22px] items-center justify-center rounded-full shadow-md transition-all duration-300 ease-in-out
            ${isLight
              ? "translate-x-[27px] bg-slate-700"
              : "translate-x-[2px] bg-white"
            }`}
        >
          {isLight
            ? <Sun className="h-3 w-3 text-amber-300" strokeWidth={2.5} />
            : <Moon className="h-3 w-3 text-slate-700" strokeWidth={2.5} />
          }
        </span>
      </button>
    </div>
  );
}
