import { fileNameFromUrl, mediaKindFromUrl } from "@/lib/utils/media";

/**
 * Shows one uploaded file according to what it is (decided from its URL - see `mediaKindFromUrl`):
 * an image as a thumbnail, a video as a small player, anything else as a link.
 *
 *  - `size="md"` : upload widgets (a preview you can look at, with playback controls for a video);
 *  - `size="sm"` : table cells - a video is shown as a compact "Video" link instead of a player,
 *                  because a grid of players would each fetch video data just to draw a row.
 */
export function MediaPreview({ url, size = "md" }: { url: string; size?: "sm" | "md" }) {
  const kind = mediaKindFromUrl(url);

  if (kind === "image") {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={url}
        alt=""
        className={
          size === "sm"
            ? "h-8 w-8 rounded object-cover"
            : "h-14 w-14 shrink-0 rounded-md border border-border-default object-cover"
        }
      />
    );
  }

  if (kind === "video") {
    if (size === "sm") {
      return (
        <a href={url} target="_blank" rel="noopener noreferrer" className="text-accent hover:underline">
          ▶ Video
        </a>
      );
    }
    return (
      <video
        src={url}
        controls
        muted
        preload="metadata"
        className="h-24 max-w-[10rem] shrink-0 rounded-md border border-border-default bg-black object-contain"
        aria-label={fileNameFromUrl(url)}
      />
    );
  }

  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className={
        size === "sm" ? "text-accent hover:underline" : "max-w-[10rem] truncate text-xs text-accent hover:underline"
      }
    >
      {fileNameFromUrl(url)}
    </a>
  );
}
