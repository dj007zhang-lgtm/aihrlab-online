// SCF 云函数：AIHR 站内 RAG 问答（兼容版 · Node 原生 https，不依赖 fetch）
// 兼容所有 Node 版本；入口 main_handler；返回标准 SCF HTTP 结构。
// 环境变量：AGNES_API_KEY / AGNES_BASE / AGNES_MODEL
'use strict';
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

// 调 Agnes，返回上游 SSE 文本（同步收集）
function callAgnes(q, ctx) {
  return new Promise(function (resolve, reject) {
    var payload = JSON.stringify({
      model: MODEL, stream: true, temperature: 0.2,
      messages: [
        { role: 'system', content: sysPrompt() },
        { role: 'user', content: userPrompt(q, ctx) }
      ]
    });
    var u = urlmod.parse(BASE + '/chat/completions');
    var req = https.request({
      hostname: u.hostname, path: u.pathname, method: 'POST', port: u.port || 443,
      headers: { 'Authorization': 'Bearer ' + API_KEY, 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(payload) }
    }, function (res) { resolve(res); });
    req.on('error', reject);
    req.write(payload);
    req.end();
  });
}

function parseUpstream(res, onDelta) {
  return new Promise(function (resolve, reject) {
    var buf = '';
    res.setEncoding('utf8');
    res.on('data', function (d) {
      buf += d;
      var parts = buf.split('\n\n'); buf = parts.pop();
      for (var i = 0; i < parts.length; i++) {
        var m = parts[i].match(/^data:\s*(.*)$/m);
        if (!m) continue;
        var data = m[1].trim();
        if (data === '[DONE]') continue;
        try {
          var j = JSON.parse(data);
          var dd = j.choices && j.choices[0] && j.choices[0].delta && j.choices[0].delta.content;
          if (dd) onDelta(dd);
        } catch (e) {}
      }
    });
    res.on('end', resolve);
    res.on('error', reject);
  });
}

exports.main_handler = function (event) {
  var chunks = [];
  function send(o) { chunks.push('data: ' + JSON.stringify(o) + '\n\n'); }
  function done() {
    return {
      statusCode: 200,
      headers: { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache', 'Access-Control-Allow-Origin': '*' },
      body: chunks.join('')
    };
  }

  return new Promise(function (resolve) {
    var payload = {};
    try {
      var raw = event && event.body ? (event.isBase64Encoded ? Buffer.from(event.body, 'base64').toString('utf8') : event.body) : '';
      if (raw) payload = JSON.parse(raw);
      else if (event && typeof event === 'object' && event.question) payload = event;
    } catch (e) {}
    var q = (payload.question || '').toString().trim();
    var ctx = Array.isArray(payload.contexts) ? payload.contexts.slice(0, 6) : [];

    if (!q) { send({ type: 'error', message: '缺少问题' }); return resolve(done()); }
    if (!API_KEY) { send({ type: 'error', message: '服务未配置模型密钥(AGNES_API_KEY)' }); return resolve(done()); }
    if (ctx.length === 0) { send({ type: 'delta', text: '站内没有检索到与这个问题直接相关的原文，无法给出有依据的回答。' }); send({ type: 'done' }); return resolve(done()); }

    callAgnes(q, ctx).then(function (res) {
      if (res.statusCode !== 200) { send({ type: 'error', message: '模型服务返回 ' + res.statusCode }); return resolve(done()); }
      var got = false;
      return parseUpstream(res, function (t) { got = true; send({ type: 'delta', text: t }); }).then(function () {
        if (!got) send({ type: 'delta', text: '（模型未返回内容）' });
        send({ type: 'done' }); resolve(done());
      });
    }).catch(function (e) {
      send({ type: 'error', message: '生成失败: ' + (e && e.message ? e.message : e) });
      resolve(done());
    });
  });
};
