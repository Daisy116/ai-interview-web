const requestTimeoutMs = 10_000;

type N8nQuestionBankResult =
  | { ok: true; payload: unknown }
  | { ok: false; status: number; error: string };

function isTimeoutError(error: unknown) {
  return error instanceof Error && error.name === "TimeoutError";
}

export async function fetchN8nQuestionBank(
  includeQuestions: boolean,
): Promise<N8nQuestionBankResult> {
  const baseUrl = process.env.N8N_BASE_URL?.trim();
  const username = process.env.N8N_BASIC_AUTH_USERNAME;
  const password = process.env.N8N_BASIC_AUTH_PASSWORD;

  if (!baseUrl || !username || !password) {
    return {
      ok: false,
      status: 500,
      error: "題目服務尚未完成伺服器端設定。",
    };
  }

  let endpoint: URL;
  try {
    endpoint = new URL(
      `${baseUrl.replace(/\/+$/, "")}/interview/questions/categories`,
    );
  } catch {
    return {
      ok: false,
      status: 500,
      error: "題目服務網址設定無效。",
    };
  }

  if (endpoint.protocol !== "http:" && endpoint.protocol !== "https:") {
    return {
      ok: false,
      status: 500,
      error: "題目服務網址設定無效。",
    };
  }

  if (includeQuestions) endpoint.searchParams.set("include_questions", "true");

  const authorization = `Basic ${Buffer.from(`${username}:${password}`).toString("base64")}`;

  try {
    const response = await fetch(endpoint, {
      method: "GET",
      headers: {
        Accept: "application/json",
        Authorization: authorization,
      },
      cache: "no-store",
      signal: AbortSignal.timeout(requestTimeoutMs),
    });

    if (!response.ok) {
      return {
        ok: false,
        status: 502,
        error: "題目服務目前無法提供資料，請稍後重試。",
      };
    }

    try {
      return { ok: true, payload: await response.json() };
    } catch (error) {
      if (isTimeoutError(error)) {
        return {
          ok: false,
          status: 504,
          error: "題目服務逾時，請稍後重試。",
        };
      }

      return {
        ok: false,
        status: 502,
        error: "題目服務回傳了無法讀取的資料。",
      };
    }
  } catch (error) {
    if (isTimeoutError(error)) {
      return {
        ok: false,
        status: 504,
        error: "題目服務逾時，請稍後重試。",
      };
    }

    return {
      ok: false,
      status: 502,
      error: "無法連線至題目服務，請稍後重試。",
    };
  }
}
