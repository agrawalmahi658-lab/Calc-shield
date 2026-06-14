import { useRef, useState, useCallback } from "react";

export function useAudioRecorder() {
  const [recording, setRecording] = useState(false);
  const recRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  const start = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      chunksRef.current = [];
      rec.ondataavailable = (e) => e.data.size && chunksRef.current.push(e.data);
      rec.start();
      recRef.current = rec;
      setRecording(true);
    } catch (e) {
      console.error("Mic error", e);
    }
  }, []);

  const stop = useCallback(async (): Promise<string | undefined> => {
    const rec = recRef.current;
    if (!rec) return;
    return new Promise((resolve) => {
      rec.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: "audio/webm" });
        const url = URL.createObjectURL(blob);
        rec.stream.getTracks().forEach((t) => t.stop());
        setRecording(false);
        resolve(url);
      };
      rec.stop();
    });
  }, []);

  return { recording, start, stop };
}
