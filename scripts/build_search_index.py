#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""build_search_index.py — 站内检索索引 v2（结构化瘦身）
结构：{ "arts": [ {t:标题,u:url,d:日期, p:[{s:小节,x:段落}] } ] }
只搬运原文，不生成。供'问一句→定位原文段落'检索。
"""
import os, re, json, html

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ART = os.path.join(ROOT, 'articles')
OUT = os.path.join(ROOT, 'assets/js/search-index.json')

def strip(s):
    s = re.sub(r'<[^>]+>', '', s); s = html.unescape(s)
    return re.sub(r'\s+', ' ', s).strip()

arts = []
for fn in sorted(os.listdir(ART)):
    if not fn.endswith('.html'): continue
    try: h = open(os.path.join(ART, fn), encoding='utf-8').read()
    except Exception: continue
    if 'http-equiv="refresh"' in h or '<article' not in h: continue
    mt = re.search(r'<h1[^>]*>(.*?)</h1>', h, re.S)
    title = strip(mt.group(1)) if mt else fn[:-5]
    mt = re.search(r'<time[^>]*datetime="([^"]+)"', h)
    date = mt.group(1) if mt else ''
    bi = h.find('article-body'); body = h[bi:] if bi > 0 else h
    cur = ''; paras = []
    for m in re.finditer(r'<h2[^>]*>(.*?)</h2>|<p[^>]*>(.*?)</p>', body, re.S):
        if m.group(1) is not None:
            cur = strip(m.group(1))
        else:
            t = strip(m.group(2))
            if len(t) >= 24:
                paras.append({'s': cur, 'x': t})
    if paras:
        arts.append({'t': title, 'u': '/articles/'+fn, 'd': date, 'p': paras})

json.dump({'arts': arts}, open(OUT,'w',encoding='utf-8'), ensure_ascii=False, separators=(',',':'))
print('articles:', len(arts), '| paras:', sum(len(a['p']) for a in arts), '| KB:', round(os.path.getsize(OUT)/1024,1))
