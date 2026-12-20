import { hasMp3Frame } from "@/lib/mp3";

const requestTimeoutMs = 15_000;
const privateCacheSeconds = 7 * 24 * 60 * 60;

function errorResponse(message: string, status: number) {
  return Response.json(
    { error: message },
    {
      status,
      headers: { "Cache-Control": "no-store" },
    },
  );
}

function isVersionValue(value: string | null): value is string {
  return value !== null && value.length > 0 && value.length <= 256;
}

export async function GET(
  request: Request,
  context: { params: Promise<{ question_id: string }> },
) {
  const { question_id: questionId } = await context.params;
  if (!/^[A-Za-z0-9_-]{1,128}$/.test(questionId)) {
    return errorResponse("題目編號格式不正確。", 400);
  }

  const baseUrl = process.env.N8N_BASE_URL?.trim();
  const webhookId = process.env.N8N_AUDIO_WEBHOOK_ID?.trim();
  const username = process.env.N8N_BASIC_AUTH_USERNAME;
  const password = process.env.N8N_BASIC_AUTH_PASSWORD;

  if (!baseUrl || !webhookId || !username || !password) {
    return errorResponse("音訊服務尚未完成伺服器端設定。", 500);
  }

  let endpoint: URL;
  try {
    endpoint = new URL(
      `${baseUrl.replace(/\/+$/, "")}/${encodeURIComponent(webhookId)}/interview/questions/audio/${encodeURIComponent(questionId)}`,
    );
  } catch {
    return errorResponse("音訊服務網址設定無效。", 500);
  }

  if (endpoint.protocol !== "http:" && endpoint.protocol !== "https:") {
    return errorResponse("音訊服務網址設定無效。", 500);
  }

  const version = new URL(request.url).searchParams;
  const audioTextHash = version.get("audio_text_hash");
  const audioVoice = version.get("audio_voice");
  if (
    (audioTextHash !== null && !isVersionValue(audioTextHash)) ||
    (audioVoice !== null && !isVersionValue(audioVoice))
  ) {
    return errorResponse("音訊版本參數格式不正確。", 400);
  }
  if (audioTextHash) endpoint.searchParams.set("audio_text_hash", audioTextHash);
  if (audioVoice) endpoint.searchParams.set("audio_voice", audioVoice);

  const authorization = `Basic ${Buffer.from(`${username}:${password}`).toString("base64")}`;

  try {
    const upstream = await fetch(endpoint, {
      method: "GET",
      headers: {
        Accept: "audio/mpeg",
        Authorization: authorization,
      },
      cache: "no-store",
      signal: AbortSignal.any([
        request.signal,
        AbortSignal.timeout(requestTimeoutMs),
      ]),
    });

    if (upstream.status === 404) {
      return errorResponse("找不到題目或對應音檔。", 404);
    }
    if (!upstream.ok) {
      return errorResponse("音訊服務無法下載題目音檔。", 502);
    }

    const contentType = upstream.headers.get("content-type")?.split(";")[0].trim();
    if (contentType !== "audio/mpeg") {
      return errorResponse("音訊服務回傳的格式不是 MP3。", 502);
    }

    const bytes = new Uint8Array(await upstream.arrayBuffer());
    if (!hasMp3Frame(bytes)) {
      return errorResponse("音訊服務回傳了空白或無效的 MP3 音檔。", 502);
    }

    return new Response(bytes, {
      status: 200,
      headers: {
        "Content-Type": "audio/mpeg",
        "Content-Length": String(bytes.byteLength),
        "Cache-Control": `private, max-age=${privateCacheSeconds}`,
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    if (error instanceof Error && error.name === "TimeoutError") {
      return errorResponse("音訊服務逾時，請稍後重試。", 504);
    }

    return errorResponse("無法連線至音訊服務，請稍後重試。", 502);
  }
}
