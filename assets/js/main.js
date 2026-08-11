/* DYN Exporters — interactions */
(function () {
  "use strict";

  var nav = document.getElementById("nav");
  var navToggle = document.getElementById("navToggle");
  var navLinks = document.getElementById("navLinks");
  var toTop = document.getElementById("toTop");
  var progress = document.getElementById("scrollProgress");

  var prefersReduced = window.matchMedia
    ? window.matchMedia("(prefers-reduced-motion: reduce)").matches
    : false;

  var parallaxEls = Array.prototype.slice.call(
    document.querySelectorAll("[data-parallax]")
  );

  /* ---------------------------------------------------------
     Lenis smooth scrolling (progressively enhanced)
  --------------------------------------------------------- */
  var lenis = null;
  if (!prefersReduced && typeof Lenis !== "undefined") {
    lenis = new Lenis({
      duration: 1.1,
      easing: function (t) {
        return Math.min(1, 1.001 - Math.pow(2, -10 * t));
      },
      smoothWheel: true,
      touchMultiplier: 1.6,
    });

    var raf = function (time) {
      lenis.raf(time);
      requestAnimationFrame(raf);
    };
    requestAnimationFrame(raf);

    lenis.on("scroll", function (e) {
      onScroll(e.scroll);
    });
  }

  /* ---------------------------------------------------------
     Scroll-driven UI: nav state, back-to-top, progress, parallax
  --------------------------------------------------------- */
  function onScroll(scrollY) {
    var y = typeof scrollY === "number" ? scrollY : window.scrollY;

    nav.classList.toggle("scrolled", y > 20);
    toTop.classList.toggle("show", y > 600);

    if (progress) {
      var docH = document.documentElement.scrollHeight - window.innerHeight;
      var ratio = docH > 0 ? Math.min(y / docH, 1) : 0;
      progress.style.transform = "scaleX(" + ratio.toFixed(4) + ")";
    }

    if (!prefersReduced && parallaxEls.length) {
      var vh = window.innerHeight;
      for (var i = 0; i < parallaxEls.length; i++) {
        var el = parallaxEls[i];
        var speed = parseFloat(el.getAttribute("data-parallax")) || 0;
        var rect = el.getBoundingClientRect();
        var offset = rect.top + rect.height / 2 - vh / 2;
        el.style.transform = "translate3d(0," + (offset * speed).toFixed(1) + "px,0)";
      }
    }
  }
  window.addEventListener("scroll", function () {
    if (!lenis) onScroll(window.scrollY);
  }, { passive: true });
  onScroll(window.scrollY);

  /* ---------------------------------------------------------
     Smooth anchor navigation (routes through Lenis when active)
  --------------------------------------------------------- */
  document.querySelectorAll('a[href^="#"]').forEach(function (link) {
    link.addEventListener("click", function (e) {
      var id = link.getAttribute("href");
      if (id === "#" || id.length < 2) return;
      var target = document.querySelector(id);
      if (!target) return;
      e.preventDefault();
      if (lenis) {
        lenis.scrollTo(target, { offset: -80 });
      } else {
        target.scrollIntoView({ behavior: prefersReduced ? "auto" : "smooth" });
      }
    });
  });

  /* Mobile menu */
  navToggle.addEventListener("click", function () {
    var open = navLinks.classList.toggle("open");
    navToggle.classList.toggle("open", open);
    navToggle.setAttribute("aria-expanded", open ? "true" : "false");
  });
  navLinks.addEventListener("click", function (e) {
    if (e.target.closest("a")) {
      navLinks.classList.remove("open");
      navToggle.classList.remove("open");
      navToggle.setAttribute("aria-expanded", "false");
    }
  });

  /* ---------------------------------------------------------
     Scroll reveal with stagger delay
  --------------------------------------------------------- */
  var revealEls = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            var el = entry.target;
            var delay = parseInt(el.getAttribute("data-delay") || "0", 10);
            setTimeout(function () {
              el.classList.add("in");
            }, delay);
            io.unobserve(el);
          }
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -8% 0px" }
    );
    revealEls.forEach(function (el) {
      io.observe(el);
    });
  } else {
    revealEls.forEach(function (el) {
      el.classList.add("in");
    });
  }

  /* Active nav link on scroll (scroll spy) */
  var sections = ["home", "story", "about", "services", "impact", "contact"]
    .map(function (id) {
      return document.getElementById(id);
    })
    .filter(Boolean);
  var linkMap = {};
  document.querySelectorAll(".nav__link").forEach(function (a) {
    linkMap[a.getAttribute("href")] = a;
  });

  if ("IntersectionObserver" in window) {
    var spy = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            var link = linkMap["#" + entry.target.id];
            if (!link) return;
            document.querySelectorAll(".nav__link").forEach(function (a) {
              a.classList.remove("is-active");
            });
            link.classList.add("is-active");
          }
        });
      },
      { threshold: 0.55 }
    );
    sections.forEach(function (s) {
      spy.observe(s);
    });
  }

  /* Animated stat counters */
  function animateCount(el) {
    var target = parseFloat(el.getAttribute("data-count"));
    var prefix = el.getAttribute("data-prefix") || "";
    var suffix = el.getAttribute("data-suffix") || "";
    var dur = 1400;
    var start = performance.now();
    function tick(now) {
      var p = Math.min((now - start) / dur, 1);
      var eased = 1 - Math.pow(1 - p, 3);
      el.textContent = prefix + Math.round(target * eased) + suffix;
      if (p < 1) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }
  var counters = document.querySelectorAll(".stat__num");
  if ("IntersectionObserver" in window && counters.length) {
    var countObs = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            animateCount(entry.target);
            countObs.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.6 }
    );
    counters.forEach(function (c) {
      countObs.observe(c);
    });
  }

  /* ---------------------------------------------------------
     Video lightbox (YouTube facade → iframe on demand)
  --------------------------------------------------------- */
  var vbox = document.getElementById("vbox");
  var vboxFrame = document.getElementById("vboxFrame");
  var vboxClose = document.getElementById("vboxClose");
  var lastTrigger = null;

  function openVideo(id, trigger) {
    if (!vbox || !vboxFrame || !id) return;
    lastTrigger = trigger || null;
    var iframe = document.createElement("iframe");
    iframe.setAttribute(
      "src",
      "https://www.youtube-nocookie.com/embed/" +
        id +
        "?autoplay=1&rel=0&modestbranding=1&playsinline=1"
    );
    iframe.setAttribute("title", "DYN Exporters video");
    iframe.setAttribute(
      "allow",
      "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
    );
    iframe.setAttribute("allowfullscreen", "");
    vboxFrame.appendChild(iframe);
    vbox.classList.add("open");
    vbox.setAttribute("aria-hidden", "false");
    if (lenis) lenis.stop();
    document.body.style.overflow = "hidden";
    if (vboxClose) vboxClose.focus();
  }

  function closeVideo() {
    if (!vbox) return;
    vbox.classList.remove("open");
    vbox.setAttribute("aria-hidden", "true");
    setTimeout(function () {
      vboxFrame.innerHTML = "";
    }, 350);
    if (lenis) lenis.start();
    document.body.style.overflow = "";
    if (lastTrigger && lastTrigger.focus) lastTrigger.focus();
  }

  document.querySelectorAll("[data-yt]").forEach(function (el) {
    el.addEventListener("click", function () {
      openVideo(el.getAttribute("data-yt"), el);
    });
    /* keyboard support for non-button triggers */
    el.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        openVideo(el.getAttribute("data-yt"), el);
      }
    });
  });

  if (vbox) {
    vbox.addEventListener("click", function (e) {
      if (e.target.hasAttribute("data-vbox-close")) closeVideo();
    });
  }
  if (vboxClose) vboxClose.addEventListener("click", closeVideo);
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && vbox && vbox.classList.contains("open")) closeVideo();
  });

  /* Contact form — graceful mailto handoff + thank-you note */
  var form = document.getElementById("contactForm");
  var note = document.getElementById("formNote");
  if (form) {
    form.addEventListener("submit", function () {
      if (note) note.hidden = false;
      setTimeout(function () {
        form.reset();
      }, 400);
    });
  }

  /* Footer year */
  var year = document.getElementById("year");
  if (year) year.textContent = new Date().getFullYear();
})();
