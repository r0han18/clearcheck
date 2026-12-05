"use client";

export function ThemeToggle() {
  function toggleTheme() {
    const root = document.documentElement;
    const nextDark = !root.classList.contains("dark");

    root.classList.toggle("dark", nextDark);
    root.style.colorScheme = nextDark ? "dark" : "light";

    try {
      localStorage.setItem("clearcheck-theme", nextDark ? "dark" : "light");
    } catch {
      // The theme still works for this session if storage is unavailable.
    }
  }

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label="Toggle dark mode"
      title="Toggle dark mode"
      className="hidden h-9 items-center gap-2 rounded-xl border border-[#dfe4ea] bg-white px-3 text-xs font-semibold text-[#596575] transition hover:border-[#c7cfda] hover:bg-[#f7f8fa] hover:text-[#2d3643] focus:outline-none focus:ring-2 focus:ring-[#c7d2fe] dark:border-[#334052] dark:bg-[#1b2430] dark:text-[#b3bdc9] dark:hover:border-[#435168] dark:hover:bg-[#222d3b] dark:hover:text-[#edf1f6] dark:focus:ring-[#3f4b70] sm:inline-flex"
    >
      <svg
        viewBox="0 0 20 20"
        fill="none"
        className="h-4 w-4 dark:hidden"
        aria-hidden="true"
      >
        <path
          d="M15.5 12.1A6.2 6.2 0 0 1 7.9 4.5 6.3 6.3 0 1 0 15.5 12.1Z"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <svg
        viewBox="0 0 20 20"
        fill="none"
        className="hidden h-4 w-4 dark:block"
        aria-hidden="true"
      >
        <circle cx="10" cy="10" r="3.2" stroke="currentColor" strokeWidth="1.6" />
        <path
          d="M10 2.5v1.8M10 15.7v1.8M2.5 10h1.8M15.7 10h1.8M4.7 4.7l1.3 1.3M14 14l1.3 1.3M15.3 4.7 14 6M6 14l-1.3 1.3"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      </svg>
      <span className="dark:hidden">Dark</span>
      <span className="hidden dark:inline">Light</span>
    </button>
  );
}