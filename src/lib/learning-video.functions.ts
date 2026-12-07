import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export const getLearningVideoUrl = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: v } = await supabaseAdmin
      .from("learning_videos")
      .select("storage_path, is_published, source_type")
      .eq("id", data.id)
      .maybeSingle();
    if (!v || !v.is_published || v.source_type !== "upload" || !v.storage_path) return { url: null as string | null };
    const { data: signed } = await supabaseAdmin.storage.from("learning-videos").createSignedUrl(v.storage_path, 3600);
    return { url: signed?.signedUrl ?? null };
  });
