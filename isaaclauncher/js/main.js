/* IsaacLauncher website. No libraries, no build step.
   Every block checks that its elements exist, so all pages share this file. */
(function () {
  "use strict";

  var REPO_API = "https://api.github.com/repos/Haltiru/IsaacLauncher";
  var RESET_HOUR_UTC = 10; // same value the launcher uses (DailyRunHelper.cs)

  function $(selector, root) { return (root || document).querySelector(selector); }
  function $$(selector, root) { return Array.prototype.slice.call((root || document).querySelectorAll(selector)); }

  /* ---- mobile menu ---- */
  var toggle = $(".menu-toggle");
  var menu = $(".menu");
  if (toggle && menu) {
    var setMenu = function (open) {
      menu.classList.toggle("open", open);
      toggle.setAttribute("aria-expanded", String(open));
    };
    toggle.addEventListener("click", function () { setMenu(!menu.classList.contains("open")); });
    menu.addEventListener("click", function (e) { if (e.target.closest("a")) setMenu(false); });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && menu.classList.contains("open")) { setMenu(false); toggle.focus(); }
    });
  }

  /* ---- latest release: version, size and which file the buttons download ----
     The page points at releases/latest/download/IsaacLauncher.zip, so downloading
     works even when this request fails. If the latest release also has the
     installer attached, the buttons and the install steps switch to it. */
  if ($("[data-version]") && window.fetch) {
    fetch(REPO_API + "/releases/latest", { headers: { Accept: "application/vnd.github+json" } })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (release) {
        var version = String(release.tag_name || "").replace(/^v/, "");
        if (!version) return;
        $$("[data-version]").forEach(function (el) { el.textContent = version; });
        var assets = release.assets || [];
        var find = function (test) { return assets.filter(function (a) { return test.test(a.name); })[0]; };
        var zip = find(/\.zip$/i);
        var setup = find(/^IsaacLauncher_Setup\.exe$/i);
        var file = setup || zip;
        if (!file) return;
        $$("[data-download]").forEach(function (a) { a.href = file.browser_download_url; });
        $$("[data-size]").forEach(function (el) { el.textContent = (file.size / 1048576).toFixed(1) + " MB"; });
        if (!setup) return;
        $$("[data-kind]").forEach(function (el) { el.textContent = "installer"; });
        if (zip) $$("[data-zip]").forEach(function (a) { a.href = zip.browser_download_url; });
        $$("[data-when]").forEach(function (el) { el.hidden = el.dataset.when !== "setup"; });
      })
      .catch(function () { /* keep the text written in the page */ });
  }

  /* ---- home page: blocks slide in the first time they are scrolled to ----
     Only what is still below the screen is hidden, so nothing flashes, and
     without JavaScript or with reduced motion everything is simply there. */
  if ("IntersectionObserver" in window && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    var wide = window.innerWidth > 800;
    var waiting = $$(".room .wrap > :not(.items):not(.daily):not(.install):not(.thanks), .items > li, .daily > div, .install > div, .thanks > div")
      .filter(function (b) { return b.getBoundingClientRect().top > window.innerHeight * 0.9; });
    var watcher = new IntersectionObserver(function (entries) {
      entries.filter(function (e) { return e.isIntersecting; }).forEach(function (e, i) {
        var block = e.target;
        watcher.unobserve(block);
        block.style.transitionDelay = (i * 90) + "ms";
        block.classList.add("in");
        setTimeout(function () { // give the block its own styles back
          block.classList.remove("pre", "in", "from-left", "from-right");
          block.style.transitionDelay = "";
        }, 700 + i * 90);
      });
    }, { rootMargin: "0px 0px -8% 0px" });
    waiting.forEach(function (block) {
      var columns = block.parentNode.matches(".daily, .install");
      block.classList.add("pre");
      if (wide && columns) block.classList.add(block.nextElementSibling ? "from-left" : "from-right");
      watcher.observe(block);
    });
  }

  /* ---- time until the next Daily Run reset ---- */
  var clock = $("[data-clock]");
  if (clock) {
    var parts = { h: $("[data-h]", clock), m: $("[data-m]", clock), s: $("[data-s]", clock) };
    var pad = function (n) { return (n < 10 ? "0" : "") + n; };
    var nextReset = function () {
      var now = new Date();
      var reset = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), RESET_HOUR_UTC);
      if (now.getTime() >= reset) reset += 86400000;
      return reset;
    };
    var tick = function () {
      var reset = nextReset();
      var left = Math.max(0, Math.floor((reset - Date.now()) / 1000));
      parts.h.textContent = pad(Math.floor(left / 3600));
      parts.m.textContent = pad(Math.floor(left / 60) % 60);
      parts.s.textContent = pad(left % 60);
      var local = $("[data-local]", clock);
      if (local) {
        local.textContent = ", which is " +
          new Date(reset).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) + " where you are";
      }
    };
    tick();
    setInterval(tick, 1000);
  }

  /* ---- screenshot gallery ----
     Without JavaScript the thumbnails are plain links to the images. */
  var gallery = $("[data-gallery]");
  if (gallery) {
    var thumbs = $$(".thumbs a", gallery);
    var image = $("[data-main]", gallery);
    var title = $("[data-title]", gallery);
    var text = $("[data-text]", gallery);
    var box = $("dialog.lightbox");
    var boxImage = box && $("img", box);
    var current = 0;

    var show = function (index) {
      current = (index + thumbs.length) % thumbs.length;
      var link = thumbs[current];
      image.src = link.getAttribute("href");
      image.alt = link.dataset.alt;
      title.textContent = link.dataset.title;
      text.textContent = link.dataset.text;
      thumbs.forEach(function (t, i) { t.setAttribute("aria-current", String(i === current)); });
      if (box && box.open) { boxImage.src = image.src; boxImage.alt = image.alt; }
    };

    thumbs.forEach(function (link, i) {
      link.addEventListener("click", function (e) { e.preventDefault(); show(i); });
    });
    $$("[data-step]", gallery).forEach(function (button) {
      button.addEventListener("click", function () { show(current + Number(button.dataset.step)); });
    });
    var arrows = function (e) {
      if (e.key === "ArrowRight") { e.preventDefault(); show(current + 1); }
      if (e.key === "ArrowLeft") { e.preventDefault(); show(current - 1); }
    };
    gallery.addEventListener("keydown", arrows);

    if (box && box.showModal) {
      $("[data-zoom]", gallery).addEventListener("click", function () {
        boxImage.src = image.src;
        boxImage.alt = image.alt;
        box.showModal();
      });
      box.addEventListener("keydown", arrows);
      box.addEventListener("click", function (e) { if (e.target === box) box.close(); });
    }
    show(0);
  }

  /* ---- secret floor map: the whole site as one Isaac floor ----
     Hidden until the cracked spot on the footer wall is bombed.
     Rooms you have stayed in are grey, their neighbours show what they hold,
     rooms further away are only outlines. Progress is kept across pages. */
  (function () {
    var ICON = {
      start: "",
      features: '<path d="M1 10V3l3 3 2-4 2 4 3-3v7z"/>',
      daily: '<path d="M6 0l2 4h4L9 7l1 5-4-3-4 3 1-5-3-3h4z"/>',
      screenshots: '<path d="M0 1h12v10H0zm2 2v5l3-3 2 2 1-1 2 2V3z" fill-rule="evenodd"/>',
      install: '<path d="M4 0h4v5h3l-5 5-5-5h3zM1 10h10v2H1z"/>',
      news: '<path d="M4 0h4v8H4zm0 9h4v3H4z"/>',
      thanks: '<path d="M1 2h4v1h2V2h4v1h1v4h-1v1H9v2H7v2H5v-2H3V8H1V7H0V3h1z"/>',
      guide: '<path d="M0 1h5l1 1 1-1h5v9H7l-1 1-1-1H0zm2 2v5h3V3zm5 0v5h3V3z" fill-rule="evenodd"/>',
      changelog: '<path d="M0 1h2v2H0zm4 0h8v2H4zM0 5h2v2H0zm4 0h8v2H4zM0 9h2v2H0zm4 0h8v2H4z"/>'
    };
    // id, name, column, row, page (sections of the home page have none)
    var ROOMS = [
      ["start", "Start", 1, 2], ["features", "Features", 2, 2], ["daily", "Daily Runs", 2, 1],
      ["screenshots", "Screenshots", 3, 1], ["install", "Install", 3, 2], ["news", "What's new", 3, 3],
      ["thanks", "Support and credits", 4, 3], ["guide", "Guide", 2, 3, "guide.html"],
      ["changelog", "Changelog", 3, 4, "changelog.html"]
    ].map(function (r) { return { id: r[0], name: r[1], col: r[2], row: r[3], page: r[4] }; });

    var pageRoom = /guide(\.html)?$/.test(location.pathname) ? "guide"
      : /changelog(\.html)?$/.test(location.pathname) ? "changelog" : null;
    var sections = ROOMS.filter(function (r) { return !r.page; })
      .map(function (r) { return { room: r, el: document.getElementById(r.id) }; })
      .filter(function (s) { return s.el; });
    if (!pageRoom && !sections.length) return;

    var KEY = "isaaclauncher-map";
    var visited = {};
    try { (JSON.parse(localStorage.getItem(KEY)) || []).forEach(function (id) { visited[id] = true; }); } catch (e) {}
    var save = function () { try { localStorage.setItem(KEY, JSON.stringify(Object.keys(visited))); } catch (e) {} };

    var href = function (room) {
      if (room.page) return room.page;
      return (pageRoom ? "index.html" : "") + "#" + room.id;
    };
    var svg = function (id) { return '<svg viewBox="0 0 12 12" aria-hidden="true">' + ICON[id] + "</svg>"; };

    var map = document.createElement("nav");
    map.className = "map";
    map.hidden = true;
    map.setAttribute("aria-label", "Floor map of the site");
    map.innerHTML =
      '<button type="button" class="map-open" aria-expanded="false" aria-controls="map-panel">' +
        '<span aria-hidden="true" class="map-mini"><i></i><i></i><i></i><i></i></span><span class="map-short"></span></button>' +
      '<div class="map-panel" id="map-panel">' +
        '<ol class="map-grid">' + ROOMS.map(function (r) {
          return '<li style="grid-area:' + r.row + "/" + r.col + '"><a data-room="' + r.id + '" href="' + href(r) + '" title="' + r.name + '">' + svg(r.id) + "</a></li>";
        }).join("") + "</ol>" +
        '<p class="map-label" aria-hidden="true"></p><p class="map-count"></p>' +
        '<button type="button" class="map-btn map-names" aria-expanded="false" aria-keyshortcuts="M">Room list (M)</button>' +
        '<div class="map-list"><ul>' + ROOMS.map(function (r) {
          return '<li><a data-room="' + r.id + '" href="' + href(r) + '"><i aria-hidden="true">' + svg(r.id) + "</i><span>" + r.name + "</span><small></small></a></li>";
        }).join("") + '</ul><button type="button" class="map-btn map-reset">Start over</button> <button type="button" class="map-btn map-hide">Hide map</button></div>' +
      "</div>";
    document.body.appendChild(map);

    var current = pageRoom || "start";
    var label = $(".map-label", map);
    var opener = $(".map-open", map);
    var names = $(".map-names", map);
    var nameOf = function (id) { return ROOMS.filter(function (r) { return r.id === id; })[0].name; };
    var isKnown = function (room) {
      return ROOMS.some(function (o) {
        return visited[o.id] && Math.abs(o.col - room.col) + Math.abs(o.row - room.row) === 1;
      });
    };

    var draw = function () {
      var found = 0;
      ROOMS.forEach(function (r) {
        var here = r.id === current;
        var seen = !!visited[r.id];
        if (seen || here) found++;
        var state = here ? "here" : seen ? "seen" : isKnown(r) ? "known" : "hidden";
        var word = here ? "you are here" : seen ? "visited" : "not visited";
        $$('a[data-room="' + r.id + '"]', map).forEach(function (a) {
          a.setAttribute("data-state", state);
          if (here) a.setAttribute("aria-current", "location"); else a.removeAttribute("aria-current");
          var small = $("small", a);
          if (small) small.textContent = word;
          else a.setAttribute("aria-label", r.name + ", " + word);
        });
      });
      var cleared = found === ROOMS.length;
      map.classList.toggle("cleared", cleared);
      label.textContent = nameOf(current);
      $(".map-count", map).textContent = cleared ? "Floor cleared!" : found + " of " + ROOMS.length + " rooms found";
      $(".map-short", map).textContent = found + "/" + ROOMS.length;
      opener.setAttribute("aria-label", "Open the floor map, " + found + " of " + ROOMS.length + " rooms found");
    };

    /* A room counts as visited after a short stay, so scrolling past
       on the way somewhere else does not reveal it. */
    var timer;
    var enter = function (id) {
      current = id;
      clearTimeout(timer);
      timer = setTimeout(function () {
        if (map.hidden || visited[id]) return;
        visited[id] = true;
        save();
        draw();
        $$('.map-grid a[data-room="' + id + '"]', map).forEach(function (a) { a.classList.add("found"); });
      }, 600);
      draw();
      // underline the header link of the section being read, like on the other pages
      if (!pageRoom) {
        $$(".menu a").forEach(function (a) {
          var on = a.getAttribute("href") === "#" + id;
          a.classList.toggle("active", on);
        });
      }
    };

    if (pageRoom) {
      enter(pageRoom);
    } else {
      var last = null;
      var track = function () {
        var line = window.innerHeight * 0.4;
        var index = 0;
        sections.forEach(function (s, i) { if (s.el.getBoundingClientRect().top <= line) index = i; });
        if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2) index = sections.length - 1;
        var id = sections[index].room.id;
        if (id !== last) { last = id; enter(id); }
      };
      window.addEventListener("scroll", track, { passive: true });
      window.addEventListener("resize", track);
      track();
    }

    /* the name under the map follows the room you point at */
    var grid = $(".map-grid", map);
    var point = function (e) {
      var a = e.target.closest("a");
      label.textContent = nameOf(a ? a.getAttribute("data-room") : current);
    };
    grid.addEventListener("pointerover", point);
    grid.addEventListener("focusin", point);
    grid.addEventListener("pointerleave", function () { label.textContent = nameOf(current); });

    var setOpen = function (open) {
      map.classList.toggle("open", open);
      opener.setAttribute("aria-expanded", String(open));
      names.setAttribute("aria-expanded", String(open));
    };
    var toggleMap = function () { setOpen(!map.classList.contains("open")); };
    opener.addEventListener("click", toggleMap);
    names.addEventListener("click", toggleMap);
    map.addEventListener("click", function (e) { if (e.target.closest("a")) setOpen(false); });
    document.addEventListener("click", function (e) {
      // the path is used because redrawing can detach the clicked node
      if (e.composedPath().indexOf(map) === -1) setOpen(false);
    });
    document.addEventListener("keydown", function (e) {
      if (map.hidden || e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
      if (e.key === "m" || e.key === "M") toggleMap();
      if (e.key === "Escape" && map.classList.contains("open")) {
        if (map.contains(document.activeElement) && opener.offsetParent) opener.focus();
        setOpen(false);
      }
    });
    $(".map-reset", map).addEventListener("click", function () {
      visited = {};
      save();
      $$(".found", map).forEach(function (a) { a.classList.remove("found"); });
      enter(current);
    });

    /* ---- the secret: a crack in the wall above the footer ---- */
    var FOUND = "isaaclauncher-secret";
    var footer = $("footer");
    var crack = document.createElement("button");
    crack.type = "button";
    crack.className = "crack";
    crack.setAttribute("aria-label", "A crack in the wall");
    crack.innerHTML = '<svg viewBox="0 0 16 12" aria-hidden="true" shape-rendering="crispEdges">' +
      '<path d="M7 0h2v3H7zM5 3h2v2H5zM9 3h2v1H9zM11 4h2v2h-2zM3 5h2v2H3zM6 5h2v3H6zM1 7h2v1H1zM8 8h2v2H8zM10 10h2v2h-2z"/></svg>';
    var toast = document.createElement("p");
    toast.className = "secret-toast";
    toast.setAttribute("role", "status");
    document.body.appendChild(toast);

    var reveal = function (on) {
      map.hidden = !on;
      crack.hidden = on;
      document.body.classList.toggle("has-map", on);
      if (on) enter(current);
    };
    if (footer) footer.appendChild(crack);
    var found = false;
    try { found = localStorage.getItem(FOUND) === "1"; } catch (e) {}
    reveal(found);

    crack.addEventListener("click", function (e) {
      e.stopPropagation();
      if (crack.classList.contains("fuse")) return;
      crack.classList.add("fuse"); // the bomb is placed
      setTimeout(function () {
        crack.classList.remove("fuse");
        try { localStorage.setItem(FOUND, "1"); } catch (err) {}
        reveal(true);
        setOpen(true);
        toast.textContent = "You found a secret room! The floor map is yours.";
        setTimeout(function () { toast.textContent = ""; }, 4000);
      }, 900);
    });
    $(".map-hide", map).addEventListener("click", function () {
      try { localStorage.removeItem(FOUND); } catch (e) {}
      setOpen(false);
      reveal(false);
    });
  })();

  /* ---- guide: underline the section you are reading in the side list ---- */
  var tocLinks = $$(".toc a");
  if (tocLinks.length) {
    var chapters = tocLinks.map(function (a) { return document.getElementById(a.getAttribute("href").slice(1)); });
    var spy = function () {
      var line = window.innerHeight * 0.35;
      var index = 0;
      chapters.forEach(function (c, i) { if (c && c.getBoundingClientRect().top <= line) index = i; });
      // the last sections cannot scroll up to the line, so use the clicked one at the bottom
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2) {
        index = chapters.length - 1;
        chapters.forEach(function (c, i) {
          if (c && "#" + c.id === location.hash && c.getBoundingClientRect().top >= 0) index = i;
        });
      }
      tocLinks.forEach(function (a, i) {
        a.classList.toggle("active", i === index);
        if (i === index) a.setAttribute("aria-current", "location"); else a.removeAttribute("aria-current");
      });
    };
    window.addEventListener("scroll", spy, { passive: true });
    window.addEventListener("resize", spy);
    window.addEventListener("hashchange", spy);
    spy();
  }

  /* ---- changelog: open the entry named in the address, e.g. #v0-11-0 ---- */
  var openTarget = function () {
    var id = location.hash.slice(1);
    var target = id && document.getElementById(id);
    if (target && target.tagName === "DETAILS") target.open = true;
  };
  window.addEventListener("hashchange", openTarget);
  openTarget();

  /* ---- releases newer than the written text ----
     Versions already written in the page keep their text. A newer GitHub
     release is added from its release notes, so no HTML has to be edited. */
  var log = $("#v0-12-3") && $("#v0-12-3").parentNode;
  var news = $("[data-news]");
  if ((log || news) && window.fetch) {
    fetch(REPO_API + "/releases?per_page=100", { headers: { Accept: "application/vnd.github+json" } })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (releases) {
        var published = releases.filter(function (r) { return !r.draft && r.published_at; })
          .sort(function (a, b) { return a.published_at < b.published_at ? 1 : -1; });
        showDownloads(published);
        if (log) addToLog(published);
        if (news) addToNews(published.filter(function (r) { return !r.prerelease; }));
      })
      .catch(function () { /* the written entries stay */ });
  }

  /* Installer downloads across all releases. The built-in updater only
     fetches the ZIP, so updates are not counted. Files, not people. */
  function showDownloads(releases) {
    var box = $("[data-downloads]");
    if (!box) return;
    var total = 0;
    releases.forEach(function (r) {
      (r.assets || []).forEach(function (a) {
        if (/^IsaacLauncher_Setup\.exe$/i.test(a.name)) total += a.download_count || 0;
      });
    });
    if (!total) return;
    $("[data-count]", box).textContent = total.toLocaleString("en-GB");
    box.hidden = false;
  }

  function el(tag, text, cls) {
    var node = document.createElement(tag);
    if (text) node.textContent = text;
    if (cls) node.className = cls;
    return node;
  }

  /* Plain text only: release notes are never inserted as HTML. */
  function inline(node, text) {
    var clean = text.replace(/!\[[^\]]*\]\([^)]*\)/g, "")
      .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
      .replace(/(\*\*|__)(.+?)\1/g, "$2");
    clean.split("`").forEach(function (part, i) {
      if (!(i % 2)) part = part.replace(/<\/?[a-z][^>]*>/gi, ""); // drop raw HTML outside code
      if (part) node.appendChild(i % 2 ? el("code", part) : document.createTextNode(part));
    });
  }

  /* The few markdown shapes release notes use: headings, lists, paragraphs. */
  function notes(body) {
    var blocks = [];
    var list = null;
    var skip = 0;
    String(body || "").replace(/<!--[\s\S]*?-->/g, "").split(/\r?\n/).forEach(function (line) {
      var heading = /^(#{1,6})\s+(.*)/.exec(line);
      if (heading) {
        var level = heading[1].length;
        list = null;
        if (skip && level > skip) return;
        skip = /^(installation|upgrading|download)/i.test(heading[2]) ? level : 0;
        if (!skip && level > 1) blocks.push({ type: "h3", text: heading[2] });
        return;
      }
      if (skip || /^\s*(```|---)/.test(line)) return;
      var item = /^(\s*)(?:[-*+]|\d+\.)\s+(.*)/.exec(line);
      if (item) {
        if (!list) { list = { type: "ul", items: [] }; blocks.push(list); }
        if (item[1].length > 1 && list.items.length) list.items[list.items.length - 1].sub.push(item[2]);
        else list.items.push({ text: item[2], sub: [] });
        return;
      }
      if (!line.trim()) return;
      if (list && /^\s/.test(line)) { list.items[list.items.length - 1].text += " " + line.trim(); return; }
      list = null;
      blocks.push({ type: "p", text: line.trim() });
    });
    return blocks;
  }

  function releaseTitle(release) {
    var version = release.tag_name.replace(/^v/, "");
    var rest = String(release.name || "")
      .replace(/^\s*(isaac ?launcher)?\s*v?\d+(\.\d+)*(-[a-z]+(\.\d+)?)?\s*[:\u2013\u2014-]?\s*/i, "");
    return rest ? version + ": " + rest : version;
  }

  function releaseDate(release) {
    var time = el("time", new Date(release.published_at).toLocaleDateString("en-GB",
      { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }));
    time.setAttribute("datetime", release.published_at.slice(0, 10));
    return time;
  }

  function addToLog(releases) {
    var first = $("details.entry", log);
    var newest = first && $("time", first).getAttribute("datetime");
    var added = releases.filter(function (r) {
      return r.published_at.slice(0, 10) >= newest &&
        !document.getElementById(r.tag_name.replace(/\./g, "-"));
    });
    if (!added.length) return;
    added.forEach(function (release, i) {
      var entry = el("details", "", "entry");
      entry.id = release.tag_name.replace(/\./g, "-");
      entry.open = i === 0;
      var summary = el("summary");
      summary.appendChild(el("h2", releaseTitle(release)));
      summary.appendChild(document.createTextNode(" "));
      summary.appendChild(releaseDate(release));
      if (release.prerelease) {
        summary.appendChild(document.createTextNode(" "));
        summary.appendChild(el("span", "Beta", "tag"));
      }
      entry.appendChild(summary);
      var body = el("div", "", "body");
      notes(release.body).forEach(function (block) {
        if (block.type !== "ul") {
          var node = el(block.type);
          inline(node, block.text);
          body.appendChild(node);
          return;
        }
        var ul = el("ul");
        block.items.forEach(function (item) {
          var li = el("li");
          inline(li, item.text);
          if (item.sub.length) {
            var inner = el("ul");
            item.sub.forEach(function (text) { var s = el("li"); inline(s, text); inner.appendChild(s); });
            li.appendChild(inner);
          }
          ul.appendChild(li);
        });
        body.appendChild(ul);
      });
      var link = el("a", "Release on GitHub");
      link.href = "https://github.com/Haltiru/IsaacLauncher/releases/tag/" + encodeURIComponent(release.tag_name);
      body.appendChild(link);
      entry.appendChild(body);
      log.insertBefore(entry, first);
    });
    first.open = false;
    openTarget();
  }

  /* home page: keep the two latest stable releases */
  function addToNews(releases) {
    var newest = $("time", news).getAttribute("datetime");
    releases.slice(0, 2).reverse().forEach(function (release) {
      if ($('[data-release="' + release.tag_name.replace(/["\\]/g, "") + '"]', news)) return;
      if (release.published_at.slice(0, 10) < newest) return;
      var article = el("article");
      article.setAttribute("data-release", release.tag_name);
      article.appendChild(el("h3", releaseTitle(release)));
      article.appendChild(releaseDate(release));
      var ul = el("ul");
      var items = [];
      var section = "";
      notes(release.body).forEach(function (block) {
        if (block.type === "h3") section = block.text;
        if (block.type === "ul" && !/known|limitation/i.test(section)) items = items.concat(block.items);
      });
      items.slice(0, 3).forEach(function (item) { var li = el("li"); inline(li, item.text); ul.appendChild(li); });
      article.appendChild(ul);
      news.insertBefore(article, news.firstElementChild);
      while (news.children.length > 2) news.removeChild(news.lastElementChild);
    });
  }
})();
