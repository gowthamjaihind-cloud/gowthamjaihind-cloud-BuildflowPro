// Founding 100 on the client: remembering that a visitor pressed Apply on the
// landing page until they have signed in and reach workspace setup.
// The rules live on the server (functions/src/founding/rules.ts).

const KEY = "sitetru.founding.intent";

export const stashFoundingIntent = () => {
  try { localStorage.setItem(KEY, String(Date.now())); } catch { /* private mode: they can still tick Apply at setup */ }
};
/** Pressed Apply in the last 7 days. */
export const hasFoundingIntent = (): boolean => {
  try {
    const t = Number(localStorage.getItem(KEY));
    return t > 0 && Date.now() - t < 7 * 86_400_000;
  } catch { return false; }
};
export const clearFoundingIntent = () => {
  try { localStorage.removeItem(KEY); } catch { /* nothing to clear */ }
};

export const SITE_CHOICES = [{ id: "1", label: "1" }, { id: "2-5", label: "2–5" }, { id: "6+", label: "6+" }] as const;
export const ROLE_CHOICES = [
  { id: "owner", label: "Owner" }, { id: "contractor", label: "Contractor" }, { id: "pmc", label: "PMC" }, { id: "site_engineer", label: "Site engineer" },
] as const;

export interface FoundingApplication {
  sites: string;
  city: string;
  role: string;
  feedbackOk: boolean | null;
}
export const applicationComplete = (a: FoundingApplication) => !!a.sites && !!a.city.trim() && !!a.role && a.feedbackOk !== null;
