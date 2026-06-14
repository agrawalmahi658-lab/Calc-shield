export interface Contact {
  id: string;
  name: string;
  phone: string;
}

export interface HistoryEntry {
  id: string;
  type: "calc" | "sos";
  text: string;
  timestamp: number;
  audioUrl?: string;
}

const KEYS = {
  contacts: "cs.contacts",
  code: "cs.code",
  history: "cs.history",
  onboarded: "cs.onboarded",
};

export const store = {
  getContacts(): Contact[] {
    try { return JSON.parse(localStorage.getItem(KEYS.contacts) || "[]"); } catch { return []; }
  },
  setContacts(c: Contact[]) { localStorage.setItem(KEYS.contacts, JSON.stringify(c)); },

  getCode(): string { return localStorage.getItem(KEYS.code) || "==="; },
  setCode(c: string) { localStorage.setItem(KEYS.code, c); },

  getHistory(): HistoryEntry[] {
    try { return JSON.parse(localStorage.getItem(KEYS.history) || "[]"); } catch { return []; }
  },
  addHistory(e: HistoryEntry) {
    const h = store.getHistory();
    h.unshift(e);
    localStorage.setItem(KEYS.history, JSON.stringify(h.slice(0, 50)));
  },
  clearHistory() { localStorage.removeItem(KEYS.history); },

  isOnboarded(): boolean { return localStorage.getItem(KEYS.onboarded) === "1"; },
  setOnboarded() { localStorage.setItem(KEYS.onboarded, "1"); },
};

export const EMERGENCY_NUMBER = "112"; // India unified emergency
