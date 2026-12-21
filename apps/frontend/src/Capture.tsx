import { useEffect, useRef, useState } from "react";
import { Camera, Video, Square } from "lucide-react";
function download(blob: Blob | null, extension: string) {
  if (!blob?.size) {
    alert("Não foi possível capturar a cena.");
    return;
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "ARK-" + Date.now() + "." + extension;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
}
export function Capture({
  recording,
  onRecord,
}: {
  recording: boolean;
  onRecord: (state: boolean) => void;
}) {
  const recorder = useRef<MediaRecorder | null>(null);
  const [error, warn] = useState("");
  useEffect(
    () => () => {
      if (recorder.current?.state === "recording") recorder.current.stop();
    },
    [],
  );
  function scene() {
    const canvas = document.querySelector<HTMLCanvasElement>(
      "article .view canvas",
    );
    if (!canvas) warn("Aguarde a cena.");
    return canvas;
  }
  function toggle() {
    if (recorder.current?.state === "recording") {
      recorder.current.stop();
      return;
    }
    const canvas = scene();
    if (!canvas) return;
    let stream: MediaStream | undefined;
    try {
      if (!window.MediaRecorder || !MediaRecorder.isTypeSupported("video/webm"))
        throw Error();
      stream = canvas.captureStream(25);
      const media = new MediaRecorder(stream, { mimeType: "video/webm" });
      recorder.current = media;
      const chunks: Blob[] = [];
      media.ondataavailable = (e) => {
        if (e.data.size) chunks.push(e.data);
      };
      media.onerror = () => warn("Erro de gravação.");
      media.onstop = () => {
        clearTimeout(timer);
        stream?.getTracks().forEach((t) => t.stop());
        onRecord(false);
        download(new Blob(chunks, { type: "video/webm" }), "webm");
      };
      media.start(500);
      const timer = setTimeout(() => {
        if (media.state === "recording") media.stop();
      }, 60000);
      onRecord(true);
      warn("");
    } catch {
      stream?.getTracks().forEach((t) => t.stop());
      warn("Gravação WebM indisponível neste navegador.");
    }
  }
  return (
    <>
      <button
        title="Exportar cena PNG"
        onClick={() => {
          warn("");
          scene()?.toBlob((blob) => download(blob, "png"));
        }}
      >
        <Camera />
      </button>
      <button
        title={
          recording ? "Encerrar e baixar vídeo" : "Gravar cena WebM · até 60 s"
        }
        aria-pressed={recording}
        onClick={toggle}
      >
        {recording ? <Square color="#f59a68" /> : <Video />}
      </button>
      {error && <small role="alert">{error}</small>}
    </>
  );
}
