/* ==========================================================================
   ChunBai（纯白）交互脚本
   顶栏滚动、移动菜单、导航高亮、明暗切换、回到顶部、阅读进度、
   代码块复制、目录高亮、闪念前端分页、客户端搜索（/api/search.json）
   ========================================================================== */
(function () {
    'use strict';

    var doc = document;
    var root = doc.documentElement;

    function $(selector, ctx) {
        return (ctx || doc).querySelector(selector);
    }
    function $$(selector, ctx) {
        return Array.prototype.slice.call((ctx || doc).querySelectorAll(selector));
    }

    /* ── 顶栏：滚动阴影 ───────────────────────────────────────────────── */
    var header = $('#site-header');
    function updateHeader() {
        if (!header) return;
        if (header.classList.contains('is-static')) return;
        header.classList.toggle('scrolled', window.scrollY > 6);
    }

    /* ── 移动端菜单 ───────────────────────────────────────────────────── */
    var menuToggle = $('#menu-toggle');
    var siteNav = $('#site-nav');
    function setMenu(open) {
        if (!menuToggle || !siteNav) return;
        siteNav.classList.toggle('open', open);
        menuToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
        menuToggle.setAttribute('aria-label', open ? '关闭菜单' : '打开菜单');
    }
    if (menuToggle && siteNav) {
        menuToggle.addEventListener('click', function (e) {
            e.stopPropagation();
            setMenu(!siteNav.classList.contains('open'));
        });
        doc.addEventListener('click', function (e) {
            if (!siteNav.classList.contains('open')) return;
            if (siteNav.contains(e.target) || menuToggle.contains(e.target)) return;
            setMenu(false);
        });
        $$('.nav-link', siteNav).forEach(function (link) {
            link.addEventListener('click', function () { setMenu(false); });
        });
    }

    /* ── 当前导航高亮 ─────────────────────────────────────────────────── */
    (function markActiveNav() {
        var path = location.pathname.replace(/index\.html$/, '');
        if (path.length > 1) path = path.replace(/\/+$/, '');
        $$('.nav-link').forEach(function (link) {
            var href = link.getAttribute('href');
            if (!href || href.charAt(0) !== '/' || href.indexOf('#') === 0) return;
            var clean = href.replace(/index\.html$/, '');
            if (clean.length > 1) clean = clean.replace(/\/+$/, '');
            if (clean === path) link.classList.add('active');
        });
    })();

    /* ── 明暗模式切换 ─────────────────────────────────────────────────── */
    var themeToggle = $('#theme-toggle');
    function syncThemeButton() {
        if (!themeToggle) return;
        var isDark = root.getAttribute('data-theme') === 'dark';
        themeToggle.setAttribute('aria-label', isDark ? '切换到浅色模式' : '切换到深色模式');
        themeToggle.setAttribute('title', isDark ? '切换到浅色模式' : '切换到深色模式');
    }
    if (themeToggle) {
        syncThemeButton();
        themeToggle.addEventListener('click', function () {
            var next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
            if (next === 'dark') {
                root.setAttribute('data-theme', 'dark');
            } else {
                root.removeAttribute('data-theme');
            }
            try { localStorage.setItem('chunbai-theme', next); } catch (e) { /* 忽略隐私模式 */ }
            syncThemeButton();
        });
        if (window.matchMedia) {
            var mq = window.matchMedia('(prefers-color-scheme: dark)');
            var onSchemeChange = function (e) {
                var saved = null;
                try { saved = localStorage.getItem('chunbai-theme'); } catch (err) { /* ignore */ }
                if (saved === 'dark' || saved === 'light') return;
                if (e.matches) {
                    root.setAttribute('data-theme', 'dark');
                } else {
                    root.removeAttribute('data-theme');
                }
                syncThemeButton();
            };
            if (mq.addEventListener) mq.addEventListener('change', onSchemeChange);
            else if (mq.addListener) mq.addListener(onSchemeChange);
        }
    }

    /* ── 回到顶部 ─────────────────────────────────────────────────────── */
    var backTop = $('#back-to-top');
    function updateBackTop() {
        if (!backTop) return;
        backTop.classList.toggle('show', window.scrollY > 480);
    }
    if (backTop) {
        backTop.addEventListener('click', function () {
            window.scrollTo({ top: 0, behavior: 'smooth' });
        });
    }

    /* ── 阅读进度条（仅文章页） ───────────────────────────────────────── */
    var article = $('.post-detail');
    var progressBar = null;
    if (article) {
        progressBar = doc.createElement('div');
        progressBar.className = 'reading-progress';
        progressBar.setAttribute('aria-hidden', 'true');
        doc.body.appendChild(progressBar);
    }
    function updateProgress() {
        if (!article || !progressBar) return;
        var maxScroll = Math.max(doc.documentElement.scrollHeight - window.innerHeight, 0);
        var ratio = maxScroll > 0 ? window.scrollY / maxScroll : 0;
        ratio = Math.max(0, Math.min(1, ratio));
        progressBar.style.width = (ratio * 100).toFixed(2) + '%';
    }

    /* ── 文章目录：悬浮面板显示/隐藏 ─────────────────────────────────── */
    var tocPanel = $('#toc-panel');
    var tocToggle = $('#toc-toggle');
    function setTocOpen(open) {
        if (!tocPanel || !tocToggle) return;
        tocPanel.classList.toggle('open', open);
        tocToggle.classList.toggle('active', open);
        tocToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
        tocToggle.setAttribute('aria-label', open ? '隐藏文章目录' : '显示文章目录');
        tocPanel.setAttribute('aria-hidden', open ? 'false' : 'true');
    }
    if (tocPanel && tocToggle) {
        tocToggle.addEventListener('click', function () {
            setTocOpen(!tocPanel.classList.contains('open'));
        });
        var tocClose = $('#toc-close');
        if (tocClose) {
            tocClose.addEventListener('click', function () {
                setTocOpen(false);
            });
        }
    }

    /* ── 旧文提示：距发布时间超过 180 天 ─────────────────────────────── */
    (function showArticleNotice() {
        var notice = $('#article-notice');
        if (!notice) return;
        var raw = notice.getAttribute('data-date') || '';
        var m = String(raw).match(/^(\d{4})-(\d{2})-(\d{2})/);
        if (!m) return;
        var published = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
        if (isNaN(published.getTime())) return;
        var days = Math.floor((Date.now() - published.getTime()) / 86400000);
        if (days <= 180) return;
        var daysEl = $('.notice-days', notice);
        if (daysEl) daysEl.textContent = String(days);
        notice.hidden = false;
    })();

    /* ── 文章目录：高亮当前小节 ──────────────────────────────────────── */
    var tocBody = $('.toc-panel-body');
    var tocPairs = [];
    if (tocBody) {
        $$('a[href^="#"]', tocBody).forEach(function (a) {
            var raw = a.getAttribute('href').slice(1);
            var id = raw;
            try { id = decodeURIComponent(raw); } catch (e) { /* 保留原样 */ }
            var el = doc.getElementById(id) || doc.getElementById(raw);
            if (el) tocPairs.push({ link: a, el: el });
        });
    }
    function updateTocSpy() {
        if (!tocPairs.length) return;
        var offset = (header ? header.offsetHeight : 0) + 32;
        var pos = window.scrollY + offset;
        var current = null;
        tocPairs.forEach(function (pair) {
            var top = pair.el.getBoundingClientRect().top + window.scrollY;
            if (top <= pos) current = pair;
        });
        tocPairs.forEach(function (pair) {
            pair.link.classList.toggle('active', pair === current);
        });
    }

    /* 滚动事件统一走 rAF 节流 */
    var ticking = false;
    function onScroll() {
        if (ticking) return;
        ticking = true;
        window.requestAnimationFrame(function () {
            updateHeader();
            updateBackTop();
            updateProgress();
            updateTocSpy();
            ticking = false;
        });
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    onScroll();

    /* ── 宽表格：外包滚动容器，避免撑破页面 ─────────────────────────── */
    $$('.post-content table').forEach(function (table) {
        if (!table.parentNode || table.parentNode.classList.contains('table-wrap')) return;
        var wrap = doc.createElement('div');
        wrap.className = 'table-wrap';
        table.parentNode.insertBefore(wrap, table);
        wrap.appendChild(table);
    });

    /* ── 代码块：语言标签 + 复制按钮 ─────────────────────────────────── */
    function copyText(text) {
        if (navigator.clipboard && window.isSecureContext) {
            return navigator.clipboard.writeText(text);
        }
        return new Promise(function (resolve, reject) {
            var ta = doc.createElement('textarea');
            ta.value = text;
            ta.setAttribute('readonly', '');
            ta.style.position = 'fixed';
            ta.style.top = '-999px';
            ta.style.opacity = '0';
            doc.body.appendChild(ta);
            ta.select();
            try {
                if (doc.execCommand('copy')) resolve();
                else reject(new Error('copy failed'));
            } catch (err) {
                reject(err);
            }
            doc.body.removeChild(ta);
        });
    }

    /* ── 文章代码块：自动换行 + 行号 + 超过 25 行折叠 + 复制 ───────────── */
    var CODE_FOLD_LINES = 25;

    // 按逻辑行拆分代码，用 Range 克隆保留语法高亮标签，长行可自然换行且行号对齐
    function splitCodeLines(code, lines) {
        var textNodes = [];
        var walker = doc.createTreeWalker(code, NodeFilter.SHOW_TEXT, null, false);
        var node;
        while ((node = walker.nextNode())) textNodes.push(node);

        function cloneRange(start, end) {
            if (!textNodes.length) return doc.createDocumentFragment();
            var range = doc.createRange();
            var offset = 0;
            var started = false;
            for (var i = 0; i < textNodes.length; i++) {
                var tn = textNodes[i];
                var len = tn.nodeValue.length;
                if (!started && start <= offset + len) {
                    range.setStart(tn, Math.max(0, start - offset));
                    started = true;
                }
                if (started && end <= offset + len) {
                    range.setEnd(tn, Math.max(0, end - offset));
                    return range.cloneContents();
                }
                offset += len;
            }
            if (!started) range.setStart(textNodes[0], 0);
            var last = textNodes[textNodes.length - 1];
            range.setEnd(last, last.nodeValue.length);
            return range.cloneContents();
        }

        var frag = doc.createDocumentFragment();
        var pos = 0;
        lines.forEach(function (line) {
            var span = doc.createElement('span');
            span.className = 'code-line';
            span.appendChild(cloneRange(pos, pos + line.length));
            frag.appendChild(span);
            pos += line.length + 1;
        });
        code.textContent = '';
        code.appendChild(frag);
    }

    $$('.post-content pre').forEach(function (pre) {
        if (!pre.parentNode || pre.parentNode.classList.contains('code-block')) return;
        var code = pre.querySelector('code');
        if (!code) return;
        var parent = pre.parentNode;

        var className = code.className || '';
        var matched = className.match(/language-([\w+#.-]+)/i);
        var lang = matched ? matched[1] : 'code';

        // 剥离末尾换行产生的空行，以真实代码行数为准
        var rawText = code.innerText || code.textContent || '';
        var lines = rawText.replace(/\r\n?/g, '\n').replace(/\n$/, '').split('\n');
        var lineCount = lines.length;
        splitCodeLines(code, lines);

        var wrap = doc.createElement('div');
        wrap.className = 'code-block';

        var head = doc.createElement('div');
        head.className = 'code-head';

        var langEl = doc.createElement('span');
        langEl.className = 'code-lang';
        langEl.textContent = lang;

        var copyBtn = doc.createElement('button');
        copyBtn.type = 'button';
        copyBtn.className = 'code-copy';
        copyBtn.textContent = '复制';

        head.appendChild(langEl);
        head.appendChild(copyBtn);

        parent.insertBefore(wrap, pre);
        wrap.appendChild(head);
        wrap.appendChild(pre);

        if (lineCount > CODE_FOLD_LINES) {
            wrap.classList.add('is-collapsed');

            var fade = doc.createElement('div');
            fade.className = 'code-fade';
            fade.setAttribute('aria-hidden', 'true');
            wrap.appendChild(fade);

            var expandBtn = doc.createElement('button');
            expandBtn.type = 'button';
            expandBtn.className = 'code-expand';
            expandBtn.setAttribute('aria-expanded', 'false');
            expandBtn.textContent = '展开全部 共' + lineCount + ' 行 ↓';
            expandBtn.addEventListener('click', function () {
                var collapsed = wrap.classList.toggle('is-collapsed');
                expandBtn.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
                expandBtn.textContent = collapsed ? '展开全部 共' + lineCount + ' 行 ↓' : '收起代码 ↑';
            });
            wrap.appendChild(expandBtn);
        }

        var timer = null;
        copyBtn.addEventListener('click', function () {
            copyText(rawText).then(function () {
                copyBtn.textContent = '已复制';
                copyBtn.classList.add('copied');
            }, function () {
                copyBtn.textContent = '复制失败';
            }).then(function () {
                if (timer) clearTimeout(timer);
                timer = setTimeout(function () {
                    copyBtn.textContent = '复制';
                    copyBtn.classList.remove('copied');
                }, 1800);
            });
        });
    });

    /* ── 分页：方框页码 + 省略号 + 双箭头 ─────────────────────────────── */
    (function buildPagination() {
        var nav = $('.pagination');
        if (!nav) return;
        var cur = parseInt(nav.getAttribute('data-current'), 10);
        var total = parseInt(nav.getAttribute('data-total'), 10);
        if (!cur || !total || total < 2) return;

        var prevURL = nav.getAttribute('data-prev') || '';
        var nextURL = nav.getAttribute('data-next') || '';

        // 由引擎给出的上一页/下一页地址推导第 1 页地址（baseURL）
        function baseFrom(url) {
            var m = url.match(/^(.*?)page\/\d+\/$/);
            return m ? m[1] : null;
        }
        var base = baseFrom(nextURL) || baseFrom(prevURL);
        if (!base && cur === 2 && prevURL) base = prevURL;
        if (!base) {
            var lm = location.pathname.match(/^(.*?)page\/\d+\/$/);
            base = lm ? lm[1] : location.pathname.replace(/index\.html$/, '');
        }
        function pageURL(n) {
            return n === 1 ? base : base + 'page/' + n + '/';
        }

        var items = [];
        function pushNum(n, isCurrent) {
            if (isCurrent) {
                items.push('<span class="page-btn current" aria-current="page">' + n + '</span>');
            } else {
                items.push('<a class="page-btn" href="' + pageURL(n) + '">' + n + '</a>');
            }
        }
        function pushDots() {
            items.push('<span class="page-btn dots" aria-hidden="true">…</span>');
        }

        if (cur > 1) {
            items.push('<a class="page-btn arrow" href="' + (prevURL || pageURL(cur - 1)) + '" rel="prev" aria-label="上一页">«</a>');
        }

        if (total <= 5) {
            for (var i = 1; i <= total; i++) pushNum(i, i === cur);
        } else {
            var set = {};
            set[1] = true;
            set[total] = true;
            set[cur] = true;
            for (var d = -1; d <= 1; d++) {
                var n = cur + d;
                if (n >= 2 && n <= total - 1) set[n] = true;
            }
            if (cur <= 2) set[3] = true;
            if (cur === 2) set[4] = true;
            if (cur >= total - 1) set[total - 2] = true;

            var keys = Object.keys(set).map(Number).sort(function (a, b) { return a - b; });
            var last = 0;
            keys.forEach(function (n) {
                if (last && n - last > 1) pushDots();
                pushNum(n, n === cur);
                last = n;
            });
        }

        if (cur < total) {
            items.push('<a class="page-btn arrow" href="' + (nextURL || pageURL(cur + 1)) + '" rel="next" aria-label="下一页">»</a>');
        }

        nav.innerHTML = items.join('');
    })();

    /* ── 首页公告：点击 × 关闭，并按内容记忆（内容变更会重新显示） ─────── */
    (function initAnnouncement() {
        var box = $('#site-announcement');
        var closeBtn = $('#announcement-close');
        if (!box || !closeBtn) return;
        var key = 'chunbai-announcement-closed';
        var body = $('.announcement-body', box);
        var text = body ? body.textContent.trim() : '';
        var hash = 0;
        for (var i = 0; i < text.length; i++) {
            hash = ((hash << 5) - hash + text.charCodeAt(i)) | 0;
        }
        var signature = String(hash);
        try {
            if (localStorage.getItem(key) === signature) box.hidden = true;
        } catch (e) {}
        closeBtn.addEventListener('click', function () {
            box.hidden = true;
            try { localStorage.setItem(key, signature); } catch (e) {}
        });
    })();

    /* ── 闪念前端分页：按每页条数切换显示，复用方框页码样式 ───────────── */
    (function buildMemosPagination() {
        var list = $('.memos');
        var nav = $('#memos-pagination');
        if (!list || !nav) return;
        var items = $$('.memo', list);
        var pageSize = parseInt(list.getAttribute('data-page-size'), 10) || 20;
        var total = Math.ceil(items.length / pageSize);
        if (total <= 1) return;

        var cur = 1;
        function renderButtons() {
            var html = [];
            function pushNum(n, isCurrent) {
                if (isCurrent) {
                    html.push('<span class="page-btn current" aria-current="page">' + n + '</span>');
                } else {
                    html.push('<button type="button" class="page-btn" data-page="' + n + '" aria-label="第 ' + n + ' 页">' + n + '</button>');
                }
            }
            function pushDots() {
                html.push('<span class="page-btn dots" aria-hidden="true">…</span>');
            }
            function pushArrow(n, label, aria) {
                html.push('<button type="button" class="page-btn arrow" data-page="' + n + '" aria-label="' + aria + '">' + label + '</button>');
            }

            if (cur > 1) pushArrow(cur - 1, '«', '上一页');
            if (total <= 5) {
                for (var i = 1; i <= total; i++) pushNum(i, i === cur);
            } else {
                var set = {};
                set[1] = true;
                set[total] = true;
                set[cur] = true;
                for (var d = -1; d <= 1; d++) {
                    var n = cur + d;
                    if (n >= 2 && n <= total - 1) set[n] = true;
                }
                if (cur <= 2) set[3] = true;
                if (cur === 2) set[4] = true;
                if (cur >= total - 1) set[total - 2] = true;

                var keys = Object.keys(set).map(Number).sort(function (a, b) { return a - b; });
                var last = 0;
                keys.forEach(function (n) {
                    if (last && n - last > 1) pushDots();
                    pushNum(n, n === cur);
                    last = n;
                });
            }
            if (cur < total) pushArrow(cur + 1, '»', '下一页');
            nav.innerHTML = html.join('');
        }
        function showPage(n) {
            cur = Math.max(1, Math.min(total, n));
            var start = (cur - 1) * pageSize;
            var end = start + pageSize;
            items.forEach(function (el, i) { el.hidden = (i < start || i >= end); });
            renderButtons();
        }
        nav.addEventListener('click', function (e) {
            var btn = e.target.closest('[data-page]');
            if (!btn || !nav.contains(btn)) return;
            var page = parseInt(btn.getAttribute('data-page'), 10);
            if (!page || page === cur) return;
            showPage(page);
            var top = list.getBoundingClientRect().top + window.pageYOffset - 20;
            window.scrollTo({ top: top, behavior: 'smooth' });
        });
        showPage(1);
    })();

    /* ── 搜索浮层 ─────────────────────────────────────────────────────── */
    var overlay = $('#search-overlay');
    var searchInput = $('#search-input');
    var resultsBox = $('#search-results');
    var searchOpen = $('#search-open');
    var searchClose = $('#search-close');

    var searchIndex = null;
    var searchLoading = false;
    var searchTimer = null;
    var activeIndex = -1;
    var currentResults = [];

    function isOverlayOpen() {
        return overlay && overlay.classList.contains('open');
    }

    function escapeHtml(text) {
        return String(text == null ? '' : text).replace(/[&<>"']/g, function (ch) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
        });
    }

    function escapeRegExp(text) {
        return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    }

    function highlight(text, terms) {
        var safe = escapeHtml(text);
        if (!terms.length) return safe;
        var re = new RegExp('(' + terms.map(escapeRegExp).join('|') + ')', 'gi');
        return safe.replace(re, '<mark>$1</mark>');
    }

    function setHint(text) {
        resultsBox.innerHTML = '<p class="search-hint">' + escapeHtml(text) + '</p>';
    }

    function loadSearchIndex() {
        if (searchIndex || searchLoading) return;
        searchLoading = true;
        fetch('/api/search.json')
            .then(function (res) {
                if (!res.ok) throw new Error('bad status');
                return res.json();
            })
            .then(function (data) {
                searchIndex = Array.isArray(data) ? data : [];
                searchLoading = false;
                if (searchInput.value.trim()) runSearch();
            })
            .catch(function () {
                searchLoading = false;
                searchIndex = [];
                setHint('搜索索引加载失败，请稍后再试。');
            });
    }

    function openSearch() {
        if (!overlay) return;
        overlay.classList.add('open');
        overlay.setAttribute('aria-hidden', 'false');
        doc.body.style.overflow = 'hidden';
        searchInput.value = '';
        currentResults = [];
        activeIndex = -1;
        setHint('输入关键词，搜索全部文章的标题、标签与正文');
        loadSearchIndex();
        setTimeout(function () { searchInput.focus(); }, 60);
    }

    function closeSearch() {
        if (!overlay) return;
        overlay.classList.remove('open');
        overlay.setAttribute('aria-hidden', 'true');
        doc.body.style.overflow = '';
    }

    function updateActiveResult() {
        var nodes = $$('.search-result', resultsBox);
        nodes.forEach(function (node, i) {
            node.classList.toggle('active', i === activeIndex);
            if (i === activeIndex && node.scrollIntoView) {
                node.scrollIntoView({ block: 'nearest' });
            }
        });
    }

    function runSearch() {
        var raw = searchInput.value.trim();
        if (!raw) {
            currentResults = [];
            activeIndex = -1;
            setHint('输入关键词，搜索全部文章的标题、标签与正文');
            return;
        }
        if (!searchIndex) {
            setHint(searchLoading ? '正在加载搜索索引…' : '搜索索引尚未就绪');
            return;
        }

        var terms = raw.toLowerCase().split(/\s+/).filter(function (t) { return t.length > 0; });
        var scored = [];

        searchIndex.forEach(function (entry) {
            var title = String(entry.title || '');
            var tags = Array.isArray(entry.tags) ? entry.tags.join(' ') : String(entry.tags || '');
            var content = String(entry.content || '');
            var haystack = (title + ' ' + tags + ' ' + content).toLowerCase();

            var matchedAll = terms.every(function (t) { return haystack.indexOf(t) !== -1; });
            if (!matchedAll) return;

            var score = 0;
            terms.forEach(function (t) {
                var lowerTitle = title.toLowerCase();
                var lowerTags = tags.toLowerCase();
                if (lowerTitle.indexOf(t) !== -1) score += 12;
                if (lowerTags.indexOf(t) !== -1) score += 5;
                score += 1;
            });
            scored.push({ entry: entry, score: score });
        });

        scored.sort(function (a, b) { return b.score - a.score; });
        currentResults = scored.slice(0, 20).map(function (item) { return item.entry; });
        activeIndex = currentResults.length ? 0 : -1;

        if (!currentResults.length) {
            setHint('没有找到与「' + raw + '」相关的文章');
            return;
        }

        var html = currentResults.map(function (entry, i) {
            var title = String(entry.title || '未命名');
            var content = String(entry.content || '');
            var lower = content.toLowerCase();
            var firstPos = -1;
            terms.forEach(function (t) {
                var pos = lower.indexOf(t);
                if (pos !== -1 && (firstPos === -1 || pos < firstPos)) firstPos = pos;
            });
            var excerpt = content;
            if (firstPos > 50) {
                excerpt = '…' + content.slice(firstPos - 36);
            }
            excerpt = excerpt.slice(0, 150);

            var meta = [];
            if (entry.date) meta.push('<span>' + escapeHtml(entry.date) + '</span>');
            if (Array.isArray(entry.tags) && entry.tags.length) {
                meta.push('<span>' + escapeHtml(entry.tags.slice(0, 3).join(' · ')) + '</span>');
            }

            return '<a class="search-result' + (i === activeIndex ? ' active' : '') + '" role="option" href="' + escapeHtml(entry.link || '#') + '">' +
                '<span class="search-result-title">' + highlight(title, terms) + '</span>' +
                '<span class="search-result-meta">' + meta.join('') + '</span>' +
                '<span class="search-result-excerpt">' + highlight(excerpt, terms) + '</span>' +
                '</a>';
        }).join('');

        resultsBox.innerHTML = html;
    }

    if (overlay && searchInput && resultsBox) {
        if (searchOpen) searchOpen.addEventListener('click', openSearch);
        if (searchClose) searchClose.addEventListener('click', closeSearch);

        overlay.addEventListener('click', function (e) {
            if (e.target === overlay) closeSearch();
        });

        searchInput.addEventListener('input', function () {
            if (searchTimer) clearTimeout(searchTimer);
            searchTimer = setTimeout(runSearch, 120);
        });

        searchInput.addEventListener('keydown', function (e) {
            if (e.key === 'ArrowDown') {
                if (!currentResults.length) return;
                e.preventDefault();
                activeIndex = (activeIndex + 1) % currentResults.length;
                updateActiveResult();
            } else if (e.key === 'ArrowUp') {
                if (!currentResults.length) return;
                e.preventDefault();
                activeIndex = (activeIndex - 1 + currentResults.length) % currentResults.length;
                updateActiveResult();
            } else if (e.key === 'Enter') {
                var target = currentResults[activeIndex];
                if (target && target.link) {
                    e.preventDefault();
                    location.href = target.link;
                }
            }
        });

        doc.addEventListener('keydown', function (e) {
            if (e.key === 'Escape' && isOverlayOpen()) {
                closeSearch();
                return;
            }
            if (e.key === '/' && !isOverlayOpen()) {
                var el = e.target;
                var tag = el && el.tagName ? el.tagName.toLowerCase() : '';
                if (tag === 'input' || tag === 'textarea' || tag === 'select' || (el && el.isContentEditable)) return;
                e.preventDefault();
                openSearch();
            }
        });
    }

    /* ── 阅读模式（仅文章详情页） ──────────────────────────────────────── */
    (function initReadingMode() {
        var btn = $('#reading-mode-toggle');
        var exitBtn = $('#reading-exit');
        if (!btn) return;

        function setReadingMode(on) {
            root.classList.toggle('reading-mode', on);
            doc.body.classList.toggle('reading-mode', on);
            btn.setAttribute('aria-pressed', on ? 'true' : 'false');
            btn.setAttribute('title', on ? '退出阅读模式' : '进入阅读模式');
            btn.setAttribute('aria-label', on ? '退出阅读模式' : '进入阅读模式');
            if (on) {
                window.scrollTo({ top: 0, behavior: 'smooth' });
                if (exitBtn) exitBtn.focus({ preventScroll: true });
            } else {
                btn.focus({ preventScroll: true });
            }
        }

        btn.addEventListener('click', function () { setReadingMode(true); });
        if (exitBtn) exitBtn.addEventListener('click', function () { setReadingMode(false); });
        doc.addEventListener('keydown', function (e) {
            if (e.key === 'Escape' && doc.body.classList.contains('reading-mode') && !isOverlayOpen()) {
                setReadingMode(false);
            }
        });
    })();

    /* ── 背景粒子：跟随鼠标的轻量粒子层 ───────────────────────────────── */
    (function initParticles() {
        var canvas = $('#particle-canvas');
        if (!canvas || !canvas.getContext) return;
        if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

        var ctx = canvas.getContext('2d');
        var width = 0, height = 0;
        var particles = [];
        var trails = [];
        var mouse = { x: -9999, y: -9999, active: false };
        var dot = { r: 194, g: 200, b: 208 };
        var lastTime = 0;

        function readParticleColor() {
            var val = getComputedStyle(root).getPropertyValue('--particle-color').trim();
            var m = val.match(/^#([\da-f]{2})([\da-f]{2})([\da-f]{2})$/i);
            if (m) {
                dot = {
                    r: parseInt(m[1], 16),
                    g: parseInt(m[2], 16),
                    b: parseInt(m[3], 16)
                };
            }
        }
        readParticleColor();
        if (window.MutationObserver) {
            new MutationObserver(readParticleColor).observe(root, {
                attributes: true,
                attributeFilter: ['data-theme']
            });
        }

        function rgba(alpha) {
            return 'rgba(' + dot.r + ',' + dot.g + ',' + dot.b + ',' + alpha + ')';
        }

        function resize() {
            var dpr = Math.min(window.devicePixelRatio || 1, 2);
            width = window.innerWidth;
            height = window.innerHeight;
            canvas.width = Math.round(width * dpr);
            canvas.height = Math.round(height * dpr);
            canvas.style.width = width + 'px';
            canvas.style.height = height + 'px';
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

            var count = Math.max(18, Math.min(65, Math.floor(width * height / 22000)));
            particles = [];
            for (var i = 0; i < count; i++) {
                particles.push({
                    x: Math.random() * width,
                    y: Math.random() * height,
                    vx: (Math.random() - 0.5) * 0.35,
                    vy: (Math.random() - 0.5) * 0.35,
                    r: 1.1 + Math.random() * 1.8,
                    a: 0.18 + Math.random() * 0.32
                });
            }
        }
        resize();
        window.addEventListener('resize', resize);

        window.addEventListener('mousemove', function (e) {
            mouse.x = e.clientX;
            mouse.y = e.clientY;
            mouse.active = true;
            if (trails.length < 45 && Math.random() < 0.55) {
                trails.push({
                    x: e.clientX + (Math.random() - 0.5) * 8,
                    y: e.clientY + (Math.random() - 0.5) * 8,
                    vx: (Math.random() - 0.5) * 0.5,
                    vy: (Math.random() - 0.5) * 0.5,
                    r: 1 + Math.random() * 2,
                    life: 1
                });
            }
        }, { passive: true });
        doc.addEventListener('mouseleave', function () { mouse.active = false; });

        function tick(now) {
            window.requestAnimationFrame(tick);
            if (doc.hidden) { lastTime = now; return; }
            var step = lastTime ? Math.min((now - lastTime) / 16.67, 2.5) : 1;
            lastTime = now;
            ctx.clearRect(0, 0, width, height);

            for (var i = 0; i < particles.length; i++) {
                var p = particles[i];
                if (mouse.active) {
                    var dx = mouse.x - p.x;
                    var dy = mouse.y - p.y;
                    var dist = Math.sqrt(dx * dx + dy * dy) || 1;
                    if (dist < 180) {
                        var force = (1 - dist / 180) * 0.045 * step;
                        if (dist < 36) force = -force * 0.7; // 近距离轻推，避免聚成一团
                        p.vx += (dx / dist) * force;
                        p.vy += (dy / dist) * force;
                    }
                }
                p.vx *= 0.985;
                p.vy *= 0.985;
                if (Math.abs(p.vx) < 0.06) p.vx += (Math.random() - 0.5) * 0.04;
                if (Math.abs(p.vy) < 0.06) p.vy += (Math.random() - 0.5) * 0.04;
                p.x += p.vx * step;
                p.y += p.vy * step;
                if (p.x < -10) p.x = width + 10;
                if (p.x > width + 10) p.x = -10;
                if (p.y < -10) p.y = height + 10;
                if (p.y > height + 10) p.y = -10;

                ctx.beginPath();
                ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
                ctx.fillStyle = rgba(p.a);
                ctx.fill();
            }

            for (var j = trails.length - 1; j >= 0; j--) {
                var t = trails[j];
                t.x += t.vx * step;
                t.y += t.vy * step;
                t.life -= 0.025 * step;
                if (t.life <= 0) { trails.splice(j, 1); continue; }
                ctx.beginPath();
                ctx.arc(t.x, t.y, t.r * t.life, 0, Math.PI * 2);
                ctx.fillStyle = rgba(t.life * 0.45);
                ctx.fill();
            }
        }
        window.requestAnimationFrame(tick);
    })();
})();
