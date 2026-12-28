import { openFamily } from "@/lib/access";
import { fail, failFrom, isUuid } from "@/lib/http";
import { store } from "@/lib/store";

export async function GET(_: Request, { params }: { params: Promise<{ token: string; clip: string }> }) {
  try {
    const { token, clip: clipId } = await params;
    const family = await openFamily(token);
    const clip = family && isUuid(clipId) ? await store().clip(family.id, clipId) : null;
    const audio = clip?.storage_path && (await store().audio(clip.storage_path));
    if (!audio) return fail(404, "That recording was not found.");
    return new Response(audio, { headers: { "Content-Type": "audio/wav", "Cache-Control": "private, max-age=3600" } });
  } catch (e) {
    return failFrom(e);
  }
}
