import logo from "@/assets/live-teka-logo.png.asset.json";
export function LiveTekaAvatar({ size = 40 }: { size?: number }) {
  return (
    <div style={{ width: size, height: size }} className="flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-card">
      <img src={logo.url} alt="Live Teká" className="h-full w-full object-contain p-1" />
    </div>
  );
}
