// 設定値とテスト・本番の切り替え
import { createClient } from "npm:@supabase/supabase-js@2";
import type { ApprovalRules } from "./logic.ts";

const list = (k: string) => (Deno.env.get(k) ?? "").split(",").map((s) => s.trim()).filter(Boolean);

export const db = () => createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

/** 呼んだ人が @yadokari.net でログインしているかを確かめる（見積もり画面のログインの鍵を受け取る） */
export async function requireStaff(req: Request): Promise<string> {
  const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  const { data } = token ? await db().auth.getUser(token) : { data: { user: null } };
  const email = data.user?.email ?? "";
  if (!/@yadokari\.net$/i.test(email)) throw new Error("YADOKARI の Google アカウント（@yadokari.net）でログインしてから使ってください");
  return email;
}

/**
 * テスト（ns=test）はテスト用パイプラインの取引にしか書き込まない。
 * 本番（ns=prod）は QUOTE_HUBSPOT_PROD=on にするまで動かない。
 */
export function allowedPipeline(ns: string): string {
  if (ns === "test") {
    const p = Deno.env.get("HUBSPOT_TEST_PIPELINE_ID") || "2720881384"; // 【テスト】見積連携（2026-11-12 作成）
    return p;
  }
  if (ns === "prod" && Deno.env.get("QUOTE_HUBSPOT_PROD") === "on") return Deno.env.get("HUBSPOT_PROD_PIPELINE_ID") ?? "default";
  throw new Error("本番の連携はまだ有効になっていません");
}

export const rules = (): ApprovalRules => ({
  marginThresholdPct: Number(Deno.env.get("APPROVAL_MARGIN_THRESHOLD_PCT") ?? "30"),
  standardDepositPcts: (list("APPROVAL_STANDARD_DEPOSIT_PCTS").length ? list("APPROVAL_STANDARD_DEPOSIT_PCTS") : ["0", "50"]).map(Number),
});

/** 承認できる人（Slack のユーザーID）。テスト中はさわださんだけを入れる */
export const approvers = (step: "manager" | "corporate") => {
  const ids = list(step === "manager" ? "SLACK_MANAGER_USER_IDS" : "SLACK_CORPORATE_USER_IDS");
  return ids.length ? ids : ["USNRVSSMR"]; // テスト中の既定はさわださんだけ
};

export const cors = {
  "Access-Control-Allow-Origin": Deno.env.get("ALLOWED_ORIGIN") ?? "https://isseisawada.github.io",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
