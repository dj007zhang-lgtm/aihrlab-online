#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
fix_publisher_logo_20261205.py —— 批量修复文章 JSON-LD 中 publisher.logo 错误。

背景（2026-12-05 全面体检发现）：
  模板 article-v2.html 的 publisher.logo 曾指向文章题图 /assets/images/banners/<banner>，
  宽高声明 1200x821。Schema.org / Google Article 富媒体要求 publisher.logo 为
  「方形、>=112x112」品牌 logo，用宽幅题图会导致富媒体结果校验失败。

修复策略（确定性、零虚构、幂等）：
  定位每个 articles/*.html 里 JSON-LD 「publisher」对象，在其内部定位 logo 对象，
  把 url 改为 /assets/images/logo.png（180x180）。括号配平定位，避免误伤正文/题图。
  仅改 publisher.logo.url/width/height，不动 image 题图。

幂等：publisher.logo.url 已是 logo.png 的跳过。
"""
import re
import os

SITE_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ARTICLES = os.path.join(SITE_ROOT, "articles")
LOGO_URL = "https://www.aihrlab.online/assets/images/logo.png"


def find_block(html, start_idx):
    """从 start_idx（指向 '{'）开始，括号配平找到匹配的 '}'，返回 (s,e) 含两端。"""
    assert html[start_idx] == '{'
    depth = 0
    i = start_idx
    in_str = False
    esc = False
    while i < len(html):
        c = html[i]
        if in_str:
            if esc:
                esc = False
            elif c == '\\':
                esc = True
            elif c == '"':
                in_str = False
        else:
            if c == '"':
                in_str = True
            elif c == '{':
                depth += 1
            elif c == '}':
                depth -= 1
                if depth == 0:
                    return start_idx, i
        i += 1
    return None


def fix_file(path):
    html = open(path, encoding="utf-8").read()
    m = re.search(r'"publisher"\s*:\s*\{', html)
    if not m:
        return None
    brace = html.index('{', m.start())
    span = find_block(html, brace)
    if not span:
        return None
    ps, pe = span
    pub = html[ps:pe+1]
    if '"/assets/images/logo.png"' in pub or LOGO_URL in pub:
        return None  # already fixed
    if '"logo"' not in pub:
        return None
    lm = re.search(r'"logo"\s*:\s*\{', pub)
    if not lm:
        return None
    lb = pub.index('{', lm.start())
    lspan = find_block(pub, lb)
    if not lspan:
        return None
    ls, le = lspan
    logo = pub[ls:le+1]
    new_logo = logo
    new_logo = re.sub(r'"url"\s*:\s*"[^"]*"', '"url": "%s"' % LOGO_URL, new_logo, count=1)
    new_logo = re.sub(r'"width"\s*:\s*\d+', '"width": 180', new_logo, count=1)
    new_logo = re.sub(r'"height"\s*:\s*\d+', '"height": 180', new_logo, count=1)
    if new_logo == logo:
        return None
    new_pub = pub[:ls] + new_logo + pub[le+1:]
    html = html[:ps] + new_pub + html[pe+1:]
    open(path, "w", encoding="utf-8").write(html)
    return True


def main():
    files = sorted(f for f in os.listdir(ARTICLES) if f.endswith(".html"))
    changed = skipped = 0
    for f in files:
        r = fix_file(os.path.join(ARTICLES, f))
        if r: changed += 1
        else: skipped += 1
    print("publisher.logo: %d changed, %d skipped/ok (total %d)" % (changed, skipped, len(files)))


if __name__ == "__main__":
    main()
