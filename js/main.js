// 김상욱 포트폴리오 — 공통 스크립트
// 하는 일은 여덟 가지다: 휴대폰 메뉴 열고 닫기, 메인 프로젝트 타일 뒤 흐린 영상,
// 상세 쪽 읽기 진행 막대와 목차 돕기, 어두운 · 밝은 화면 전환, 장르 → 타일로 내려가기, 플레이 영상 창, 메인 ↔ 상세 사진 이어 주기, 맨 아래 연도.
// 이 파일이 없어도 사이트 내용은 전부 보인다.

(function () {
  "use strict";

  // iPhone Safari 는 터치를 듣는 코드가 하나라도 있어야 누르는 순간의 모양(css 의 :active)을 그린다. 하는 일은 없다 (2026-12-16 애플 리뷰 E21)
  document.addEventListener("touchstart", function () {}, { passive: true });

  // 1) 휴대폰 메뉴
  var toggle = document.querySelector(".nav__toggle");
  var links = document.querySelector(".nav__links");
  var setMenu = function (open) {
    links.classList.toggle("is-open", open);
    toggle.setAttribute("aria-expanded", open ? "true" : "false");
  };
  if (toggle && links) {
    toggle.addEventListener("click", function () { setMenu(!links.classList.contains("is-open")); });
    // 메뉴 안의 링크를 누르면 메뉴를 닫는다
    links.addEventListener("click", function (e) {
      if (e.target.tagName === "A") setMenu(false);
    });
    closeOnLeave(toggle, links, setMenu);
  }

  // 펼친 '메뉴' · '목차'에서 벗어나면 닫는다. 화면을 크게 덮고 스크롤해도 따라와서, 버튼 말고도 닫는 길이 있어야 한다.
  // 벗어남 = 그 버튼과 펼친 칸이 아닌 곳을 누르기(pointerdown) · 그리로 포커스가 가기(focusin) · Esc.
  // 포커스: 열어 둔 칸이 다음 포커스('← 참여한 프로젝트' 등)를 덮어 가렸다(E1). 버튼 쪽으로 거꾸로 나가는 길도 있어서 칸의 focusout 이 아니라 문서의 focusin 을 듣는다.
  // 누르기: click 이 아니라 pointerdown 이라 손가락으로 쪽을 밀기 시작할 때도 닫힌다(칸이 따라오지 않게).
  // 펼친 것은 자리를 차지하지 않아 닫혀도 쪽은 움직이지 않고, 누른 링크는 그대로 눌린다 (2026-12-16 애플 리뷰 E19)
  function closeOnLeave(btn, box, setOpen) {
    var isOpen = function () { return btn.getAttribute("aria-expanded") === "true"; };
    var leave = function (e) {
      if (isOpen() && !box.contains(e.target) && !btn.contains(e.target)) setOpen(false);
    };
    document.addEventListener("pointerdown", leave);
    document.addEventListener("focusin", leave);
    document.addEventListener("keydown", function (e) {
      if ((e.key === "Escape" || e.key === "Esc") && isOpen()) {
        setOpen(false);
        btn.focus();
      }
    });
  }

  // 2) 프로젝트 타일 뒤 흐린 영상 (2026-12-19 — 예전 '마우스를 올리면 썸네일 자리에서 재생'을 바꿨다)
  // 타일에 data-bg-video="영상 경로" 가 있을 때만 움직인다. 타일이 화면에 들어오면 재생하고, 벗어나면 멈춘다.
  // 영상은 처음 화면에 들어올 때 만든다 — 아래까지 내리지 않은 방문자는 영상을 내려받지 않는다.
  // 틀지 않는 때: '움직임 줄이기' 설정 · 데이터 절약 모드 · 화면 안을 알 수 없는 옛 브라우저. 그때는 흐린 그림만 남는다.
  // 휴대폰 저전력 모드처럼 브라우저가 자동 재생을 막아도 흐린 그림이 그대로라 빈 곳이 생기지 않는다
  var lessMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var saveData = navigator.connection && navigator.connection.saveData;
  var tiles = document.querySelectorAll(".tile[data-bg-video]");
  if (tiles.length && !lessMotion && !saveData && "IntersectionObserver" in window) {
    var ICON_PAUSE = '<svg viewBox="0 0 14 14" aria-hidden="true"><rect x="2" y="1" width="3.5" height="12" rx="1"/><rect x="8.5" y="1" width="3.5" height="12" rx="1"/></svg>';
    var ICON_PLAY = '<svg viewBox="0 0 14 14" aria-hidden="true"><path d="M3 1.5v11a.6.6 0 0 0 .9.5l9-5.5a.6.6 0 0 0 0-1l-9-5.5a.6.6 0 0 0-.9.5z"/></svg>';

    var setup = function (tile) {
      var bg = tile.querySelector(".tile__bg");
      if (!bg) return null;
      var name = (tile.querySelector(".tile__title") || {}).textContent || "";
      var state = { video: null, inView: false, userPaused: false, btn: null };

      var video = document.createElement("video");
      video.muted = true;
      video.defaultMuted = true; // iPhone 은 속성으로도 소리 없음이어야 자동 재생한다
      video.setAttribute("muted", "");
      video.loop = true;
      video.playsInline = true;
      video.setAttribute("playsinline", "");
      video.preload = "none";
      video.setAttribute("aria-hidden", "true");
      video.tabIndex = -1;
      video.disablePictureInPicture = true;
      video.src = tile.getAttribute("data-bg-video");
      // 실제로 화면이 나오기 시작한 뒤에 보여 준다(검은 화면이 먼저 번쩍이지 않게). 멈춤 버튼도 이때 처음 만든다
      video.addEventListener("playing", function () {
        tile.classList.add("is-playing");
        if (!state.btn) makeButton();
      });
      video.addEventListener("error", function () { tile.classList.remove("is-playing"); });
      bg.appendChild(video);
      state.video = video;

      // 멈춤 · 재생 버튼 — 움직이는 배경을 보는 사람이 멈출 수 있어야 한다(WCAG 2.2.2). 누른 타일만 멈춘다
      function makeButton() {
        var btn = document.createElement("button");
        btn.type = "button";
        btn.className = "tile__pause";
        btn.addEventListener("click", function () {
          state.userPaused = !state.userPaused;
          if (state.userPaused) video.pause(); else play();
          label();
        });
        tile.appendChild(btn);
        state.btn = btn;
        label();
      }
      function label() {
        if (!state.btn) return;
        state.btn.innerHTML = state.userPaused ? ICON_PLAY : ICON_PAUSE;
        state.btn.setAttribute("aria-label", name + " 배경 영상 " + (state.userPaused ? "재생" : "멈추기"));
      }
      function play() {
        var p = video.play();
        // 자동 재생이 막히거나, 재생 전에 화면 밖으로 나가 멈추면 오류가 난다 — 흐린 그림이 남으니 무시해도 된다
        if (p && p.catch) p.catch(function () {});
      }
      state.update = function () {
        if (state.inView && !state.userPaused) play(); else video.pause();
      };
      return state;
    };

    var states = [];
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        var i = Array.prototype.indexOf.call(tiles, en.target);
        if (!states[i]) {
          if (!en.isIntersecting) return; // 아직 한 번도 들어오지 않은 타일은 만들지 않는다
          states[i] = setup(en.target);
          if (!states[i]) return;
        }
        states[i].inView = en.isIntersecting;
        states[i].update();
      });
    }, { rootMargin: "120px 0px" });
    Array.prototype.forEach.call(tiles, function (t) { io.observe(t); });

    // 다른 탭으로 가면 멈추고, 돌아오면 보이던 타일만 다시 튼다
    document.addEventListener("visibilitychange", function () {
      states.forEach(function (s) {
        if (!s) return;
        if (document.hidden) s.video.pause(); else s.update();
      });
    });
  }

  // 3) 상세 쪽: 읽기 진행 막대 · 좁은 화면 '목차' 버튼 · 지금 읽는 자리 (2026-12-10)
  // 맨 위 목차(main 안의 nav.toc)가 있는 쪽에서만 움직인다. 목차 링크는 보통 링크(#id)라서 이 부분이 없어도 목차는 그대로 쓸 수 있다.
  // 이동은 브라우저가 한다(부드러운 스크롤은 2026-12-15 에 뺐다 — 누르면 바로 그 자리로 간다). 여기서는 스크롤을 움직이지 않는다
  var pageToc = document.querySelector("main nav.toc");
  var header = document.querySelector(".nav");
  var headerInner = header && header.querySelector(".nav__inner");
  if (pageToc && headerInner) {
    // 3-1) 읽기 진행 막대 — 쪽 맨 위에서 0, 글이 끝나는 곳(.case-layout 아래 끝, '다른 프로젝트' 앞)에서 1. 화면 읽기 프로그램에는 알리지 않는다.
    // 예전에는 쪽 맨 끝이 1 이라 마지막 글을 다 읽어도 92~95% 에 머물렀다 (2026-12-16 애플 리뷰 E23)
    var readEnd = pageToc.closest ? pageToc.closest(".case-layout") : null;
    var readbar = document.createElement("div");
    readbar.className = "readbar";
    readbar.setAttribute("aria-hidden", "true");
    var readFill = document.createElement("span");
    readbar.appendChild(readFill);
    header.appendChild(readbar);

    // 3-2) 좁은 화면 '목차' 버튼과 펼침 목차 — 맨 위 목차의 글을 그대로 본뜬다(목차를 고치면 함께 바뀐다)
    var tocPanel = document.createElement("nav");
    tocPanel.className = "toc toc--panel";
    tocPanel.id = "toc-panel";
    tocPanel.setAttribute("aria-label", "목차 바로 가기");
    tocPanel.innerHTML = pageToc.innerHTML;
    tocPanel.hidden = true;
    var tocBtn = document.createElement("button");
    tocBtn.type = "button";
    tocBtn.className = "toc-btn";
    tocBtn.textContent = "목차";
    tocBtn.setAttribute("aria-expanded", "false");
    tocBtn.setAttribute("aria-controls", "toc-panel");
    headerInner.insertBefore(tocBtn, headerInner.querySelector(".nav__toggle"));
    // 칸은 버튼 바로 뒤에 둔다. 메뉴 줄 맨 끝에 붙였을 때는 '목차'를 열고 Tab 을 누르면 메뉴 링크(Work · About · Contact)를
    // 먼저 지났다. 칸의 자리는 그대로 메뉴 줄(.nav) 기준이라 보이는 곳은 같다 (2026-12-15 애플 리뷰 E1)
    headerInner.insertBefore(tocPanel, tocBtn.nextSibling);

    var setPanel = function (open) {
      tocPanel.hidden = !open;
      tocBtn.setAttribute("aria-expanded", open ? "true" : "false");
    };
    tocBtn.addEventListener("click", function () {
      var open = tocPanel.hidden;
      // 메뉴와 목차는 한 번에 하나만 펼친다
      if (open && links && toggle) setMenu(false);
      setPanel(open);
    });
    if (toggle) toggle.addEventListener("click", function () { setPanel(false); });
    // 줄을 누르면 그 자리로 가며 닫는다
    tocPanel.addEventListener("click", function (e) {
      if (e.target.closest && e.target.closest("a")) setPanel(false);
    });
    closeOnLeave(tocBtn, tocPanel, setPanel); // 바깥 누르기 · 포커스가 나가기 · Esc — 메뉴와 같다(1번)
    // 넓은 화면으로 바뀌면(버튼이 사라지면) 닫아 둔다
    var wideMQ = window.matchMedia ? window.matchMedia("(min-width: 901px)") : null;
    var closeIfWide = function () { if (wideMQ && wideMQ.matches) setPanel(false); };
    if (wideMQ && wideMQ.addEventListener) wideMQ.addEventListener("change", closeIfWide);
    else if (wideMQ && wideMQ.addListener) wideMQ.addListener(closeIfWide);

    // 3-3) 지금 읽는 자리 — 화면 위에서 30%(120 ~ 244px) 줄을 지난 마지막 구역 · 사례를 표시한다.
    // 244 = 84 + 160: 목차를 누르면 그 자리 윗선이 84px 에 서는데, 바로 다음 자리가 그 줄 위로 올라와 있으면 누른 줄 대신 다음 줄이 표시된다.
    // 가장 가까운 두 자리는 Märchen '핵심 구현' → 사례 1(224px)이라, 키 큰 창(1300px 등)에서 30% 를 그대로 쓰면 사례 1 이 표시됐다 (2026-12-10).
    // 쪽 맨 끝까지 내리면 마지막 줄을 표시한다(마지막 구역은 짧아서 그 줄까지 올라오지 못한다).
    // 표시는 왼쪽 목차와 펼침 목차 두 곳에 같이 한다. 포커스는 옮기지 않는다
    var spyItems = [];
    Array.prototype.forEach.call(pageToc.querySelectorAll(".toc__list a[href^='#']"), function (a) {
      var target = document.getElementById(a.getAttribute("href").slice(1));
      if (!target) return;
      var parentLi = a.parentNode.parentNode.closest ? a.parentNode.parentNode.closest("li") : null;
      var parentLink = parentLi ? parentLi.querySelector("a") : null;
      spyItems.push({ href: a.getAttribute("href"), target: target, parent: parentLink ? parentLink.getAttribute("href") : null });
    });
    var spyNavs = [pageToc, tocPanel];
    spyNavs.forEach(function (n) { n.classList.add("toc--spy"); });
    var hereKey = "";
    var markHere = function () {
      var line = Math.min(244, Math.max(120, window.innerHeight * 0.3));
      var doc = document.documentElement;
      var atEnd = window.innerHeight + window.pageYOffset >= doc.scrollHeight - 2;
      var last = spyItems[spyItems.length - 1];
      // 먼저 구역을 고르고, 그 구역 안의 사례를 고른다(구역이 바뀌면 앞 구역의 사례 표시는 남지 않는다)
      var chapterItem = null, caseItem = null, i, it;
      var passed = function (x) { return x.target.getBoundingClientRect().top <= line; };
      if (atEnd && last) {
        caseItem = last.parent ? last : null;
        for (i = 0; i < spyItems.length; i++) {
          it = spyItems[i];
          if (!it.parent && it.href === (last.parent || last.href)) chapterItem = it;
        }
      } else {
        for (i = 0; i < spyItems.length; i++) {
          it = spyItems[i];
          if (!it.parent && passed(it)) chapterItem = it;
        }
        for (i = 0; i < spyItems.length; i++) {
          it = spyItems[i];
          if (chapterItem && it.parent === chapterItem.href && passed(it)) caseItem = it;
        }
      }
      var deep = caseItem || chapterItem;
      var chapter = chapterItem ? chapterItem.href : "";
      var key = (deep ? deep.href : "") + "|" + chapter;
      if (key === hereKey) return;
      hereKey = key;
      spyNavs.forEach(function (n) {
        Array.prototype.forEach.call(n.querySelectorAll(".toc__list a[href^='#']"), function (a) {
          var href = a.getAttribute("href");
          var li = a.parentNode;
          var isDeep = deep && href === deep.href;
          if (isDeep) a.setAttribute("aria-current", "location");
          else a.removeAttribute("aria-current");
          li.classList.toggle("is-here", !!isDeep || href === chapter);
        });
      });
      // 왼쪽 목차가 칸보다 길 때(낮은 창 · 브라우저 글꼴을 키웠을 때)만, 표시한 줄이 칸 안에 보이게 목차 칸을 옮긴다.
      // scrollIntoView 는 쪽까지 움직일 수 있어 쓰지 않는다 (2026-12-16 애플 리뷰 E14)
      var hereLink = pageToc.querySelector("a[aria-current]");
      if (hereLink && pageToc.scrollHeight > pageToc.clientHeight + 1) {
        var a = hereLink.getBoundingClientRect(), box = pageToc.getBoundingClientRect();
        if (a.top < box.top + 12) pageToc.scrollTop -= box.top + 12 - a.top;
        else if (a.bottom > box.bottom - 12) pageToc.scrollTop += a.bottom - box.bottom + 12;
      }
    };

    // 스크롤할 때마다 화면을 한 번 그릴 때 한 번만 계산한다
    var readTicking = false;
    var readUpdate = function () {
      readTicking = false;
      var doc = document.documentElement;
      var end = readEnd ? readEnd.getBoundingClientRect().bottom + window.pageYOffset : doc.scrollHeight;
      var max = end - window.innerHeight;
      var p = max > 0 ? Math.min(1, Math.max(0, window.pageYOffset / max)) : 1;
      readFill.style.transform = "scaleX(" + p.toFixed(4) + ")";
      markHere();
    };
    var readSchedule = function () {
      if (!readTicking) { readTicking = true; window.requestAnimationFrame(readUpdate); }
    };
    window.addEventListener("scroll", readSchedule, { passive: true });
    window.addEventListener("resize", readSchedule);
    window.addEventListener("load", readSchedule); // 그림 · 글꼴이 늦게 들어와 쪽 길이가 바뀔 때
    readUpdate();
  }

  // 5) 어두운 · 밝은 화면 전환 (2026-12-19 — 버튼은 모든 쪽 메뉴 줄 오른쪽 끝에 있다)
  // 처음은 밝은 화면이다(2026-12-19 상욱 요청 — 처음엔 어두운 화면이 기본이었다). 고른 것은 이 브라우저에 기억해 두고(localStorage 'ksw-theme' = light | dark),
  // 다음에 어느 쪽을 열든 그 쪽 <head> 의 짧은 스크립트가 그림을 그리기 전에 먼저 칠한다(한 번 번쩍이지 않게).
  // 바뀔 때 움직임은 없다 — 색만 바로 바뀐다. 고른 것은 쪽을 옮겨도 이어진다
  var themeBtn = document.querySelector(".theme-btn");
  if (themeBtn) {
    var root = document.documentElement;
    var metaTheme = document.querySelector('meta[name="theme-color"]');
    var ICON_SUN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4.5"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>';
    var ICON_MOON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11z"/></svg>';
    var paintThemeBtn = function () {
      var light = root.getAttribute("data-theme") === "light";
      // 버튼 그림은 '누르면 갈 화면'이다: 어두운 화면에서는 해, 밝은 화면에서는 달
      themeBtn.innerHTML = light ? ICON_MOON : ICON_SUN;
      var label = light ? "어두운 화면으로 보기" : "밝은 화면으로 보기";
      themeBtn.setAttribute("aria-label", label);
      themeBtn.title = label;
      if (metaTheme) metaTheme.setAttribute("content", light ? "#f5f5f7" : "#050508");
    };
    themeBtn.addEventListener("click", function () {
      var light = root.getAttribute("data-theme") !== "light";
      // 바꾸는 순간에는 버튼 · 메뉴의 색 바뀜(0.2초)을 끈다 — 몇 곳만 늦게 바뀌어 두 화면이 섞여 보이지 않게. 두 번 그린 뒤 되돌린다
      root.classList.add("theme-switching");
      if (light) root.setAttribute("data-theme", "light");
      else root.removeAttribute("data-theme");
      window.requestAnimationFrame(function () {
        window.requestAnimationFrame(function () { root.classList.remove("theme-switching"); });
      });
      try { localStorage.setItem("ksw-theme", light ? "light" : "dark"); } catch (e) {} // 기억을 막아 둔 브라우저는 이번 방문에만 바뀐다
      paintThemeBtn();
    });
    paintThemeBtn();
    themeBtn.hidden = false;
  }

  // 6) 메인 첫 화면 연도 세 줄의 장르를 누르면 아래 그 게임 타일로, '프로젝트 보기 ↓'를 누르면 첫 타일(#work)로 부드럽게 내려간다 (2026-12-19 상욱 요청)
  // 사이트 전체의 부드러운 스크롤은 2026-12-15 에 뺐다(애플 리뷰 E4 — Tab 으로 옮길 때도 미끄러졌다). 여기는 이 네 링크를 누를 때만 미끄러진다.
  // '움직임 줄이기' 설정이면 바로 그 자리로 간다. 스크립트가 없어도 보통 #주소 링크라 바로 그 자리로 간다.
  // Ctrl · Shift 등을 누른 채 누르면(새 탭 · 새 창) 브라우저에 맡긴다
  Array.prototype.forEach.call(document.querySelectorAll('.hero .years a[href^="#"], .hero__cta a[href^="#"]'), function (link) {
    link.addEventListener("click", function (e) {
      var target = document.getElementById(link.getAttribute("href").slice(1));
      if (!target || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      target.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
      if (window.history && window.history.pushState) window.history.pushState(null, "", "#" + target.id); // 주소에도 남겨 '뒤로'로 돌아올 수 있게
      // 키보드로 누른 사람의 다음 Tab 이 그 타일에서 이어지게 포커스를 옮긴다(화면은 움직이지 않게)
      target.setAttribute("tabindex", "-1");
      try { target.focus({ preventScroll: true }); } catch (err) {}
    });
  });

  // 7) 플레이 영상을 쪽 안의 창으로 연다 (2026-12-19 상욱 요청 — 예전에는 YouTube 로 바로 넘어갔다)
  // data-video="게임 이름" 이 붙은 YouTube 링크(메인 타일 '영상 보기', 상세 쪽 'YouTube에서 플레이 영상 보기')만 맡는다.
  // - 누를 때에만 YouTube 플레이어를 불러온다(쿠키 없는 주소 youtube-nocookie.com). 닫으면 플레이어를 지워 소리도 멈춘다
  // - 닫기: X 버튼 · Esc · 창 바깥 누르기. 열려 있는 동안 키보드는 창 안에만 머물고(<dialog> 기본), 닫으면 누른 링크로 돌아간다
  // - 창 안에 'YouTube에서 보기 ↗' 링크를 둔다. 스크립트가 없거나 Ctrl · Shift · 가운데 단추로 누르면 예전처럼 YouTube 새 탭이다
  // - 움직임 없이 바로 열고 닫는다. 열려 있는 동안 뒤 쪽은 스크롤되지 않는다
  var videoLinks = document.querySelectorAll("a[data-video]");
  var canDialog = typeof HTMLDialogElement === "function";
  if (videoLinks.length && canDialog) {
    var youtubeId = function (href) {
      var m = href.match(/youtu\.be\/([\w-]{6,})/) || href.match(/[?&]v=([\w-]{6,})/) || href.match(/\/embed\/([\w-]{6,})/);
      return m ? m[1] : null;
    };
    var dlg = document.createElement("dialog");
    dlg.className = "video-dialog";
    dlg.setAttribute("aria-labelledby", "video-dialog-title");
    dlg.innerHTML =
      '<div class="video-dialog__box">' +
        '<div class="video-dialog__head">' +
          '<h2 class="video-dialog__title" id="video-dialog-title"></h2>' +
          '<button class="video-dialog__close" type="button" aria-label="영상 닫기">' +
            '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>' +
          '</button>' +
        '</div>' +
        '<div class="video-dialog__frame"></div>' +
        '<p class="video-dialog__foot"><a class="video-dialog__yt" target="_blank" rel="noopener"><span>YouTube에서 보기 <span aria-hidden="true">↗</span></span><span class="sr-only">(새 탭)</span></a></p>' +
      '</div>';
    document.body.appendChild(dlg);
    var dlgTitle = dlg.querySelector(".video-dialog__title");
    var dlgFrame = dlg.querySelector(".video-dialog__frame");
    var dlgYt = dlg.querySelector(".video-dialog__yt");
    var opener = null;
    var root2 = document.documentElement;

    var closeVideo = function () { if (dlg.open) dlg.close(); };
    dlg.querySelector(".video-dialog__close").addEventListener("click", closeVideo);
    // 창 바깥(어두운 막)을 누르면 닫는다 — 막을 누르면 눌린 것이 dialog 자신이다(안쪽 상자를 누르면 상자가 눌린다)
    dlg.addEventListener("click", function (e) { if (e.target === dlg) closeVideo(); });
    dlg.addEventListener("close", function () {
      dlgFrame.innerHTML = ""; // 플레이어를 지워 소리 · 내려받기를 멈춘다
      root2.classList.remove("video-open");
      root2.style.paddingRight = "";
      if (opener && opener.focus) { try { opener.focus({ preventScroll: true }); } catch (err) { opener.focus(); } }
      opener = null;
    });

    var ICON_PLAY_SMALL = '<svg class="btn__play" viewBox="0 0 12 12" aria-hidden="true"><path d="M3 1.6v8.8a.5.5 0 0 0 .76.43l7.1-4.4a.5.5 0 0 0 0-.86l-7.1-4.4A.5.5 0 0 0 3 1.6z"/></svg>';
    Array.prototype.forEach.call(videoLinks, function (link) {
      // 이제 이 쪽 안에서 트니, '다른 곳으로 간다'는 ↗ 를 재생 표시 ▶ 로, 화면 읽기 안내 '(새 탭)'을 바꾼다.
      // 스크립트가 없으면 HTML 그대로 ↗ · (새 탭) 이다 — 그때는 정말 새 탭으로 열린다
      var arrow = link.querySelector('[aria-hidden="true"]');
      if (arrow && arrow.textContent.trim() === "↗") arrow.innerHTML = ICON_PLAY_SMALL;
      var sr = link.querySelector(".sr-only");
      if (sr) sr.textContent = sr.textContent.replace("(새 탭)", "(이 쪽 창에서 재생)");
      link.addEventListener("click", function (e) {
        if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        var id = youtubeId(link.href);
        if (!id) return; // 모르는 주소면 예전처럼 새 탭
        e.preventDefault();
        opener = link;
        var name = link.getAttribute("data-video");
        dlgTitle.textContent = name + " 플레이 영상";
        dlgYt.href = link.href;
        var frame = document.createElement("iframe");
        frame.src = "https://www.youtube-nocookie.com/embed/" + id + "?autoplay=1&rel=0&playsinline=1";
        frame.title = name + " 플레이 영상 (YouTube)";
        frame.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
        frame.allowFullscreen = true;
        frame.referrerPolicy = "strict-origin-when-cross-origin";
        dlgFrame.appendChild(frame);
        // 뒤 쪽 스크롤을 막는다. 스크롤 막대가 사라지며 쪽이 옆으로 밀리지 않게 그 폭만큼 오른쪽을 채운다
        var bar = window.innerWidth - root2.clientWidth;
        if (bar > 0) root2.style.paddingRight = bar + "px";
        root2.classList.add("video-open");
        dlg.showModal();
      });
    });
  }

  // 8) 프로젝트 사진 이어 주기 화면 전환 — 메인 ↔ 프로젝트 상세 사이에서만 (2026-12-19, css '프로젝트 사진 이어 주기')
  // 쪽을 떠나기 직전(pageswap)에 어디로 가는지 보고, 메인 ↔ 상세가 아니면 전환을 건너뛴다(소개 쪽 · 상세 ↔ 상세는 예전처럼 바로).
  // 짝이 되는 그림이 화면 밖에 있으면 그 그림 잇기만 빼고 쪽만 바꾼다 — 화면 밖에서 그림이 날아 들어오지 않게
  window.addEventListener("pageswap", function (e) {
    if (!e.viewTransition) return;
    var to;
    try { to = new URL(e.activation.entry.url); } catch (err) { e.viewTransition.skipTransition(); return; }
    var here = new URL(window.location.href);
    var isHome = function (u) { return u.origin === here.origin && /\/(index\.html)?$/.test(u.pathname); };
    var project = function (u) { var m = u.origin === here.origin && u.pathname.match(/\/projects\/([\w-]+)\.html$/); return m ? m[1] : null; };
    var game = isHome(here) ? project(to) : (isHome(to) ? project(here) : null);
    if (!game) { e.viewTransition.skipTransition(); return; }
    var mine = isHome(here) ? document.querySelector("#" + game + " .tile__shot") : document.querySelector(".case-hero .frame");
    if (mine) {
      var r = mine.getBoundingClientRect();
      if (r.bottom <= 0 || r.top >= window.innerHeight) mine.style.viewTransitionName = "none";
    }
  });
  // 새 쪽 쪽에서도 같다: 막 열린 쪽에서 짝 그림이 화면 밖이면(예: 상세 쪽 '← 참여한 프로젝트'로 메인 #work 에 왔는데 그 게임 타일이 아래쪽일 때)
  // 그 그림 잇기를 빼고, 전환이 끝나면 되돌린다
  window.addEventListener("pagereveal", function (e) {
    if (!e.viewTransition) return;
    var off = [];
    Array.prototype.forEach.call(document.querySelectorAll(".tile__shot, .case-hero .frame"), function (el) {
      var r = el.getBoundingClientRect();
      if (r.bottom <= 0 || r.top >= window.innerHeight) { el.style.viewTransitionName = "none"; off.push(el); }
    });
    if (off.length && e.viewTransition.finished) {
      e.viewTransition.finished.then(function () { off.forEach(function (el) { el.style.viewTransitionName = ""; }); }, function () {});
    }
  });
  // bfcache 로 되살아난 쪽에는 위에서 붙인 'none' 이 남아 있을 수 있어 지운다
  window.addEventListener("pageshow", function () {
    Array.prototype.forEach.call(document.querySelectorAll(".tile__shot, .case-hero .frame"), function (el) { el.style.viewTransitionName = ""; });
  });

  // 4) 맨 아래 연도
  var year = document.querySelector("[data-year]");
  if (year) year.textContent = String(new Date().getFullYear());
})();
