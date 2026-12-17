import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { createSupabaseServerClient } from "@app/db";
import { env } from "@app/config";

function createAuthenticatedClient(req: NextRequest) {
  const authHeader = req.headers.get("authorization");
  const token = authHeader?.replace("Bearer ", "");
  if (!token) return null;

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || env.supabaseUrl;
  const supabaseAnonKey =
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || env.supabaseAnonKey;
  if (!supabaseUrl || !supabaseAnonKey) return null;

  const supabase = createClient(supabaseUrl, supabaseAnonKey, {
    auth: { autoRefreshToken: false, persistSession: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });

  return { supabase, token };
}

function storagePathFromPublicUrl(url: string, bucketName: string): string | null {
  const marker = `/storage/v1/object/public/${bucketName}/`;
  const index = url.indexOf(marker);
  if (index === -1) return null;
  const path = decodeURIComponent(url.slice(index + marker.length).split("?")[0] || "");
  return path.trim() !== "" ? path : null;
}

export async function POST(req: NextRequest) {
  try {
    const auth = createAuthenticatedClient(req);
    if (!auth) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const {
      data: { user },
      error: authError,
    } = await auth.supabase.auth.getUser(auth.token);
    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    const requestedUserId = (formData.get("userId") as string | null)?.trim();
    const userId = requestedUserId && requestedUserId === user.id ? user.id : user.id;

    if (!file) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }

    const validImageTypes = ["image/jpeg", "image/jpg", "image/png", "image/gif", "image/webp"];
    if (!validImageTypes.includes(file.type)) {
      return NextResponse.json(
        { error: "Invalid file type. Only JPEG, PNG, GIF, and WebP images are allowed." },
        { status: 400 }
      );
    }

    const maxSize = 5 * 1024 * 1024;
    if (file.size > maxSize) {
      return NextResponse.json(
        { error: "File size too large. Maximum size is 5MB." },
        { status: 400 }
      );
    }

    const bucketName = process.env.SUPABASE_STORAGE_BUCKET || env.supabaseStorageBucket;
    if (!bucketName) {
      return NextResponse.json(
        { error: "Storage bucket name not configured. Please set SUPABASE_STORAGE_BUCKET." },
        { status: 500 }
      );
    }

    const supabaseServer = createSupabaseServerClient();
    const fileExt = file.name.split(".").pop() || "jpg";
    const safeUserId = userId.replace(/[^a-zA-Z0-9_-]/g, "");
    const filePath = `profiles/${safeUserId}-${Date.now()}.${fileExt}`;

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const { error: uploadError } = await supabaseServer.storage
      .from(bucketName)
      .upload(filePath, buffer, {
        contentType: file.type,
        upsert: true,
      });

    if (uploadError) {
      return NextResponse.json(
        { error: uploadError.message || "Failed to upload profile image" },
        { status: 500 }
      );
    }

    const { data: publicUrlData } = supabaseServer.storage.from(bucketName).getPublicUrl(filePath);
    if (!publicUrlData?.publicUrl) {
      return NextResponse.json(
        { error: "Failed to get public URL for uploaded profile image" },
        { status: 500 }
      );
    }

    return NextResponse.json({ url: publicUrlData.publicUrl, path: filePath }, { status: 200 });
  } catch (err: unknown) {
    const error = err as Error;
    return NextResponse.json(
      { error: error?.message || "An unexpected error occurred during upload" },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const auth = createAuthenticatedClient(req);
    if (!auth) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const {
      data: { user },
      error: authError,
    } = await auth.supabase.auth.getUser(auth.token);
    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const supabaseServer = createSupabaseServerClient();
    const { data: existing, error: loadError } = await supabaseServer.auth.admin.getUserById(user.id);
    if (loadError || !existing.user) {
      return NextResponse.json(
        { error: loadError?.message || "Failed to load profile photo" },
        { status: 500 }
      );
    }

    const metadata = (existing.user.user_metadata ?? {}) as Record<string, unknown>;
    const avatarUrl = typeof metadata.avatar_url === "string" ? metadata.avatar_url.trim() : "";
    const bucketName = process.env.SUPABASE_STORAGE_BUCKET || env.supabaseStorageBucket;
    const safeUserId = user.id.replace(/[^a-zA-Z0-9_-]/g, "");

    if (bucketName && avatarUrl) {
      const storagePath = storagePathFromPublicUrl(avatarUrl, bucketName);
      if (storagePath?.startsWith(`profiles/${safeUserId}-`)) {
        await supabaseServer.storage.from(bucketName).remove([storagePath]);
      }
    }

    const { error: updateError } = await supabaseServer.auth.admin.updateUserById(user.id, {
      user_metadata: {
        ...metadata,
        avatar_url: null,
        picture: null,
      },
    });

    if (updateError) {
      return NextResponse.json(
        { error: updateError.message || "Failed to remove profile photo" },
        { status: 500 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    const error = err as Error;
    return NextResponse.json(
      { error: error?.message || "An unexpected error occurred while removing the photo" },
      { status: 500 }
    );
  }
}
