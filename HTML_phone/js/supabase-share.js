(function (global) {
  "use strict";

  // Supabase Dashboard > Project Connect / API Keys にある公開用の値を設定します。
  const PROJECT_URL = "https://wugjgxrskccxpfkmiate.supabase.co/rest/v1/";
  const PUBLISHABLE_KEY = "sb_publishable_JQ36aL-aZAdak-6PBRlupg_D4tUTjsa";
  const BUCKET_NAME = "shared-cutouts";
  const TABLE_NAME = "shared_cutouts";
  const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
  let supabaseClient = null;

  function isConfigured() {
    return PROJECT_URL.startsWith("https://") &&
      PROJECT_URL.indexOf("YOUR_PROJECT_REF") === -1 &&
      PUBLISHABLE_KEY.indexOf("YOUR_SUPABASE_PUBLISHABLE_KEY") === -1 &&
      PUBLISHABLE_KEY.trim().length > 0;
  }

  function getClient() {
    if (!isConfigured()) {
      throw new Error("Supabase URL と publishable key が未設定です。");
    }
    if (!global.supabase || typeof global.supabase.createClient !== "function") {
      throw new Error("Supabase JavaScript SDK を読み込めませんでした。");
    }
    if (!supabaseClient) {
      supabaseClient = global.supabase.createClient(PROJECT_URL, PUBLISHABLE_KEY, {
        auth: {
          autoRefreshToken: true,
          persistSession: true,
          detectSessionInUrl: false,
        },
      });
    }
    return supabaseClient;
  }

  async function getSignedInUser(client) {
    const sessionResult = await client.auth.getSession();
    if (sessionResult.error) throw sessionResult.error;
    if (sessionResult.data.session && sessionResult.data.session.user) {
      return sessionResult.data.session.user;
    }

    const signInResult = await client.auth.signInAnonymously();
    if (signInResult.error) throw signInResult.error;
    if (!signInResult.data.user) {
      throw new Error("匿名ユーザーを作成できませんでした。");
    }
    return signInResult.data.user;
  }

  function createObjectId() {
    if (global.crypto && typeof global.crypto.randomUUID === "function") {
      return global.crypto.randomUUID();
    }
    return Date.now().toString(36) + "-" + Math.random().toString(36).slice(2);
  }

  async function uploadCutout(dataUrl) {
    if (typeof dataUrl !== "string" || dataUrl.indexOf("data:image/png;base64,") !== 0) {
      throw new Error("共有する透過PNG画像が見つかりません。");
    }

    const response = await fetch(dataUrl);
    if (!response.ok) throw new Error("透過PNGを読み込めませんでした。");
    const imageBlob = await response.blob();
    if (imageBlob.size > MAX_IMAGE_BYTES) {
      throw new Error("画像が5MBを超えています。小さい画像でお試しください。");
    }

    const client = getClient();
    const user = await getSignedInUser(client);
    const objectPath = user.id + "/" + createObjectId() + ".png";
    const uploadResult = await client.storage.from(BUCKET_NAME).upload(objectPath, imageBlob, {
      cacheControl: "3600",
      contentType: "image/png",
      upsert: false,
    });
    if (uploadResult.error) throw uploadResult.error;

    const insertResult = await client.from(TABLE_NAME).insert({
      object_path: objectPath,
      owner_id: user.id,
    });
    if (insertResult.error) {
      const cleanupResult = await client.storage.from(BUCKET_NAME).remove([objectPath]);
      if (cleanupResult.error) {
        console.warn("共有画像の一時ファイルを削除できませんでした。", cleanupResult.error);
      }
      throw insertResult.error;
    }

    return objectPath;
  }

  async function getSharedImages() {
    const client = getClient();
    const result = await client
      .from(TABLE_NAME)
      .select("id, object_path, created_at")
      .order("created_at", { ascending: false })
      .limit(500);

    if (result.error) throw result.error;
    return (result.data || []).map(function (record) {
      const publicResult = client.storage.from(BUCKET_NAME).getPublicUrl(record.object_path);
      return {
        id: record.id,
        createdAt: record.created_at,
        imageUrl: publicResult.data.publicUrl,
      };
    });
  }

  global.SupabaseShare = {
    isConfigured: isConfigured,
    uploadCutout: uploadCutout,
    getSharedImages: getSharedImages,
  };
})(window);
