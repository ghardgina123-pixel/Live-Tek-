import { useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { getLearningVideoUrl } from "@/lib/learning-video.functions";
import { savePosition, savedPosition, type LearningVideo } from "@/lib/learning";

export function VideoPlayer({ video }: { video: LearningVideo }) {
  const [src, setSrc] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const ref = useRef<HTMLVideoElement>(null);
  const getUrl = useServerFn(getLearningVideoUrl);

  useEffect(() => {
    setSrc(null); setFailed(false);
    if (video.source_type === "upload" && video.storage_path) {
      getUrl({ data: { id: video.id } }).then((r) => (r.url ? setSrc(r.url) : setFailed(true))).catch(() => setFailed(true));
    }
  }, [video.id]);

  if (video.source_type === "youtube" && video.youtube_id) {
    return (
      <div className="aspect-video w-full overflow-hidden rounded-xl bg-black">
        <iframe
          className="h-full w-full"
          src={`https://www.youtube-nocookie.com/embed/${video.youtube_id}?rel=0&playsinline=1`}
          title={video.title}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
        />
      </div>
    );
  }
  if (failed) return <div className="flex aspect-video items-center justify-center rounded-xl bg-muted text-sm text-muted-foreground">Não foi possível carregar o vídeo.</div>;
  if (!src) return <div className="flex aspect-video items-center justify-center rounded-xl bg-muted"><Loader2 className="animate-spin text-muted-foreground" /></div>;
  return (
    <video
      ref={ref}
      src={src}
      controls
      playsInline
      preload="metadata"
      className="aspect-video w-full rounded-xl bg-black"
      onLoadedMetadata={() => { const t = savedPosition(video.id); if (ref.current && t > 0 && t < ref.current.duration - 2) ref.current.currentTime = t; }}
      onTimeUpdate={(e) => savePosition(video.id, e.currentTarget.currentTime)}
    />
  );
}
