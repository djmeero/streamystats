import Image from "next/image";
import { getJellyfinImageUrl } from "@/lib/utils";

export function Poster({
  serverUrl,
  id,
  tag,
  name,
}: {
  serverUrl: string;
  id: string;
  tag: string | null;
  name: string;
}) {
  const url = getJellyfinImageUrl(serverUrl, id, tag, {
    width: 240,
    height: 360,
  });
  return (
    <div className="relative aspect-[2/3] w-full overflow-hidden rounded-md bg-muted">
      {url ? (
        <Image
          src={url}
          alt=""
          fill
          sizes="120px"
          unoptimized
          className="object-cover"
        />
      ) : (
        <span className="absolute inset-0 flex items-center justify-center p-2 text-center text-xs text-muted-foreground">
          {name}
        </span>
      )}
    </div>
  );
}
