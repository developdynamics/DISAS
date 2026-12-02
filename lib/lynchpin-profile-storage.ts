export const LYNCHPIN_PROFILE_STORAGE_KEY = "disas-lynchpin-workspace-zaki-v1";

export type StoredLynchpinProfile = {
  initials?: string;
  photoUrl?: string;
};

export function readStoredLynchpinProfile() {
  if (typeof window === "undefined") return null;

  try {
    const raw = window.localStorage.getItem(LYNCHPIN_PROFILE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { person?: StoredLynchpinProfile };
    return parsed.person ?? null;
  } catch {
    return null;
  }
}

export function writeStoredLynchpinProfile<TPerson extends StoredLynchpinProfile>(person: TPerson) {
  window.localStorage.setItem(LYNCHPIN_PROFILE_STORAGE_KEY, JSON.stringify({ person }));
}
