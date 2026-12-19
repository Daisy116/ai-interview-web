import { isQuestionCategoriesResponse } from "@/types/questionCategories";
import { fetchN8nQuestionBank } from "@/lib/server/n8nQuestionBank";

function errorResponse(message: string, status: number) {
  return Response.json(
    { error: message },
    {
      status,
      headers: { "Cache-Control": "no-store" },
    },
  );
}

export async function GET() {
  const result = await fetchN8nQuestionBank(false);
  if (!result.ok) return errorResponse(result.error, result.status);

  if (!isQuestionCategoriesResponse(result.payload)) {
    return errorResponse("分類服務回傳的資料格式不正確。", 502);
  }

  return Response.json(result.payload, {
    headers: { "Cache-Control": "no-store" },
  });
}
