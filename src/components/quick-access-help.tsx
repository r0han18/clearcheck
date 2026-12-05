"use client";

import { useState } from "react";

export function QuickAccessHelp() {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="text-sm font-semibold text-indigo-700 hover:text-indigo-900 hover:underline"
      >
        Use ClearCheck with your screen or phone
      </button>

      {open && (
        <div className="fixed inset-0 z-50">
          <button
            type="button"
            aria-label="Close help"
            onClick={() => setOpen(false)}
            className="absolute inset-0 bg-slate-950/40"
          />
          <aside
            role="dialog"
            aria-modal="true"
            aria-labelledby="quick-access-title"
            className="absolute inset-y-0 right-0 w-full max-w-md overflow-y-auto bg-white p-6 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-indigo-600">
                  Quick access
                </p>
                <h2
                  id="quick-access-title"
                  className="mt-1 text-2xl font-semibold tracking-tight text-slate-950"
                >
                  Check what you see
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-semibold text-slate-600 hover:bg-slate-50"
              >
                Close
              </button>
            </div>

            <p className="mt-4 text-sm leading-6 text-slate-600">
              A website cannot continuously see your screen or other apps just
              because it was opened from a sidebar. Use one of these
              user-started options instead.
            </p>

            <div className="mt-6 space-y-5">
              <section className="rounded-2xl border border-slate-200 p-4">
                <h3 className="font-semibold text-slate-900">
                  Paste an image
                </h3>
                <p className="mt-1 text-sm leading-6 text-slate-600">
                  Copy an image, then paste it directly into the statement field
                  with Ctrl/Cmd + V. ClearCheck switches to Image mode and checks
                  it.
                </p>
              </section>

              <section className="rounded-2xl border border-slate-200 p-4">
                <h3 className="font-semibold text-slate-900">
                  Android: share a screenshot
                </h3>
                <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-sm leading-6 text-slate-600">
                  <li>
                    In Chrome, install ClearCheck using the browser menu’s{" "}
                    <strong>Install app</strong> or{" "}
                    <strong>Add to Home screen</strong> option.
                  </li>
                  <li>Open the post or screen you want to check.</li>
                  <li>Take a screenshot, then choose Share → ClearCheck.</li>
                </ol>
                <p className="mt-2 text-xs leading-5 text-slate-500">
                  This requires an installed PWA and a browser that supports web
                  share targets, such as Chrome on Android. It does not grant
                  continuous access to your screen.
                </p>
              </section>

              <section className="rounded-2xl border border-slate-200 p-4">
                <h3 className="font-semibold text-slate-900">
                  iPhone or iPad
                </h3>
                <p className="mt-1 text-sm leading-6 text-slate-600">
                  Safari does not currently support web share targets. Take a
                  screenshot, open ClearCheck, and upload it from the Image tab.
                </p>
              </section>

              <section className="rounded-2xl border border-slate-200 p-4">
                <h3 className="font-semibold text-slate-900">
                  Desktop: capture a screen or window
                </h3>
                <p className="mt-1 text-sm leading-6 text-slate-600">
                  Open the Image tab and select <strong>Capture screen</strong>.
                  Your browser will ask which screen, window, or tab to share.
                  ClearCheck captures one frame and stops the stream.
                </p>
              </section>
            </div>
          </aside>
        </div>
      )}
    </>
  );
}