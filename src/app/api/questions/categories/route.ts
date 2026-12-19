import { isQuestionCategoriesResponse } from "@/types/questionCategories";

const requestTimeoutMs = 10_000;

function errorResponse(message: string, status: number) {
  return Response.json(
    { error: message },
    {
      status,
      headers: { "Cache-Control": "no-store" },
    },
  );
}

function isTimeoutError(error: unknown) {
  return error instanceof Error && error.name === "TimeoutError";
}

export async function GET() {
  const baseUrl = process.env.N8N_BASE_URL?.trim();
  const username = process.env.N8N_BASIC_AUTH_USERNAME;
  const password = process.env.N8N_BASIC_AUTH_PASSWORD;

  if (!baseUrl || !username || !password) {
    return errorResponse("分類服務尚未完成伺服器端設定。", 500);
  }

  let endpoint: URL;
  try {
    endpoint = new URL(
      `${baseUrl.replace(/\/+$/, "")}/interview/questions/categories`,
    );
  } catch {
    return errorResponse("分類服務網址設定無效。", 500);
  }

  if (endpoint.protocol !== "http:" && endpoint.protocol !== "https:") {
    return errorResponse("分類服務網址設定無效。", 500);
  }

  const authorization = `Basic ${Buffer.from(`${username}:${password}`).toString("base64")}`;
  let upstream: Response;

  try {
    upstream = await fetch(endpoint, {
      method: "GET",
      headers: {
        Accept: "application/json",
        Authorization: authorization,
      },
      cache: "no-store",
      signal: AbortSignal.timeout(requestTimeoutMs),
    });
  } catch (error) {
    if (isTimeoutError(error)) {
      return errorResponse("分類服務逾時，請稍後重新載入。", 504);
    }

    return errorResponse("無法連線至分類服務，請稍後重新載入。", 502);
  }

  if (!upstream.ok) {
    return errorResponse("分類服務目前無法提供資料，請稍後重試。", 502);
  }

  let payload: unknown;
  try {
    payload = await upstream.json();
  } catch (error) {
    if (isTimeoutError(error)) {
      return errorResponse("分類服務逾時，請稍後重新載入。", 504);
    }

    return errorResponse("分類服務回傳了無法讀取的資料。", 502);
  }

  if (!isQuestionCategoriesResponse(payload)) {
    return errorResponse("分類服務回傳的資料格式不正確。", 502);
  }

  return Response.json(payload, {
    headers: { "Cache-Control": "no-store" },
  });
}
