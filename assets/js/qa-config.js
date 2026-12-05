/* AIHR 站内检索端点配置（问答能力已撤，保留单点恢复开关）
 * -------------------------------------------------------------
 * 2026-11-12 主理人裁定 Q1「先撤」：生成式问答端点不可用，前端若继续承诺
 * 「问 AI」，真实提问只会返回「AI 生成接口暂不可用」+ 原文摘录拼接。
 * 一次坏掉的首次交互比没有这个功能更伤信任，故整体撤除问答交互，
 * 仅保留站内纯检索（assets/js/article-index.json + llms-full.txt）。
 *
 * 恢复条件（三条必须同时满足，缺一不可恢复端点）：
 *   1. 建立只装站点自有内容的 ima 专属语料库（270 篇 + 词典 + 信号线 + 一手信源）；
 *   2. 生成端点契约确定：POST {question, history} -> SSE sources/delta/done/error，
 *      且返回 answer 而非原文摘录拼接；
 *   3. 引用可回溯断言通过：每个结论可点回站内原文。
 * 恢复时须同步更新 scripts/check_qa_endpoint_off.py 的 ALLOW_RESTORE，
 * 并由 publish.py STEP 2.10 阻断门复验。禁止「先放开试试」式绕过。
 *
 * 该文件由 scripts 在发布前统一注入到每个页面 <head>，单点生效。
 */
(function () {
  'use strict';
  // 已存在则不覆盖（允许页面级 meta 或内联覆盖优先）。
  if (window.AIHR_QA_ENDPOINT && window.AIHR_QA_ENDPOINT !== '') return;
  // 生产端点（腾讯云 SCF Web 函数 /ask 地址；自定义域 qa.aihrlab.online 绑定后改回）
  window.AIHR_QA_ENDPOINT = "";
})();
