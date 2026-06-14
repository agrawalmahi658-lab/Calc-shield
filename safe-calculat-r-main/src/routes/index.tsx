import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Calculator, HistoryScreen, CalcSettings } from "@/components/Calculator";
import { SOSApp, SOSSettings } from "@/components/SOSApp";
import { NearbyMap } from "@/components/NearbyMap";
import { Onboarding } from "@/components/Onboarding";
import { store } from "@/lib/calcshield-store";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Calculator" },
      { name: "description", content: "A simple calculator." },
    ],
  }),
  component: Index,
});

type Screen =
  | "calc"
  | "calcHistory"
  | "calcSettings"
  | "sos"
  | "sosSettings"
  | "nearbyHospital"
  | "nearbyPolice";

function Index() {
  const [onboarded, setOnboarded] = useState<boolean | null>(null);
  const [screen, setScreen] = useState<Screen>("calc");
  const [nearbyReturn, setNearbyReturn] = useState<Screen>("sos");

  useEffect(() => setOnboarded(store.isOnboarded()), []);

  if (onboarded === null) return <div className="min-h-screen bg-black" />;
  if (!onboarded) return <Onboarding onDone={() => setOnboarded(true)} />;

  const openNearby = (type: "hospital" | "police", from: Screen) => {
    setNearbyReturn(from);
    setScreen(type === "hospital" ? "nearbyHospital" : "nearbyPolice");
  };

  switch (screen) {
    case "calcHistory":
      return <HistoryScreen onBack={() => setScreen("calc")} />;
    case "calcSettings":
      return <CalcSettings onBack={() => setScreen("calc")} />;
    case "sos":
      return (
        <SOSApp
          onExit={() => setScreen("calc")}
          onOpenSettings={() => setScreen("sosSettings")}
          onOpenNearby={(t) => openNearby(t, "sos")}
        />
      );
    case "sosSettings":
      return (
        <SOSSettings
          onBack={() => setScreen("sos")}
          onDeactivate={() => setScreen("calc")}
          onOpenNearby={(t) => openNearby(t, "sosSettings")}
        />
      );
    case "nearbyHospital":
      return <NearbyMap type="hospital" onBack={() => setScreen(nearbyReturn)} />;
    case "nearbyPolice":
      return <NearbyMap type="police" onBack={() => setScreen(nearbyReturn)} />;
    default:
      return (
        <Calculator
          onUnlock={() => setScreen("sos")}
          onOpenHistory={() => setScreen("calcHistory")}
          onOpenSettings={() => setScreen("calcSettings")}
        />
      );
  }
}
