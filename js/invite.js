/**
 * دعوة — صفحة الدعوة للضيوف (Guest Invitation)
 * js/invite.js — Stage 3
 *
 * المسؤوليات:
 * 1. قراءة ?slug=... وجلب الدعوة عبر getInvitationBySlug من js/config.js.
 * 2. تطبيق القالب واللون والخط والقيم الافتراضية على بطاقة .invite-card.
 * 3. تشغيل العداد التنازلي الحي عند تفعيل show_countdown ووجود موعد قادم.
 * 4. أزرار الخريطة وإضافة الموعد إلى التقويم (Google Calendar + ملف ics).
 * 5. إرسال تأكيد الحضور ورسالة التهنئة مع تحقق وحماية من التكرار.
 * 6. عرض حالة بديلة واضحة عند غياب slug أو عدم العثور على الدعوة.
 */

(function () {
  "use strict";

  var CFG = window.DaawaConfig || window.daawaConfig || null;

  /* ==========================================================================
     1. مراجع العناصر
     ========================================================================== */

  var els = {
    loading: document.getElementById("inviteLoading"),
    fallback: document.getElementById("inviteFallback"),
    fallbackTitle: document.getElementById("fallbackTitle"),
    fallbackMessage: document.getElementById("fallbackMessage"),
    stage: document.getElementById("inviteStage"),

    card: document.getElementById("inviteCard"),
    cover: document.getElementById("inviteCover"),
    kicker: document.getElementById("inviteKicker"),
    monogram: document.getElementById("inviteMonogram"),
    coverNote: document.getElementById("inviteCoverNote"),
    hosts: document.getElementById("inviteHosts"),
    title: document.getElementById("inviteTitle"),
    subtitle: document.getElementById("inviteSubtitle"),
    dateRow: document.getElementById("inviteDateRow"),
    dateText: document.getElementById("inviteDateText"),
    timeText: document.getElementById("inviteTimeText"),
    venueRow: document.getElementById("inviteVenueRow"),
    venueText: document.getElementById("inviteVenueText"),

    countdown: document.getElementById("inviteCountdown"),
    days: document.getElementById("inviteDays"),
    hours: document.getElementById("inviteHours"),
    minutes: document.getElementById("inviteMinutes"),
    seconds: document.getElementById("inviteSeconds"),
    pastNote: document.getElementById("invitePastNote"),

    openMap: document.getElementById("btnOpenMap"),
    addCalendar: document.getElementById("btnAddCalendar"),
    downloadIcs: document.getElementById("btnDownloadIcs"),
    scrollRsvp: document.getElementById("btnScrollRsvp"),

    rsvpPanel: document.getElementById("rsvpPanel"),
    rsvpForm: document.getElementById("rsvpForm"),
    guestName: document.getElementById("guestName"),
    guestNameError: document.getElementById("guestNameError"),
    guestsWrap: document.getElementById("guestsCountWrap"),
    guestsCount: document.getElementById("guestsCount"),
    guestsCountError: document.getElementById("guestsCountError"),
    congrats: document.getElementById("congratsMessage"),
    submitBtn: document.getElementById("btnSubmitRsvp"),
    feedback: document.getElementById("rsvpFeedback"),

    success: document.getElementById("rsvpSuccess"),
    successTitle: document.getElementById("rsvpSuccessTitle"),
    successText: document.getElementById("rsvpSuccessText"),
    receipt: document.getElementById("rsvpReceipt")
  };

  /* ==========================================================================
     2. الحالة الداخلية
     ========================================================================== */

  var currentInvitation = null;
  var countdownTimer = null;
  var isSubmitting = false;
  var hasSubmitted = false;
  var googleCalendarUrl = "";
  var icsContent = "";

  /* ==========================================================================
     3. أدوات مساعدة
     ========================================================================== */

  function pad2(value) {
    return String(value).padStart(2, "0");
  }

  function toArabicDigits(value) {
    if (CFG && typeof CFG.toArabicDigits === "function") {
      return CFG.toArabicDigits(value);
    }
    return String(value);
  }

  function getSlugFromUrl() {
    try {
      var params = new URLSearchParams(window.location.search);
      return (params.get("slug") || "").trim();
    } catch (error) {
      return "";
    }
  }

  function setLoading(isLoading) {
    if (els.loading) els.loading.hidden = !isLoading;
  }

  function showFallback(title, message) {
    setLoading(false);
    if (els.stage) els.stage.hidden = true;
    if (els.loading) els.loading.hidden = true;
    if (els.fallback) els.fallback.hidden = false;

    if (title) {
      if (els.fallbackTitle) els.fallbackTitle.textContent = title;
      document.title = title + " | دعوة";
    }
    if (message && els.fallbackMessage) {
      els.fallbackMessage.textContent = message;
    }
  }

  function setFeedback(message, type) {
    if (!els.feedback) return;
    if (!message) {
      els.feedback.hidden = true;
      els.feedback.textContent = "";
      els.feedback.className = "rsvp-feedback";
      return;
    }
    els.feedback.textContent = message;
    els.feedback.className = "rsvp-feedback is-" + (type || "error");
    els.feedback.hidden = false;
  }

  function setFieldError(input, errorElement, message) {
    if (errorElement) {
      errorElement.textContent = message || "";
      errorElement.hidden = !message;
    }
    if (input) {
      if (message) {
        input.setAttribute("aria-invalid", "true");
      } else {
        input.removeAttribute("aria-invalid");
      }
    }
  }

  function clearFieldErrors() {
    setFieldError(els.guestName, els.guestNameError, "");
    setFieldError(els.guestsCount, els.guestsCountError, "");
    setFeedback("");
  }

  /* ==========================================================================
     4. تطبيق بيانات الدعوة على الواجهة
     ========================================================================== */

  function applyTheme(invitation) {
    var meta = CFG.getTemplateMeta(invitation.template_type);

    if (els.card) {
      els.card.classList.remove("theme-wedding", "theme-birthday", "theme-graduation", "theme-event");
      els.card.classList.add(meta.themeClass);
      els.card.style.setProperty("--inv-primary", invitation.theme_color);
      els.card.style.setProperty("--inv-soft", CFG.withAlpha(invitation.theme_color, 0.12));

      var fontStack = '"' + invitation.font_family + '", "Cairo", sans-serif';
      els.card.style.setProperty("--inv-font", fontStack);
      els.card.style.setProperty("--inv-display-font", fontStack);
    }

    if (els.stage) {
      els.stage.style.setProperty("--guest-accent", invitation.theme_color);
      els.stage.style.setProperty(
        "--guest-accent-soft",
        CFG.withAlpha(invitation.theme_color, 0.12)
      );
    }

    var themeMeta = document.querySelector('meta[name="theme-color"]');
    if (themeMeta) themeMeta.setAttribute("content", invitation.theme_color);
  }

  function applyCoverImage(invitation) {
    if (!els.cover) return;
    var coverUrl = invitation.cover_image_url;

    if (coverUrl) {
      els.cover.style.backgroundImage =
        'linear-gradient(rgba(9, 15, 30, 0.4), rgba(9, 15, 30, 0.68)), url("' + coverUrl + '")';
      els.cover.style.backgroundSize = "cover";
      els.cover.style.backgroundPosition = "center";
      els.cover.style.color = "#ffffff";
    } else {
      els.cover.style.backgroundImage = "";
      els.cover.style.backgroundSize = "";
      els.cover.style.backgroundPosition = "";
      els.cover.style.color = "";
    }
  }

  function applyActions(invitation) {
    var eventDate = CFG.getEventDate(invitation);

    /* الخريطة */
    if (els.openMap) {
      if (invitation.map_url) {
        els.openMap.href = invitation.map_url;
        els.openMap.hidden = false;
      } else {
        els.openMap.removeAttribute("href");
        els.openMap.hidden = true;
      }
    }

    /* التقويم */
    if (eventDate) {
      googleCalendarUrl = buildGoogleCalendarUrl(invitation, eventDate);
      icsContent = buildIcsContent(invitation, eventDate);

      if (els.addCalendar) {
        els.addCalendar.href = googleCalendarUrl;
        els.addCalendar.hidden = false;
      }
      if (els.downloadIcs) els.downloadIcs.hidden = false;
    } else {
      googleCalendarUrl = "";
      icsContent = "";
      if (els.addCalendar) els.addCalendar.hidden = true;
      if (els.downloadIcs) els.downloadIcs.hidden = true;
    }
  }

  function populate(invitation) {
    var meta = CFG.getTemplateMeta(invitation.template_type);

    applyTheme(invitation);
    applyCoverImage(invitation);

    document.title = (invitation.title || "دعوة") + " | دعوة";

    var description = document.querySelector('meta[name="description"]');
    if (description && invitation.title) {
      description.setAttribute(
        "content",
        invitation.title + " — " + (invitation.subtitle || "دعوة إلكترونية") + ". تأكيد الحضور عبر دعوة."
      );
    }

    if (els.kicker) els.kicker.textContent = meta.kicker;
    if (els.monogram) {
      els.monogram.textContent = CFG.deriveMonogram(invitation.title, invitation.template_type);
    }
    if (els.coverNote) els.coverNote.textContent = meta.coverNote;

    if (els.hosts) {
      els.hosts.textContent = invitation.hosts;
      els.hosts.hidden = !invitation.hosts;
    }

    if (els.title) els.title.textContent = invitation.title || "دعوة";

    if (els.subtitle) {
      els.subtitle.textContent = invitation.subtitle;
      els.subtitle.hidden = !invitation.subtitle;
    }

    /* التاريخ والوقت */
    var dateLabel = CFG.formatArabicDate(invitation.event_date);
    if (els.dateText) els.dateText.textContent = dateLabel;
    if (els.dateRow) els.dateRow.hidden = !dateLabel;

    var timeLabel = CFG.formatArabicTime(invitation.event_time);
    if (els.timeText) {
      els.timeText.textContent = timeLabel ? "(" + timeLabel + ")" : "";
      els.timeText.hidden = !timeLabel;
    }

    /* المكان */
    if (els.venueText) els.venueText.textContent = invitation.venue_name;
    if (els.venueRow) els.venueRow.hidden = !invitation.venue_name;

    applyActions(invitation);
    setupCountdown(invitation);

    if (els.stage) els.stage.hidden = false;
    setLoading(false);
  }

  /* ==========================================================================
     5. العداد التنازلي
     ========================================================================== */

  function stopCountdown() {
    if (countdownTimer) {
      clearInterval(countdownTimer);
      countdownTimer = null;
    }
  }

  function renderCountdownParts(parts) {
    if (els.days) els.days.textContent = CFG.formatCountdownPart(parts.days);
    if (els.hours) els.hours.textContent = CFG.formatCountdownPart(parts.hours);
    if (els.minutes) els.minutes.textContent = CFG.formatCountdownPart(parts.minutes);
    if (els.seconds) els.seconds.textContent = CFG.formatCountdownPart(parts.seconds);
  }

  function setupCountdown(invitation) {
    stopCountdown();

    if (!els.countdown) return;

    var eventDate = CFG.getEventDate(invitation);
    var showCountdown = Boolean(invitation.show_countdown) && Boolean(eventDate);

    if (!showCountdown) {
      els.countdown.hidden = true;
      if (els.pastNote) {
        els.pastNote.hidden = !(eventDate && eventDate.getTime() < Date.now());
      }
      return;
    }

    function tick() {
      var parts = CFG.getCountdownParts(eventDate);

      if (parts.expired) {
        stopCountdown();
        els.countdown.hidden = true;
        if (els.pastNote) {
          els.pastNote.textContent = "انتهت هذه المناسبة — شكرًا لكل من شاركنا فرحتها.";
          els.pastNote.hidden = false;
        }
        return;
      }

      renderCountdownParts(parts);
      els.countdown.hidden = false;
      if (els.pastNote) els.pastNote.hidden = true;
    }

    tick();
    if (!els.countdown.hidden) {
      countdownTimer = setInterval(tick, 1000);
    }
  }

  /* ==========================================================================
     6. إضافة الموعد إلى التقويم
     ========================================================================== */

  function formatGoogleDate(date) {
    return (
      date.getFullYear() +
      pad2(date.getMonth() + 1) +
      pad2(date.getDate()) +
      "T" +
      pad2(date.getHours()) +
      pad2(date.getMinutes()) +
      "00"
    );
  }

  function buildGoogleCalendarUrl(invitation, startDate) {
    var endDate = new Date(startDate.getTime() + 2 * 60 * 60 * 1000);

    var details = [];
    if (invitation.subtitle) details.push(invitation.subtitle);
    if (invitation.hosts) details.push("الداعون: " + invitation.hosts);
    if (invitation.map_url) details.push("الموقع: " + invitation.map_url);
    details.push("دعوة إلكترونية من منصة دعوة");

    var params = [
      "action=TEMPLATE",
      "text=" + encodeURIComponent(invitation.title || "دعوة"),
      "dates=" + formatGoogleDate(startDate) + "/" + formatGoogleDate(endDate),
      "ctz=Africa/Cairo",
      "details=" + encodeURIComponent(details.join("\n")),
      "location=" + encodeURIComponent(invitation.venue_name || "")
    ];

    return "https://calendar.google.com/calendar/render?" + params.join("&");
  }

  function escapeIcsText(value) {
    return String(value === null || typeof value === "undefined" ? "" : value)
      .replace(/\\/g, "\\\\")
      .replace(/\r?\n/g, "\\n")
      .replace(/;/g, "\\;")
      .replace(/,/g, "\\,");
  }

  function foldIcsLine(line) {
    var result = "";
    var remaining = line;
    while (remaining.length > 73) {
      result += remaining.slice(0, 73) + "\r\n ";
      remaining = remaining.slice(73);
    }
    return result + remaining;
  }

  function formatIcsDate(date) {
    /* وقت محلي عائم (floating) حتى يعرضه تقويم كل ضيف بتوقيته المحلي */
    return (
      date.getFullYear() +
      pad2(date.getMonth() + 1) +
      pad2(date.getDate()) +
      "T" +
      pad2(date.getHours()) +
      pad2(date.getMinutes()) +
      "00"
    );
  }

  function formatIcsStamp(date) {
    return date.toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
  }

  function buildIcsContent(invitation, startDate) {
    var endDate = new Date(startDate.getTime() + 2 * 60 * 60 * 1000);
    var description = [];
    if (invitation.subtitle) description.push(invitation.subtitle);
    if (invitation.hosts) description.push("الداعون: " + invitation.hosts);
    description.push("دعوة إلكترونية من منصة دعوة");

    var lines = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//Daawa//Invitation//AR",
      "CALSCALE:GREGORIAN",
      "METHOD:PUBLISH",
      "BEGIN:VEVENT",
      "UID:" + escapeIcsText(invitation.id || invitation.slug || "invitation") + "@daawa",
      "DTSTAMP:" + formatIcsStamp(new Date()),
      "DTSTART:" + formatIcsDate(startDate),
      "DTEND:" + formatIcsDate(endDate),
      "SUMMARY:" + escapeIcsText(invitation.title || "دعوة"),
      "DESCRIPTION:" + escapeIcsText(description.join("\n")),
      "LOCATION:" + escapeIcsText(invitation.venue_name || ""),
      "END:VEVENT",
      "END:VCALENDAR"
    ];

    return lines.map(foldIcsLine).join("\r\n") + "\r\n";
  }

  function downloadIcs() {
    if (!icsContent) return;

    try {
      var blob = new Blob([icsContent], { type: "text/calendar;charset=utf-8" });
      var url = URL.createObjectURL(blob);
      var link = document.createElement("a");
      link.href = url;
      link.download = (currentInvitation && currentInvitation.slug ? currentInvitation.slug : "invitation") + ".ics";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.setTimeout(function () {
        URL.revokeObjectURL(url);
      }, 1500);
    } catch (error) {
      console.warn("[invite] تعذّر إنشاء ملف التقويم:", error);
      setFeedback("تعذّر إنشاء ملف التقويم على هذا المتصفح.", "error");
    }
  }

  /* ==========================================================================
     7. تأكيد الحضور (RSVP)
     ========================================================================== */

  function getSelectedStatus() {
    var selected = document.querySelector('input[name="status"]:checked');
    return selected && selected.value === "declining" ? "declining" : "attending";
  }

  function syncGuestsVisibility() {
    var isAttending = getSelectedStatus() === "attending";
    if (els.guestsWrap) els.guestsWrap.hidden = !isAttending;
  }

  function setSubmitting(isBusy) {
    if (!els.submitBtn) return;
    els.submitBtn.disabled = isBusy;
    var label = els.submitBtn.querySelector("span");
    if (label) {
      label.textContent = isBusy ? "جارٍ إرسال ردك…" : "تأكيد الحضور";
    }
  }

  function showRsvpSuccess(rsvp, alreadySubmitted) {
    if (!els.rsvpForm || !els.success) return;

    els.rsvpForm.hidden = true;
    els.success.hidden = false;
    setFeedback("");

    var isAttending = rsvp && rsvp.status === "attending";
    var guestName = (rsvp && rsvp.guest_name) || "ضيفنا الكريم";
    var guestsCount = rsvp && rsvp.guests_count ? rsvp.guests_count : 1;

    if (els.successTitle) {
      els.successTitle.textContent = alreadySubmitted
        ? "لقد أكدت ردك مسبقًا"
        : isAttending
          ? "تم تأكيد حضورك"
          : "تم تسجيل اعتذارك";
    }

    if (els.successText) {
      if (alreadySubmitted) {
        els.successText.textContent = isAttending
          ? "سجّلنا حضور " + guestName + " سابقًا. ننتظر تشريفكم، وإن احتجت تعديل الرد تواصل مع مضيف الدعوة."
          : "سجّلنا اعتذار " + guestName + " سابقًا. شكرًا لإعلامنا، وإن تغيّرت ظروفك تواصل مع مضيف الدعوة.";
      } else if (isAttending) {
        els.successText.textContent =
          "شكرًا " + guestName + "! سعداء بحضورك، وقد سجّلنا " +
          toArabicDigits(guestsCount) +
          (guestsCount === 1 ? " مقعدًا باسمك." : " مقاعد باسمك.");
      } else {
        els.successText.textContent =
          "شكرًا " + guestName + " لإعلامنا. سنفتقد وجودك، ونتمنى لك التوفيق.";
      }
    }

    if (els.receipt) {
      els.receipt.textContent = isAttending
        ? "الحالة: حضور — عدد الأشخاص: " + toArabicDigits(guestsCount)
        : "الحالة: اعتذار عن الحضور";
    }

    if (els.success.scrollIntoView) {
      els.success.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }

  function readRsvpForm() {
    var status = getSelectedStatus();
    var guests = parseInt(els.guestsCount ? els.guestsCount.value : "1", 10);
    if (isNaN(guests)) guests = 1;

    return {
      invitation_id: currentInvitation.id,
      guest_name: els.guestName ? els.guestName.value.trim() : "",
      status: status,
      guests_count: status === "attending" ? guests : 0,
      congrats_message:
        els.congrats && els.congrats.value.trim() ? els.congrats.value.trim() : null
    };
  }

  function validateRsvpForm() {
    clearFieldErrors();
    var isValid = true;
    var status = getSelectedStatus();
    var name = els.guestName ? els.guestName.value.trim() : "";

    if (name.length < 2) {
      setFieldError(els.guestName, els.guestNameError, "يرجى كتابة اسمك (حرفان على الأقل).");
      isValid = false;
    }

    if (status === "attending") {
      var guests = parseInt(els.guestsCount ? els.guestsCount.value : "", 10);
      if (isNaN(guests) || guests < 1 || guests > 20) {
        setFieldError(els.guestsCount, els.guestsCountError, "عدد الحضور يجب أن يكون بين ١ و ٢٠.");
        isValid = false;
      }
    }

    if (!isValid) {
      setFeedback("يرجى تصحيح الحقول المطلوبة قبل الإرسال.", "error");
      var firstInvalid = document.querySelector('[aria-invalid="true"]');
      if (firstInvalid) firstInvalid.focus();
    }

    return isValid;
  }

  function submitRsvp(event) {
    if (event) event.preventDefault();
    if (!currentInvitation || isSubmitting || hasSubmitted) return;

    if (!validateRsvpForm()) return;

    isSubmitting = true;
    setSubmitting(true);
    setFeedback("جارٍ إرسال ردك…", "success");

    CFG.submitRsvp(readRsvpForm()).then(
      function (savedRsvp) {
        hasSubmitted = true;
        isSubmitting = false;
        setSubmitting(false);
        CFG.rememberRsvpReceipt(currentInvitation.id, savedRsvp);
        showRsvpSuccess(savedRsvp, false);
      },
      function (error) {
        console.error(error);
        isSubmitting = false;
        setSubmitting(false);
        setFeedback(
          "تعذّر إرسال ردك: " +
            (error && error.message ? error.message : "يرجى المحاولة مرة أخرى بعد قليل."),
          "error"
        );
      }
    );
  }

  function restoreRsvpIfSubmitted(invitation) {
    var receipt = CFG.getRsvpReceipt(invitation.id);
    if (!receipt) return;
    hasSubmitted = true;
    showRsvpSuccess(receipt, true);
  }

  /* ==========================================================================
     8. ربط الأحداث
     ========================================================================== */

  function bindEvents() {
    document.querySelectorAll('input[name="status"]').forEach(function (radio) {
      radio.addEventListener("change", function () {
        syncGuestsVisibility();
        setFieldError(els.guestsCount, els.guestsCountError, "");
      });
    });

    if (els.guestName) {
      els.guestName.addEventListener("input", function () {
        if (els.guestName.value.trim().length >= 2) {
          setFieldError(els.guestName, els.guestNameError, "");
        }
      });
    }

    if (els.guestsCount) {
      els.guestsCount.addEventListener("input", function () {
        setFieldError(els.guestsCount, els.guestsCountError, "");
      });
    }

    if (els.rsvpForm) {
      els.rsvpForm.addEventListener("submit", submitRsvp);
    }

    if (els.scrollRsvp) {
      els.scrollRsvp.addEventListener("click", function () {
        if (!els.rsvpPanel) return;
        els.rsvpPanel.scrollIntoView({ behavior: "smooth", block: "start" });
        var firstField = els.rsvpForm && !els.rsvpForm.hidden ? els.guestName : null;
        if (firstField) {
          window.setTimeout(function () {
            firstField.focus({ preventScroll: true });
          }, 420);
        }
      });
    }

    if (els.addCalendar) {
      els.addCalendar.addEventListener("click", function (event) {
        if (!googleCalendarUrl) {
          event.preventDefault();
          return;
        }
        /* متصفحات سطح المكتب تفتح الرابط في تبويب جديد عبر target=_blank */
      });
    }

    if (els.downloadIcs) {
      els.downloadIcs.addEventListener("click", downloadIcs);
    }
  }

  /* ==========================================================================
     9. بدء التشغيل
     ========================================================================== */

  function init() {
    bindEvents();

    if (!CFG) {
      console.error("[invite] js/config.js غير محمّل.");
      showFallback(
        "تعذّر تحميل الدعوة",
        "حدث خطأ في تحميل مكوّنات المنصة. يرجى إعادة تحميل الصفحة، أو التواصل مع مُنشئ الدعوة."
      );
      return;
    }

    var slug = getSlugFromUrl();

    if (!slug) {
      showFallback(
        "رابط الدعوة غير مكتمل",
        "هذا الرابط لا يحتوي على معرّف الدعوة (slug). اطلب الرابط الصحيح من مُنشئ الدعوة، أو أنشئ دعوتك الخاصة."
      );
      return;
    }

    setLoading(true);

    CFG.getInvitationBySlug(slug).then(
      function (invitation) {
        if (!invitation) {
          showFallback(
            "لم نجد هذه الدعوة",
            "قد يكون الرابط غير صحيح أو أن الدعوة حُذفت. تأكد من الرابط الذي وصلك، أو اطلب رابطًا جديدًا من مُنشئ الدعوة."
          );
          return;
        }

        currentInvitation = invitation;
        populate(invitation);
        syncGuestsVisibility();
        restoreRsvpIfSubmitted(invitation);
      },
      function (error) {
        console.error(error);
        showFallback(
          "تعذّر تحميل الدعوة",
          "حدث خطأ غير متوقع أثناء جلب بيانات الدعوة. يرجى إعادة تحميل الصفحة والمحاولة مرة أخرى."
        );
      }
    );
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
