'use client';

export function PrivacyPreferencesButton() {
  return (
    <button type="button" onClick={() => window.dispatchEvent(new Event('fmdg:open-privacy-settings'))} className="underline underline-offset-2">
      Preferencias de cookies
    </button>
  );
}
