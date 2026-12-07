// SCF Web函数 版：AIHR 站内 RAG 问答
// 注意：这是"Web函数"写法——自己起 HTTP 服务监听 9000 端口（不是 main_handler 返回结构）。
// 环境变量：AGNES_API_KEY / AGNES_BASE / AGNES_MODEL
'use strict';
var http = require('http');
var https = require('https');
var urlmod = require('url');

var API_KEY = process.env.AGNES_API_KEY || '';
var BASE = process.env.AGNES_BASE || 'https://apihub.agnes-ai.com/v1';
var MODEL = process.env.AGNES_MODEL || 'agnes-3.0-flash';

function sysPrompt() {
  return '你是「AIHR数智引擎」站内的问答助手，只依据用户提供的【站内资料】作答。硬性规则：'
    + '1) 只能使用资料里的信息，不引入资料之外的事实；'
    + '2) 资料没有答案时说"站内资料未涵盖这一点"，不猜测不编造；'
    + '3) 每条结论后用[编号]标注来源；'
    + '4) 简体中文，先结论后展开，不寒暄。';
}
function userPrompt(q, ctx) {
  var a = ['【站内资料】'];
  ctx.forEach(function (c, i) { a.push('[' + (i + 1) + '] 《' + (c.title || '') + (c.section ? ' · ' + c.section : '') + '》：' + c.text); });
  a.push('', '【用户问题】' + q, '', '请依据以上资料作答，并标注引用编号。');
  return a.join('\n');
}

function callAgnes(q, ctx, onDelta, onDone, onErr) {
  var payload = JSON.stringify({
    model: MODEL, stream: true, temperature: 0.2,
    messages: [{ role: 'system', content: sysPrompt() }, { role: 'user', content: userPrompt(q, ctx) }]
  });
  var u = urlmod.parse(BASE + '/chat/completions');
  var req = https.request({
    hostname: u.hostname, path: u.pathname, method: 'POST', port: u.port || 443,
    headers: { 'Authorization': 'Bearer ' + API_KEY, 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(payload) }
  }, function (res) {
    if (res.statusCode !== 200) { onErr('模型服务返回 ' + res.statusCode); return; }
    var buf = '';
    res.setEncoding('utf8');
    res.on('data', function (d) {
      buf += d;
      var parts = buf.split('\n\n'); buf = parts.pop();
      for (var i = 0; i < parts.length; i++) {
        var m = parts[i].match(/^data:\s*(.*)$/m); if (!m) continue;
        var data = m[1].trim(); if (data === '[DONE]') continue;
        try { var j = JSON.parse(data); var dd = j.choices && j.choices[0] && j.choices[0].delta && j.choices[0].delta.content; if (dd) onDelta(dd); } catch (e) {}
      }
    });
    res.on('end', onDone);
    res.on('error', function (e) { onErr(e.message); });
  });
  req.on('error', function (e) { onErr(e.message); });
  req.write(payload); req.end();
}

var server = http.createServer(function (req, res) {
  // CORS 预检
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') { res.writeHead(204); res.end(); return; }
  if (req.method !== 'POST') { res.writeHead(200, { 'Content-Type': 'text/plain' }); res.end('AIHR RAG service'); return; }

  var body = '';
  req.on('data', function (c) { body += c; });
  req.on('end', function () {
    var payload = {};
    try { payload = JSON.parse(body || '{}'); } catch (e) {}
    // Web函数有时把请求体放在 req.body / event 里；兜底再解析一次
    if (!payload.question && req.body) { try { payload = typeof req.body === 'string' ? JSON.parse(req.body) : req.body; } catch (e) {} }
    var q = (payload.question || '').toString().trim();
    var ctx = Array.isArray(payload.contexts) ? payload.contexts.slice(0, 6) : [];

    res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache' });
    function send(o) { res.write('data: ' + JSON.stringify(o) + '\n\n'); }

    if (!q) { send({ type: 'error', message: '缺少问题' }); res.end(); return; }
    if (!API_KEY) { send({ type: 'error', message: '服务未配置模型密钥(AGNES_API_KEY)' }); res.end(); return; }
    if (ctx.length === 0) { send({ type: 'delta', text: '站内没有检索到与这个问题直接相关的原文，无法给出有依据的回答。' }); send({ type: 'done' }); res.end(); return; }

    callAgnes(q, ctx,
      function (t) { send({ type: 'delta', text: t }); },
      function () { send({ type: 'done' }); res.end(); },
      function (msg) { send({ type: 'error', message: '生成失败: ' + msg }); res.end(); }
    );
  });
});

server.listen(9000, function () { console.log('AIHR RAG server listening on 9000'); });
