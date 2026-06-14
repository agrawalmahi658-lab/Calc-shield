import { useEffect, useRef, useState } from "react";
import { store, EMERGENCY_NUMBER, type Contact, type HistoryEntry } from "@/lib/calcshield-store";
import { useAudioRecorder } from "@/hooks/use-audio-recorder";

function uid() { return Math.random().toString(36).slice(2, 9); }

type Coords = { lat: number; lng: number } | null;

function getLocation(): Promise<Coords> {
  return new Promise((resolve) => {
    if (!navigator.geolocation) return resolve(null);
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude }),
      () => resolve(null),
      { enableHighAccuracy: true, timeout: 8000 }
    );
  });
}

export function SOSApp({
  onExit,
  onOpenSettings,
  onOpenNearby,
}: {
  onExit: () => void;
  onOpenSettings: () => void;
  onOpenNearby: (type: "hospital" | "police") => void;
}) {
  const [active, setActive] = useState(false);
  const [coords, setCoords] = useState<Coords>(null);
  const [status, setStatus] = useState<string>("");
  const [elapsed, setElapsed] = useState(0);
  const [history, setHistory] = useState<HistoryEntry[]>(() => store.getHistory());
  const recorder = useAudioRecorder();
  const startedRef = useRef(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const refreshHistory = () => setHistory(store.getHistory());

  const triggerSOS = async () => {
    if (startedRef.current) return;
    startedRef.current = true;
    setActive(true);
    setStatus("Starting audio recording…");
    setElapsed(0);

    await recorder.start();
    setStatus("Getting your live location…");

    const loc = await getLocation();
    setCoords(loc);

    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(() => setElapsed((s) => s + 1), 1000);

    const contacts = store.getContacts();
    const mapsUrl = loc
      ? `https://maps.google.com/?q=${loc.lat},${loc.lng}`
      : "(location unavailable)";
    const msg = `SOS! I need help. My live location: ${mapsUrl}`;
    if (contacts.length) {
      const numbers = contacts.map((c) => c.phone).join(",");
      setStatus("Opening SMS to emergency contacts…");
      // Use anchor click to avoid navigating the app away on desktop
      const a = document.createElement("a");
      a.href = `sms:${numbers}?body=${encodeURIComponent(msg)}`;
      a.click();
    }

    setTimeout(() => {
      setStatus(`SOS active. Tap "Call ${EMERGENCY_NUMBER}" to dial emergency services.`);
    }, 1500);
  };

  const deactivate = async () => {
    const audioUrl = recorder.recording ? await recorder.stop() : undefined;
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    store.addHistory({
      id: uid(),
      type: "sos",
      text: coords
        ? `SOS recording (${elapsed}s) @ ${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)}`
        : `SOS recording (${elapsed}s)`,
      timestamp: Date.now(),
      audioUrl,
    });
    refreshHistory();
    startedRef.current = false;
    setActive(false);
    setCoords(null);
    setElapsed(0);
    setStatus("");
  };

  useEffect(() => {
    triggerSOS();
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const sendLiveLocation = async () => {
    const loc = coords || (await getLocation());
    const contacts = store.getContacts();
    if (!contacts.length) return alert("No emergency contacts saved. Add one in SOS settings.");
    const url = loc ? `https://maps.google.com/?q=${loc.lat},${loc.lng}` : "(unknown)";
    const numbers = contacts.map((c) => c.phone).join(",");
    const a = document.createElement("a");
    a.href = `sms:${numbers}?body=${encodeURIComponent(`My live location: ${url}`)}`;
    a.click();
  };

  const callEmergency = () => {
    window.location.href = `tel:${EMERGENCY_NUMBER}`;
  };

  const fmt = (s: number) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
  const sosRecordings = history.filter((h) => h.type === "sos" && h.audioUrl).slice(0, 5);

  return (
    <div className="min-h-screen bg-gradient-to-b from-red-950 via-black to-black text-white">
      <div className="flex items-center justify-between px-5 py-4">
        <button onClick={onExit} className="text-white/70 text-sm">‹ Calculator</button>
        <div className="flex items-center gap-2">
          <span className={`h-2 w-2 rounded-full ${active ? "bg-red-500 animate-pulse" : "bg-white/30"}`} />
          <span className="font-semibold tracking-wide">CalcShield</span>
        </div>
        <button onClick={onOpenSettings} className="text-white/70 text-sm">⚙</button>
      </div>

      <div className="px-5 pb-8 space-y-4">
        {active ? (
          <div className="rounded-2xl bg-red-600/20 border border-red-500/40 p-4">
            <div className="flex items-center justify-between mb-1">
              <div className="flex items-center gap-2 text-red-300 text-xs uppercase tracking-wider">
                <span className="h-2 w-2 rounded-full bg-red-500 animate-pulse" />
                SOS Active · Recording
              </div>
              <div className="font-mono text-red-200 text-sm">{fmt(elapsed)}</div>
            </div>
            <div className="text-sm text-white/80">{status || "Recording in progress…"}</div>
            {coords && (
              <div className="text-xs text-white/60 mt-2">
                📍 {coords.lat.toFixed(5)}, {coords.lng.toFixed(5)}
              </div>
            )}
            <button
              onClick={deactivate}
              className="mt-4 w-full py-3 rounded-full bg-white text-red-700 font-semibold"
            >
              Stop & Save Recording
            </button>
          </div>
        ) : (
          <button
            onClick={triggerSOS}
            className="w-full py-6 rounded-2xl bg-red-600 hover:bg-red-700 text-white text-2xl font-bold shadow-lg shadow-red-900/50"
          >
            🚨 Trigger SOS
          </button>
        )}

        <div className="grid grid-cols-2 gap-3">
          <Tile title={`Call ${EMERGENCY_NUMBER}`} icon="📞" emphasis onClick={callEmergency} />
          <Tile title="Send Live Location" icon="📍" onClick={sendLiveLocation} />
          <Tile title="Nearby Hospitals" icon="🏥" onClick={() => onOpenNearby("hospital")} />
          <Tile title="Nearby Police" icon="🚓" onClick={() => onOpenNearby("police")} />
        </div>

        <div className="rounded-2xl bg-white/5 p-4">
          <div className="flex items-center justify-between mb-2">
            <div className="text-white/60 text-xs uppercase tracking-wider">Emergency Contacts</div>
            <button onClick={onOpenSettings} className="text-[#ff9f0a] text-xs">Manage</button>
          </div>
          <ContactsList />
        </div>

        <div className="rounded-2xl bg-white/5 p-4">
          <div className="text-white/60 text-xs uppercase tracking-wider mb-2">Recent Recordings</div>
          {active && (
            <div className="text-xs text-red-300 mb-2 flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-red-500 animate-pulse" />
              Live recording · {fmt(elapsed)}
            </div>
          )}
          {sosRecordings.length === 0 && !active && (
            <div className="text-sm text-white/40">
              Audio recordings will appear here after SOS is stopped.
            </div>
          )}
          <div className="space-y-3">
            {sosRecordings.map((r) => (
              <div key={r.id} className="bg-black/30 rounded-lg p-3">
                <div className="flex justify-between text-xs text-white/50 mb-2">
                  <span>{new Date(r.timestamp).toLocaleString()}</span>
                  <a href={r.audioUrl} download={`sos-${r.id}.webm`} className="text-[#ff9f0a]">↓</a>
                </div>
                <audio src={r.audioUrl} controls className="w-full" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function Tile({
  title,
  icon,
  onClick,
  emphasis,
}: {
  title: string;
  icon: string;
  onClick: () => void;
  emphasis?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      className={`rounded-2xl p-4 text-left border transition ${
        emphasis
          ? "bg-red-600 hover:bg-red-700 border-red-400/40"
          : "bg-white/5 hover:bg-white/10 border-white/10"
      }`}
    >
      <div className="text-2xl">{icon}</div>
      <div className="mt-2 text-sm font-medium">{title}</div>
    </button>
  );
}

function ContactsList() {
  const [contacts] = useState<Contact[]>(store.getContacts());
  if (!contacts.length) return <div className="text-sm text-white/40">None saved — open settings to add.</div>;
  return (
    <div className="space-y-2">
      {contacts.map((c) => (
        <a
          key={c.id}
          href={`tel:${c.phone}`}
          className="flex justify-between items-center bg-white/5 rounded-lg px-3 py-2 text-sm"
        >
          <span>{c.name}</span>
          <span className="text-white/60">{c.phone}</span>
        </a>
      ))}
    </div>
  );
}

export function SOSSettings({
  onBack,
  onDeactivate,
  onOpenNearby,
}: {
  onBack: () => void;
  onDeactivate: () => void;
  onOpenNearby: (type: "hospital" | "police") => void;
}) {
  const [contacts, setContacts] = useState<Contact[]>(store.getContacts());
  const [code, setCode] = useState(store.getCode());

  const save = () => {
    store.setContacts(contacts.filter((c) => c.name && c.phone));
    store.setCode(code || "===");
    onBack();
  };

  return (
    <div className="min-h-screen bg-black text-white">
      <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
        <button onClick={onBack} className="text-[#ff9f0a]">‹ Back</button>
        <h2 className="font-medium">SOS Settings</h2>
        <button onClick={save} className="text-[#ff9f0a]">Save</button>
      </div>

      <div className="p-5 space-y-4">
        <section className="bg-white/5 rounded-2xl p-4">
          <div className="text-xs uppercase tracking-wider text-white/50 mb-2">Secret SOS Code</div>
          <input
            value={code}
            onChange={(e) => setCode(e.target.value)}
            className="w-full bg-black/40 rounded-lg px-3 py-3 font-mono text-lg outline-none"
            placeholder="==="
          />
          <p className="text-xs text-white/40 mt-2">
            Typing this sequence of "=" presses on the calculator opens CalcShield. Default: ===
          </p>
        </section>

        <section className="bg-white/5 rounded-2xl p-4">
          <div className="flex items-center justify-between mb-3">
            <div className="text-xs uppercase tracking-wider text-white/50">Emergency Contacts</div>
            <button
              onClick={() => setContacts([...contacts, { id: uid(), name: "", phone: "" }])}
              className="text-[#ff9f0a] text-sm"
            >
              + Add
            </button>
          </div>
          <div className="space-y-2">
            {contacts.map((c) => (
              <div key={c.id} className="flex gap-2">
                <input
                  placeholder="Name"
                  value={c.name}
                  onChange={(e) => setContacts(contacts.map((x) => x.id === c.id ? { ...x, name: e.target.value } : x))}
                  className="flex-1 bg-black/40 rounded-lg px-3 py-2 text-sm outline-none"
                />
                <input
                  placeholder="Phone"
                  inputMode="tel"
                  value={c.phone}
                  onChange={(e) => setContacts(contacts.map((x) => x.id === c.id ? { ...x, phone: e.target.value } : x))}
                  className="flex-1 bg-black/40 rounded-lg px-3 py-2 text-sm outline-none"
                />
                <button
                  onClick={() => setContacts(contacts.filter((x) => x.id !== c.id))}
                  className="px-3 rounded-lg bg-white/5 text-white/60"
                >✕</button>
              </div>
            ))}
            {contacts.length === 0 && (
              <div className="text-sm text-white/40">No contacts yet</div>
            )}
          </div>
        </section>

        <section className="grid grid-cols-2 gap-3">
          <button
            onClick={() => onOpenNearby("hospital")}
            className="rounded-2xl bg-white/5 hover:bg-white/10 p-4 text-left border border-white/10"
          >
            <div className="text-2xl">🏥</div>
            <div className="mt-2 text-sm font-medium">Nearby Hospitals</div>
            <div className="text-xs text-white/50">Live map</div>
          </button>
          <button
            onClick={() => onOpenNearby("police")}
            className="rounded-2xl bg-white/5 hover:bg-white/10 p-4 text-left border border-white/10"
          >
            <div className="text-2xl">🚓</div>
            <div className="mt-2 text-sm font-medium">Nearby Police</div>
            <div className="text-xs text-white/50">Live map</div>
          </button>
        </section>

        <button
          onClick={onDeactivate}
          className="w-full py-3 rounded-full border border-red-500/50 text-red-400 text-sm"
        >
          Deactivate SOS & Exit
        </button>
      </div>
    </div>
  );
}
