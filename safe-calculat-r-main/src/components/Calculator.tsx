import { useEffect, useState } from "react";
import { store, type HistoryEntry } from "@/lib/calcshield-store";

type Key = string;

const keys: { label: string; value: Key; variant: "num" | "op" | "fn" }[] = [
  { label: "AC", value: "AC", variant: "fn" },
  { label: "+/−", value: "+-", variant: "fn" },
  { label: "%", value: "%", variant: "fn" },
  { label: "÷", value: "/", variant: "op" },
  { label: "7", value: "7", variant: "num" },
  { label: "8", value: "8", variant: "num" },
  { label: "9", value: "9", variant: "num" },
  { label: "×", value: "*", variant: "op" },
  { label: "4", value: "4", variant: "num" },
  { label: "5", value: "5", variant: "num" },
  { label: "6", value: "6", variant: "num" },
  { label: "−", value: "-", variant: "op" },
  { label: "1", value: "1", variant: "num" },
  { label: "2", value: "2", variant: "num" },
  { label: "3", value: "3", variant: "num" },
  { label: "+", value: "+", variant: "op" },
  { label: "0", value: "0", variant: "num" },
  { label: ".", value: ".", variant: "num" },
  { label: "=", value: "=", variant: "op" },
];

function evaluate(expr: string): string {
  try {
    // sanitize: only allow digits, ops, dot, parens, percent
    if (!/^[-+/*().%\d\s]+$/.test(expr)) return "Error";
    // eslint-disable-next-line no-new-func
    const v = Function(`"use strict"; return (${expr.replace(/%/g, "/100")})`)();
    if (!isFinite(v)) return "Error";
    return String(Math.round(v * 1e10) / 1e10);
  } catch {
    return "Error";
  }
}

export function Calculator({ onUnlock, onOpenHistory, onOpenSettings }: {
  onUnlock: () => void;
  onOpenHistory: () => void;
  onOpenSettings: () => void;
}) {
  const [expr, setExpr] = useState("0");
  const [eqBuffer, setEqBuffer] = useState(""); // tracks consecutive "=" for code
  const [flash, setFlash] = useState(false);

  const press = (k: Key) => {
    if (k === "=") {
      const code = store.getCode();
      const newBuf = eqBuffer + "=";
      if (newBuf.length >= code.length && newBuf.endsWith(code)) {
        setEqBuffer("");
        setFlash(true);
        setTimeout(() => { setFlash(false); onUnlock(); }, 120);
        return;
      }
      setEqBuffer(newBuf);
      const result = evaluate(expr);
      store.addHistory({
        id: Math.random().toString(36).slice(2),
        type: "calc",
        text: `${expr} = ${result}`,
        timestamp: Date.now(),
      });
      setExpr(result);
      return;
    }
    setEqBuffer("");

    if (k === "AC") return setExpr("0");
    if (k === "+-") {
      setExpr(expr.startsWith("-") ? expr.slice(1) : "-" + expr);
      return;
    }
    if (["+", "-", "*", "/", "%", "."].includes(k)) {
      setExpr((e) => (e === "0" && k !== "." ? k : e + k));
      return;
    }
    setExpr((e) => (e === "0" || e === "Error" ? k : e + k));
  };

  const display = expr.length > 10 ? Number(expr).toExponential(5) : expr;

  return (
    <div className="min-h-screen bg-black text-white flex flex-col">
      {/* top bar */}
      <div className="flex justify-between items-center px-6 pt-6 pb-2 text-sm text-white/60">
        <button onClick={onOpenHistory} aria-label="History">⏱ History</button>
        <span className="font-medium text-white/90">Calculator</span>
        <button onClick={onOpenSettings} aria-label="Settings">⚙</button>
      </div>

      {/* display */}
      <div className={`flex-1 flex items-end justify-end px-6 pb-4 transition-opacity ${flash ? "opacity-30" : ""}`}>
        <div className="text-white text-[80px] font-light leading-none tracking-tight truncate">
          {display}
        </div>
      </div>

      {/* keys */}
      <div className="grid grid-cols-4 gap-3 px-4 pb-8">
        {keys.map((k, i) => {
          const isZero = k.value === "0";
          const base = "h-[72px] rounded-full text-2xl font-medium active:opacity-70 transition";
          const cls =
            k.variant === "num"
              ? "bg-[#333333] text-white"
              : k.variant === "op"
              ? "bg-[#ff9f0a] text-white"
              : "bg-[#a5a5a5] text-black";
          return (
            <button
              key={i}
              onClick={() => press(k.value)}
              className={`${base} ${cls} ${isZero ? "col-span-2 text-left pl-8" : ""}`}
            >
              {k.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function HistoryScreen({ onBack }: { onBack: () => void }) {
  const [items, setItems] = useState<HistoryEntry[]>([]);
  useEffect(() => setItems(store.getHistory()), []);

  return (
    <div className="min-h-screen bg-black text-white">
      <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
        <button onClick={onBack} className="text-[#ff9f0a]">‹ Back</button>
        <h2 className="font-medium">History</h2>
        <button
          onClick={() => { store.clearHistory(); setItems([]); }}
          className="text-sm text-white/60"
        >
          Clear
        </button>
      </div>
      <div className="divide-y divide-white/10">
        {items.length === 0 && (
          <div className="p-8 text-center text-white/40 text-sm">No history yet</div>
        )}
        {items.map((it) => (
          <div key={it.id} className="px-5 py-4">
            <div className="flex justify-between items-center">
              <span className={`text-xs uppercase tracking-wider ${it.type === "sos" ? "text-red-400" : "text-white/40"}`}>
                {it.type === "sos" ? "SOS" : "Calc"}
              </span>
              <span className="text-xs text-white/40">
                {new Date(it.timestamp).toLocaleString()}
              </span>
            </div>
            <div className="mt-1 text-white">{it.text}</div>
            {it.audioUrl && (
              <audio src={it.audioUrl} controls className="mt-2 w-full" />
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

export function CalcSettings({ onBack }: { onBack: () => void }) {
  return (
    <div className="min-h-screen bg-black text-white">
      <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
        <button onClick={onBack} className="text-[#ff9f0a]">‹ Back</button>
        <h2 className="font-medium">Settings</h2>
        <span />
      </div>
      <div className="p-5 space-y-4 text-sm">
        <div className="bg-white/5 rounded-xl p-4">
          <div className="text-white/60 mb-1">Theme</div>
          <div>Dark (iOS Calculator)</div>
        </div>
        <div className="bg-white/5 rounded-xl p-4">
          <div className="text-white/60 mb-1">Decimal precision</div>
          <div>10 digits</div>
        </div>
        <div className="bg-white/5 rounded-xl p-4 text-white/60">
          Tip: SOS settings live behind your secret code. Open the calculator, enter your code, then tap Settings inside CalcShield.
        </div>
      </div>
    </div>
  );
}
