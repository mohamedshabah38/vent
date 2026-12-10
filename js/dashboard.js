/**
 * دعوة — لوحة تحكم المضيف (Host Dashboard)
 * js/dashboard.js — Stage 4
 *
 * المسؤوليات:
 * 1. اختيار دعوة من المحفوظات محليًا (daawa_my_invitations / localStorage) أو
 *    فتحها مباشرة عبر رابط query params (?slug=...&key=...).
 * 2. فتح يدوي عبر slug + مفتاح المضيف (owner_key) عند فتح الصفحة بدون رابط.
 * 3. جلب الدعوة عبر getInvitationBySlug والردود عبر getRsvpsByInvitationId
 *    من js/config.js ( Supabase عند الإعداد، localStorage كبديل ).
 * 4. بطاقات إحصائيات، تصفية وبحث للردود، موجز التهنئات، رابط بطاقة الضيف قابل للنسخ.
 * 5. قسم "قريبًا في التحديث القادم" للإشراف على صور ما بعد المناسبة (allow_post_event_photos).
 * 6. تأمين الوصول بمفتاح المضيف مع إشعار واضح عند عدم التطابق أو 기бته، مع الحفاظ
 *    على سلاسة الاختبار المحلي.
 */

(function () {
  "use strict";

  var CFG = window.DaawaConfig || window.daawaConfig || null;

  /* ==========================================================================
     1. مراجع العناصر
     ========================================================================== */

  var els = {
    loading: document.getElementById("dashboardLoading"),
    fallback: document.getElementById("dashboardFallback"),
    fallbackTitle: document.getElementById("dashboardFallbackTitle"),
    fallbackMessage: document.getElementById("dashboardFallbackMessage"),
    selector: document.getElementById("dashboardSelector"),
    selectorGroup: document.getElementById("dashboardSelectorGroup"),
    selectorEmpty: document.getElementById("dashboardSelectorEmpty"),
    myInvitationsSelect: document.getElementById("myInvitationsSelect"),
    btnOpenSelected: document.getElementById("btnOpenSelected"),
    manualForm: document.getElementById("dashboardManualForm"),
    manualSlug: document.getElementById("dashboardManualSlug"),
    manualKey: document.getElementById("dashboardManualKey"),
    btnLoadManual: document.getElementById("btnDashboardLoadManual"),
    lock: document.getElementById("dashboardLock"),
    lockNotice: document.getElementById("dashboardLockNotice"),
    lockKey: document.getElementById("dashboardLockKey"),
    btnUnlock: document.getElementById("btnDashboardUnlock"),
    btnBackToSelector: document.getElementById("btnDashboardBackToSelector"),
    board: document.getElementById("dashboardBoard"),
    inviteTitle: document.getElementById("dashboardInviteTitle"),
    templateChip: document.getElementById("dashboardTemplateChip"),
    inviteMeta: document.getElementById("dashboardInviteMeta"),
    inviteLinkInput: document.getElementById("dashboardInviteLink"),
    btnCopyLink: document.getElementById("btnDashboardCopyLink"),
    btnGoToInvite: document.getElementById("btnDashboardGoToInvite"),
    statTotal: document.getElementById("statTotal"),
    statAttending: document.getElementById("statAttending"),
    statDeclining: document.getElementById("statDeclining"),
    statGuests: document.getElementById("statGuests"),
    statCongrats: document.getElementById("statCongrats"),
    filterChips: document.getElementById("dashboardFilterChips"),
    searchInput: document.getElementById("dashboardSearch"),
    rsvpEmpty: document.getElementById("dashboardRsvpEmpty"),
    rsvpList: document.getElementById("dashboardRsvpList"),
    congratsEmpty: document.getElementById("dashboardCongratsEmpty"),
    congratsList: document.getElementById("dashboardCongratsList"),
    comingSoonNote: document.getElementById("dashboardComingSoonNote")
  };

  /* ==========================================================================
     2. الحالة الداخلية
     ========================================================================== */

  var currentInvitation = null;
  var currentRsvps = [];
  var isUnlocked = false;
  var filter = "all"; // all | attending | declining
  var search = "";

  /* ==========================================================================
     3. أدوات مساعدة
     ========================================================================== */

  function escapeHtml(value) {
    if (CFG && typeof CFG.escapeHtml === "function") {
      return CFG.escapeHtml(value);
    }
    return String(value === null || typeof value === "undefined" ? "" : value).replace(
      /[&<>"']/g,
      function (character) {
        return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[character];
      }
    );
  }

  function formatDateTime(createdAt) {
    if (!CFG) return createdAt || "";
    var date = CFG.formatArabicDate(createdAt);
    var time = CFG.formatArabicTime(createdAt);
    var parts = [];
    if (date) parts.push(date);
    if (time) parts.push("في " + time);
    return parts.join("، ") || createdAt || "";
  }

  function statusLabel(status) {
    return status === "declining" ? "اعتذار" : "حضور";
  }

  function statusClass(status) {
    return status === "declining" ? "rsvp-status--declining" : "rsvp-status--attending";
  }

  function getUrlParams() {
    try {
      var params = new URLSearchParams(window.location.search);
      return {
        slug: (params.get("slug") || "").trim(),
        key: (params.get("key") || "").trim()
      };
    } catch (error) {
      return { slug: "", key: "" };
    }
  }

  function buildBaseUrl() {
    var url = window.location.href.split("#")[0].split("?")[0];
    return url.replace(/[^/]*$/, "");
  }

  function setLoading(isLoading) {
    if (els.loading) els.loading.hidden = !isLoading;
  }

  function hideAllViews() {
    if (els.board) els.board.hidden = true;
    if (els.selector) els.selector.hidden = true;
    if (els.lock) els.lock.hidden = true;
    if (els.fallback) els.fallback.hidden = true;
    setLoading(false);
  }

  function showFallback(title, message) {
    hideAllViews();
    if (els.fallback) {
      els.fallback.hidden = false;
      if (els.fallbackTitle) els.fallbackTitle.textContent = title || "";
      if (els.fallbackMessage) els.fallbackMessage.textContent = message || "";
    }
    document.title = (title || "خطأ") + " | لوحة التحكم";
  }

  function setLockNotice(message, type) {
    if (!els.lockNotice) return;
    els.lockNotice.textContent = escapeHtml(message || "");
    els.lockNotice.className = "dashboard-notice is-" + (type || "error");
    els.lockNotice.hidden = !message;
  }

  function toArabicDigits(value) {
    if (CFG && typeof CFG.toArabicDigits === "function") {
      return CFG.toArabicDigits(value);
    }
    return String(value === null || typeof value === "undefined" ? "" : value);
  }

  /* ==========================================================================
     4. حل قفل اللوحة (التحقق من مفتاح المضيف)
     ========================================================================== */

  /**
     * يحدّد whether تم فتح اللوحة لهذه الدعوة.
     * - إذا كان مفتاح في رابط diretto وتطابق مع owner_key → مفتوح.
     * - إذا كان المفتاح غير صحيح → إشعار واضح وإغلاق اللوحة.
     * - إذا لم يكن هناك مفتاح، تُستدعى المفاتيح المحفوظة محليًا (daawa_my_invitations)
     *   لتبقى عملية الاختبار محليًا سلسة.
     * @param {Object} invitation
     * @param {string} [overrideKey] مفتاح تم إدخاله يدويًا (يُ Obergeschoss عن رابط URL)
     * @returns {boolean}
     */
  function resolveUnlock(invitation, overrideKey) {
    var params = getUrlParams();
    var key = overrideKey !== undefined ? overrideKey : params.key;

    if (key) {
      if (key === invitation.owner_key) {
        isUnlocked = true;
        return true;
      }
      setLockNotice("مفتاح المضيف غير صحيح. يرجى التحقق من الرابط الذي توصلت به من مصمم الدعوات، أو المحاولة مرة أخرى.", "error");
      isUnlocked = false;
      return false;
    }

    /* اختبار محلي سلس: إذا كانت الدعوة محفوظة في هذا المتصفح، افتحها تلقائيًا */
    var myList = CFG && typeof CFG.getMyInvitations === "function" ? CFG.getMyInvitations() : [];
    if (!Array.isArray(myList)) myList = [];
    var stored = myList.find(function (item) {
      return item && item.slug === invitation.slug;
    });
    if (stored && stored.owner_key) {
      isUnlocked = true;
      return true;
    }

    isUnlocked = false;
    return false;
  }

  /* ==========================================================================
     5. تحميل الدعوة والردود
     ========================================================================== */

  function renderInviteHeader() {
    var invitation = currentInvitation;
    if (!invitation) return;

    var meta = CFG.getTemplateMeta ? CFG.getTemplateMeta(invitation.template_type) : null;

    if (els.inviteTitle) els.inviteTitle.textContent = escapeHtml(invitation.title || "دعوة");
    if (els.templateChip) {
      els.templateChip.textContent = (meta && meta.label) ? meta.label : escapeHtml(invitation.template_type || "فعالية");
    }

    var parts = [];
    if (meta && meta.label) parts.push(meta.label);
    var dateLabel = CFG.formatArabicDate(invitation.event_date);
    if (dateLabel) parts.push(dateLabel);
    var timeLabel = CFG.formatArabicTime(invitation.event_time);
    if (timeLabel) parts.push("في " + timeLabel);
    if (invitation.venue_name) parts.push(escapeHtml(invitation.venue_name));
    if (els.inviteMeta) els.inviteMeta.textContent = parts.join(" · ");

    var inviteUrl = buildBaseUrl() + "invite.html?slug=" + encodeURIComponent(invitation.slug);
    if (els.inviteLinkInput) els.inviteLinkInput.value = inviteUrl;
    if (els.btnGoToInvite) els.btnGoToInvite.href = inviteUrl;

    document.title = escapeHtml(invitation.title || "دعوة") + " | لوحة التحكم";
  }

  function loadInvitation(slug, overrideKey) {
    if (!CFG) {
      showFallback("تعذّر تحميل المكونات", "حدث خطأ في تحميل js/config.js. يرجى إعادة تحميل الصفحة.");
      return;
    }
    hideAllViews();
    setLoading(true);

    CFG.getInvitationBySlug(slug).then(
      function (invitation) {
        if (!invitation) {
          showFallback(
            "لم نجد هذه الدعوة",
            "قد يكون الرابط غير صحيح أو أن الدعوة حُذفت. تأكد من الرابط الذي وصلك من مصمم الدعوات، أو أنشئ دعوة جديدة."
          );
          return;
        }

        currentInvitation = invitation;
        renderInviteHeader();

        if (resolveUnlock(invitation, overrideKey)) {
          loadRsvps();
        } else {
          setLoading(false);
          if (els.lock) {
            els.lock.hidden = false;
            if (els.lockKey) els.lockKey.value = "";
            if (!getUrlParams().key && !overrideKey) {
              setLockNotice(
                "هذه لوحة خاصة بمضيف الدعوة. يرجى إدخال مفتاح المضيف (Owner Key) الذي ظهر في صفحة النشر لمتابعة عرض الردود."
              );
            }
          }
        }
      },
      function (error) {
        console.error("[dashboard] تعذّر جلب الدعوة:", error);
        showFallback(
          "تعذّر تحميل الدعوة",
          "حدث خطأ غير متوقع أثناء جلب بيانات الدعوة. يرجى إعادة تحميل الصفحة والمحاولة مرة أخرى."
        );
      }
    );
  }

  function loadRsvps() {
    if (!currentInvitation) return;
    setLoading(true);

    CFG.getRsvpsByInvitationId(currentInvitation.id).then(
      function (rsvps) {
        currentRsvps = Array.isArray(rsvps) ? rsvps : [];
        isUnlocked = true;
        renderBoard();
        renderStats();
        renderRsvpList();
        renderCongrats();
        renderComingSoon();
      },
      function (error) {
        console.error("[dashboard] تعذّر جلب الردود:", error);
        setLoading(false);
        setLockNotice("تعذّر تحميل ردود الحضور: " + (error && error.message ? error.message : "يرجى المحاولة مرة أخرى."), "error");
      }
    );
  }

  /* ==========================================================================
     6. عرض اللوحة والإحصائيات
     ========================================================================== */

  function renderBoard() {
    setLoading(false);
    hideAllViews();
    if (els.board) els.board.hidden = false;
  }

  function computeStats(rsvps) {
    var attending = rsvps.filter(function (r) { return r && r.status === "attending"; });
    var declining = rsvps.filter(function (r) { return r && r.status === "declining"; });
    var guests = attending.reduce(function (sum, r) { return sum + (r && r.guests_count ? Number(r.guests_count) || 0 : 0); }, 0);
    var congrats = rsvps.filter(function (r) { return r && Boolean(r.congrats_message); }).length;
    return {
      total: rsvps.length,
      attending: attending.length,
      declining: declining.length,
      guests: guests,
      congrats: congrats
    };
  }

  function renderStats() {
    var stats = computeStats(currentRsvps);
    var setters = {
      statTotal: stats.total,
      statAttending: stats.attending,
      statDeclining: stats.declining,
      statGuests: stats.guests,
      statCongrats: stats.congrats
    };
    Object.keys(setters).forEach(function (id) {
      if (els[id]) els[id].textContent = toArabicDigits(setters[id]);
    });
  }

  /* ==========================================================================
     7. التصفية والبحث وعرض الردود
     ========================================================================== */

  function filterRsvps() {
    var query = (search || "").toLowerCase();
    var activeFilter = filter;
    return currentRsvps.filter(function (rsvp) {
      if (!rsvp) return false;
      if (activeFilter !== "all" && rsvp.status !== activeFilter) return false;
      if (query) {
        var haystack = ((rsvp.guest_name || "") + " " + (rsvp.congrats_message || "")).toLowerCase();
        if (haystack.indexOf(query) === -1) return false;
      }
      return true;
    });
  }

  function renderRsvpList() {
    if (!els.rsvpList || !els.rsvpEmpty) return;
    var filtered = filterRsvps();

    els.rsvpList.innerHTML = "";
    if (!filtered.length) {
      els.rsvpEmpty.hidden = false;
      return;
    }
    els.rsvpEmpty.hidden = true;

    filtered.forEach(function (rsvp) {
      var article = document.createElement("article");
      article.className = "rsvp-card";
      var status = rsvp.status || "attending";
      var dateTime = formatDateTime(rsvp.created_at);

      var guestsHtml = "";
      if (status === "attending" && rsvp.guests_count) {
        guestsHtml = '<span class="rsvp-meta-item"><span class="guests-count">' +
          escapeHtml(rsvp.guests_count) + "</span> شخص</span>";
      }

      var congratsHtml = rsvp.congrats_message
        ? '<p class="rsvp-congrats">' + escapeHtml(rsvp.congrats_message) + "</p>"
        : "";

      article.innerHTML =
        '<div class="rsvp-card-head">' +
        '<span class="rsvp-guest-name">' + escapeHtml(rsvp.guest_name) + "</span>" +
        '<span class="rsvp-status ' + escapeHtml(statusClass(status)) + '">' +
        escapeHtml(statusLabel(status)) + "</span>" +
        "</div>" +
        '<div class="rsvp-card-meta">' +
        guestsHtml +
        '<span class="rsvp-time">' + escapeHtml(dateTime) + "</span>" +
        "</div>" +
        congratsHtml;

      els.rsvpList.appendChild(article);
    });
  }

  function renderCongrats() {
    if (!els.congratsList || !els.congratsEmpty) return;
    var congratsRsvps = currentRsvps.filter(function (r) { return r && Boolean(r.congrats_message); });

    els.congratsList.innerHTML = "";
    if (!congratsRsvps.length) {
      els.congratsEmpty.hidden = false;
      return;
    }
    els.congratsEmpty.hidden = true;

    congratsRsvps.forEach(function (rsvp) {
      var card = document.createElement("article");
      card.className = "congrats-card";
      card.innerHTML =
        '<div class="congrats-head">' +
        '<span class="congrats-guest">' + escapeHtml(rsvp.guest_name) + "</span>" +
        '<span class="congrats-time">' + escapeHtml(formatDateTime(rsvp.created_at)) + "</span>" +
        "</div>" +
        '<p class="congrats-message">' + escapeHtml(rsvp.congrats_message) + "</p>";
      els.congratsList.appendChild(card);
    });
  }

  function renderComingSoon() {
    if (!els.comingSoonNote || !currentInvitation) return;
    if (currentInvitation.allow_post_event_photos) {
      els.comingSoonNote.textContent =
        "هذه الدعوة لديها خيار ألبوم صور الضيوف مفعل (allow_post_event_photos) — الإشراف على الصور سيكون متاحًا في التحديث القادم.";
    } else {
      els.comingSoonNote.textContent =
        "فعّل خيار «مشاركة صور ما بعد المناسبة» من مصمم الدعوات ليظهر الإشراف هنا في التحديث القادم.";
    }
  }

  /* ==========================================================================
     8. رابط بطاقة الضيف (نسخ)
     ========================================================================== */

  function copyInviteLink() {
    var input = els.inviteLinkInput;
    if (!input || !input.value) return;

    var button = els.btnCopyLink;
    var label = button ? button.querySelector("span") : null;
    var originalText = label ? label.textContent : "";

    input.focus();
    input.select();
    input.setSelectionRange(0, input.value.length);

    function showStatus(text) {
      if (!label) return;
      label.textContent = text;
      window.setTimeout(function () {
        label.textContent = originalText;
      }, 2200);
    }

    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      navigator.clipboard.writeText(input.value).then(
        function () {
          showStatus("تم النسخ!");
        },
        function () {
          legacyCopy(showStatus);
        }
      );
    } else {
      legacyCopy(showStatus);
    }

    function legacyCopy(showStatus) {
      var copied = false;
      try {
        copied = document.execCommand("copy");
      } catch (error) {
        copied = false;
      }
      showStatus(copied ? "تم النسخ!" : "تم التحديد");
    }
  }

  /* ==========================================================================
     9. واختيار الدعوات المحفوظة محليًا
     ========================================================================== */

  function populateSelector() {
    if (!els.myInvitationsSelect || !els.selectorGroup || !els.selectorEmpty) return;

    var myList = CFG.getMyInvitations ? CFG.getMyInvitations() : [];
    if (!Array.isArray(myList)) myList = [];

    els.myInvitationsSelect.innerHTML = "";
    if (!myList.length) {
      els.selectorGroup.hidden = true;
      els.selectorEmpty.hidden = false;
      return;
    }
    els.selectorGroup.hidden = false;
    els.selectorEmpty.hidden = true;

    myList.forEach(function (item) {
      if (!item || !item.slug) return;
      var option = document.createElement("option");
      option.value = item.slug;
      option.dataset.key = item.owner_key || "";
      option.textContent = (item.title || "بدون عنوان") + " (" + escapeHtml(item.slug) + ")";
      els.myInvitationsSelect.appendChild(option);
    });
  }

  function openSelectedInvitation() {
    var select = els.myInvitationsSelect;
    if (!select || !select.value) return;
    var overrideKey = select.options[select.selectedIndex] && select.options[select.selectedIndex].dataset.key || undefined;
    loadInvitation(select.value, overrideKey);
  }

  function handleManualLoad() {
    if (!els.manualSlug) return;
    var slug = els.manualSlug.value.trim();
    if (!slug) {
      setLockNotice("الرجاء إدخال الرابط المختصر (slug) الخاص بالدعوة.", "error");
      return;
    }
    var key = els.manualKey ? els.manualKey.value.trim() : "";
    loadInvitation(slug, key || undefined);
  }

  /* ==========================================================================
     10. ربط الأحداث
     ========================================================================== */

  function bindEvents() {
    if (els.myInvitationsSelect && els.btnOpenSelected) {
      els.btnOpenSelected.addEventListener("click", openSelectedInvitation);
    }

    if (els.btnLoadManual) {
      els.btnLoadManual.addEventListener("click", handleManualLoad);
    }

    if (els.btnUnlock) {
      els.btnUnlock.addEventListener("click", function () {
        if (!currentInvitation) return;
        var key = els.lockKey ? els.lockKey.value.trim() : "";
        if (!key) {
          setLockNotice("الرجاء إدخال مفتاح المضيف للمتابعة.", "error");
          return;
        }
        if (key === currentInvitation.owner_key) {
          isUnlocked = true;
          loadRsvps();
        } else {
          setLockNotice("مفتاح المضيف غير صحيح. يرجى المحاولة مرة أخرى.", "error");
        }
      });
    }

    if (els.btnBackToSelector) {
      els.btnBackToSelector.addEventListener("click", function () {
        hideAllViews();
        if (els.selector) els.selector.hidden = false;
        setLockNotice("");
      });
    }

    if (els.btnCopyLink) {
      els.btnCopyLink.addEventListener("click", copyInviteLink);
    }

    if (els.filterChips) {
      els.filterChips.addEventListener("click", function (event) {
        var chip = event.target.closest ? event.target.closest("[data-filter]") : null;
        if (!chip) return;
        var chips = els.filterChips.querySelectorAll("[data-filter]");
        chips.forEach(function (c) {
          c.classList.toggle("is-active", c === chip);
        });
        filter = chip.getAttribute("data-filter") || "all";
        renderRsvpList();
      });
    }

    if (els.searchInput) {
      els.searchInput.addEventListener("input", function () {
        search = (els.searchInput.value || "").trim();
        renderRsvpList();
        renderCongrats();
      });
    }
  }

  /* ==========================================================================
     11. بدء التشغيل
     ========================================================================== */

  function init() {
    bindEvents();

    if (!CFG) {
      showFallback("تعذّر تحميل المكونات", "حدث خطأ في تحميل js/config.js. يرجى إعادة تحميل الصفحة.");
      return;
    }

    populateSelector();

    var params = getUrlParams();
    if (params.slug) {
      setLoading(true);
      hideAllViews();
      loadInvitation(params.slug);
    } else {
      hideAllViews();
      if (els.selector) els.selector.hidden = false;
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
