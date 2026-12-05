import Link from "next/link";
import { ThemeToggle } from "@/components/theme-toggle";

export function SiteHeader() {
  return (
    <header className="border-b border-[#e2e6ec] bg-white/85 backdrop-blur dark:border-[#283240] dark:bg-[#151c25]/85">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5 sm:px-8">
        <Link href="/" className="flex items-center gap-2.5">
          <span className="grid h-8 w-8 place-items-center rounded-xl bg-[#3f4a5a] text-white dark:bg-[#4f46a5]">
            <svg
              viewBox="0 0 20 20"
              fill="none"
              className="h-4.5 w-4.5"
              aria-hidden="true"
            >
              <path
                d="M5 10.5 8.2 14 15 6.5"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </span>
          <span className="font-semibold tracking-tight text-[#2d3643] dark:text-[#edf1f6]">
            ClearCheck
          </span>
        </Link>
        <ThemeToggle />
      </div>
    </header>
  );
}