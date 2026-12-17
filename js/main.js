// 김상욱 포트폴리오 — 공통 스크립트
// 하는 일은 네 가지다: 휴대폰 메뉴 열고 닫기, 프로젝트 썸네일 미리보기 영상,
// 상세 쪽 읽기 진행 막대와 목차 돕기, 맨 아래 연도.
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

  // 2) 프로젝트 썸네일 미리보기 영상
  // 카드에 data-preview="영상 경로" 가 있을 때만 움직인다. 없으면 그냥 썸네일 카드다.
  // 마우스를 올리거나 키보드로 카드에 들어와서 0.8초 머물면 재생하고, 떠나면 멈추고 썸네일로 돌아간다.
  // 화면 전체에서 한 번에 한 카드만 재생한다. 다른 카드가 재생을 시작하면 앞 카드는 멈춘다
  // (키보드로 한 카드에 들어가 있는 채로 마우스를 다른 카드에 올려도 둘이 함께 나오지 않는다) (2026-12-10)
  var canHover = window.matchMedia && window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  var lessMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  // css 의 마우스 올림 모양과 같은 조건이다(2026-12-16 — 예전에는 여기만 hover: hover 였다).
  // 손가락으로 누르는 기기에는 "올리기"가 없고, 움직임을 줄이라는 설정이면 틀지 않는다
  if (canHover && !lessMotion) {
    var WAIT_MS = 800; // 이만큼 머물러야 재생한다. 스크롤하다 스친 카드는 틀지 않는다
    var stopPlaying = null; // 지금 재생 중인 카드를 멈추는 함수

    Array.prototype.forEach.call(document.querySelectorAll(".pcard"), function (card) {
      var src = card.getAttribute("data-preview");
      var media = card.querySelector(".pcard__media");
      if (!src || !media) return;
      var video = null;
      var timer = 0;
      var active = false; // 재생을 시작했는가(영상을 받아 오는 중도 포함)
      var hovered = false;
      var focused = false;

      function play() {
        timer = 0;
        if (!hovered && !focused) return;
        if (stopPlaying && stopPlaying !== stop) stopPlaying();
        stopPlaying = stop;
        active = true;
        if (!video) {
          // 처음 재생할 때에만 영상을 만든다 — 0.8초를 머물지 않은 방문자는 영상을 내려받지 않는다
          video = document.createElement("video");
          video.muted = true;
          video.loop = true;
          video.playsInline = true;
          video.preload = "none";
          video.setAttribute("aria-hidden", "true");
          video.tabIndex = -1;
          video.src = src;
          // 실제로 화면이 나오기 시작한 뒤에 보여 준다(검은 화면이 먼저 번쩍이지 않게)
          video.addEventListener("playing", function () {
            if (active) card.classList.add("is-previewing");
          });
          video.addEventListener("error", function () {
            card.classList.remove("is-previewing");
          });
          media.appendChild(video);
        }
        try { video.currentTime = 0; } catch (e) {}
        var p = video.play();
        // 재생이 시작되기 전에 마우스를 떼면 브라우저가 재생을 취소하며 오류를 낸다 — 무시해도 되는 오류다
        if (p && p.catch) p.catch(function () {});
      }

      function stop() {
        clearTimeout(timer);
        timer = 0;
        active = false;
        if (stopPlaying === stop) stopPlaying = null;
        card.classList.remove("is-previewing");
        // 멈춘 장면 그대로 옅어지게 둔다. 여기서 되감으면 '보던 장면 → 첫 장면 → 썸네일'로 한 번 튀었다. 되감기는 다시 틀 때 play() 가 한다 (2026-12-16 애플 리뷰 E17)
        if (video) video.pause();
      }

      // 마우스나 키보드 중 하나라도 카드에 있으면 0.8초 뒤 재생, 둘 다 떠나면 멈춘다
      function update() {
        if (hovered || focused) {
          if (!active && !timer) timer = setTimeout(play, WAIT_MS);
        } else {
          stop();
        }
      }

      card.addEventListener("mouseenter", function () { hovered = true; update(); });
      card.addEventListener("mouseleave", function () { hovered = false; update(); });
      card.addEventListener("focusin", function (e) {
        // 키보드로 들어온 포커스만 센다. 마우스로 '플레이 영상 ↗'을 눌러도 링크에 포커스가 남는데,
        // 그것까지 세면 마우스를 치운 뒤에도 영상이 계속 나온다
        focused = isKeyboardFocus(e.target);
        update();
      });
      card.addEventListener("focusout", function (e) {
        // 같은 카드 안에서 제목 → '플레이 영상 ↗' 으로 옮길 때는 멈추지 않는다(영상이 처음부터 다시 시작하지 않게)
        if (e.relatedTarget && card.contains(e.relatedTarget)) return;
        focused = false;
        update();
      });
      // 상세 쪽으로 갔다가 '뒤로'로 돌아오면 브라우저가 떠날 때 모습 그대로 쪽을 되살릴 수 있다 — 떠날 때 멈춰 둔다
      window.addEventListener("pagehide", function () {
        hovered = false;
        focused = false;
        stop();
      });
    });
  }

  function isKeyboardFocus(el) {
    try { return el.matches(":focus-visible"); } catch (e) { return false; } // :focus-visible 을 모르는 브라우저는 키보드 재생 없음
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

  // 4) 맨 아래 연도
  var year = document.querySelector("[data-year]");
  if (year) year.textContent = String(new Date().getFullYear());
})();
