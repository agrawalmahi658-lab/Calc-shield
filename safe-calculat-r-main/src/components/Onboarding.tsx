import { useEffect, useState } from "react";
import { store, type Contact } from "@/lib/calcshield-store";

function uid() { return Math.random().toString(36).slice(2, 9); }

export function Onboarding({ onDone }: { onDone: () => void }) {
  const [contacts, setContacts] = useState<Contact[]>([{ id: uid(), name: "", phone: "" }]);

  const add = () => setContacts([...contacts, { id: uid(), name: "", phone: "" }]);
  const update = (id: string, patch: Partial<Contact>) =>
    setContacts(contacts.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  const remove = (id: string) => setContacts(contacts.filter((c) => c.id !== id));

  const save = () => {
    const clean = contacts.filter((c) => c.name.trim() && c.phone.trim());
    store.setContacts(clean);
    store.setOnboarded();
    onDone();
  };

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col items-center justify-center px-6 py-10">
      <div className="w-full max-w-md">
        <h1 className="text-3xl font-semibold mb-2">Welcome to CalcShield</h1>
        <p className="text-muted-foreground mb-6 text-sm">
          A calculator on the surface. An emergency SOS underneath. Add at least one trusted
          contact — they'll receive your live location when you trigger SOS.
        </p>

        <div className="space-y-3">
          {contacts.map((c) => (
            <div key={c.id} className="flex gap-2">
              <input
                placeholder="Name"
                value={c.name}
                onChange={(e) => update(c.id, { name: e.target.value })}
                className="flex-1 bg-secondary rounded-lg px-3 py-3 text-sm outline-none"
              />
              <input
                placeholder="Phone"
                inputMode="tel"
                value={c.phone}
                onChange={(e) => update(c.id, { phone: e.target.value })}
                className="flex-1 bg-secondary rounded-lg px-3 py-3 text-sm outline-none"
              />
              {contacts.length > 1 && (
                <button
                  onClick={() => remove(c.id)}
                  className="px-3 rounded-lg bg-secondary text-muted-foreground"
                >
                  ✕
                </button>
              )}
            </div>
          ))}
        </div>

        <button
          onClick={add}
          className="mt-3 w-full py-3 rounded-lg border border-border text-sm"
        >
          + Add contact
        </button>

        <div className="mt-6 rounded-lg bg-secondary p-4 text-xs text-muted-foreground">
          Default secret code is <span className="font-mono text-foreground">===</span>. Type it
          on the calculator to open SOS. You can change it later in SOS settings.
        </div>

        <button
          onClick={save}
          disabled={!contacts.some((c) => c.name && c.phone)}
          className="mt-6 w-full py-4 rounded-full bg-primary text-primary-foreground font-medium disabled:opacity-40"
        >
          Continue
        </button>
      </div>
    </div>
  );
}
