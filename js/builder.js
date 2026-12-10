/**
 * دعوة — منطق مصمم الدعوات والمعاينة الحية
 * Interactive Invitation Builder — Stage 2 (مُكتمل ومُصلَّح)
 *
 * يعالج هذا الملف:
 * 1. تعريف القوالب الأربعة والتنويعات (variants) وقيمها الافتراضية.
 * 2. قراءة معلمات الرابط ?template=...&variant=... وتطبيقها بأمان.
 * 3. ربط كل حقول الدعوة بالمعاينة الحية لحظيًا:
 *    theme_color / font_family / title / subtitle / hosts / event_date /
 *    event_time / venue_name / map_url / cover_image_url / show_countdown.
 * 4. تبديل العرض بين «التعديل» و«المعاينة» على شاشات الجوال.
 * 5. قسم واضح «قريبًا في التحديث القادم» لحقلي media_url
 *    و allow_post_event_photos مع حفظهما في بنية البيانات.
 * 6. النشر: slug و owner_key فريدان، حفظ عبر saveInvitation من js/config.js،
 *    وعرض روابط قابلة للنسخ لصفحتي الدعوة ولوحة التحكم.
 */

(function () {
  "use strict";

  /* ==========================================================================
     1. بيانات القوالب الافتراضية والخيارات (Presets)
     ========================================================================== */

  var TEMPLATE_PRESETS = {
    wedding: {
      type: "wedding",
      themeClass: "theme-wedding",
      defaultColor: "#a9586b",
      defaultFont: "Amiri",
      kicker: "دعوة زفاف",
      monogram: "ن & س",
      coverNote: "بكل الحب والفرح",
      badge: "زفاف",
      variants: {
        classic: {
          title: "نورة & سعد",
          subtitle: "لحضور حفل زفافهما المبارك",
          hosts: "عائلة آل سعود وعائلة آل ناصر",
          venue_name: "قاعة قصر الأفراح — الرياض",
          color: "#a9586b",
          font: "Amiri"
        },
        garden: {
          title: "ليان & فيصل",
          subtitle: "لحضور حفل زفافهما في الهواء الطلق",
          hosts: "عائلة المهيدب وعائلة الشريف",
          venue_name: "منتجع الواحة الخضراء — جدة",
          color: "#9d4b5f",
          font: "Amiri"
        }
      }
    },
    birthday: {
      type: "birthday",
      themeClass: "theme-birthday",
      defaultColor: "#e8590c",
      defaultFont: "Baloo Bhaijaan 2",
      kicker: "عيد ميلاد",
      monogram: "🎂",
      coverNote: "سنة أحلى وأجمل",
      badge: "عيد ميلاد",
      variants: {
        confetti: {
          title: "ميلا تكمل ٧ سنوات",
          subtitle: "حفلة مليئة بالمرح والمفاجآت السعيدة",
          hosts: "أسرة ميلا",
          venue_name: "ملاهي السعادة وقاعة الألعاب — جدة",
          color: "#e8590c",
          font: "Baloo Bhaijaan 2"
        },
        stars: {
          title: "آدم ١٠ سنوات",
          subtitle: "حفلة عيد ميلاد بين النجوم والمغامرة",
          hosts: "عائلة آدم",
          venue_name: "صالة المغامرات — الرياض",
          color: "#d97706",
          font: "Baloo Bhaijaan 2"
        }
      }
    },
    graduation: {
      type: "graduation",
      themeClass: "theme-graduation",
      defaultColor: "#0f766e",
      defaultFont: "Reem Kufi",
      kicker: "حفل تخرج",
      monogram: "🎓",
      coverNote: "بعد تعب السنوات وفرحة الإنجاز",
      badge: "تخرج",
      variants: {
        "2026": {
          title: "عبدالله العتيبي",
          subtitle: "بمناسبة تخرجه من كلية الهندسة بتفوق",
          hosts: "عائلة العتيبي",
          venue_name: "مركز الفعاليات الجامعية — الرياض",
          color: "#0f766e",
          font: "Reem Kufi"
        },
        medical: {
          title: "د. سارة القحطاني",
          subtitle: "بمناسبة تخرجها ونيلها درجة البكالوريوس في الطب والجراحة",
          hosts: "عائلة القحطاني",
          venue_name: "فندق الريتز كارلتون — قاعة الحفلات",
          color: "#115e59",
          font: "Reem Kufi"
        }
      }
    },
    event: {
      type: "event",
      themeClass: "theme-event",
      defaultColor: "#4f46e5",
      defaultFont: "Almarai",
      kicker: "دعوة فعالية",
      monogram: "✨",
      coverNote: "انطلق معنا نحو المستقبل",
      badge: "فعاليات",
      variants: {
        summit: {
          title: "قمة الإبداع والتقنية ٢٠٢٦",
          subtitle: "يوم كامل من ورش العمل والريادة والفرص الاستثمارية",
          hosts: "مبادرة رواد الأعمال",
          venue_name: "مركز الملك عبدالله المالي — الرياض",
          color: "#4f46e5",
          font: "Almarai"
        },
        launch: {
          title: "إطلاق تجربة نُور الرقمية",
          subtitle: "أمسية استعراضية وتجربة تفاعلية مباشرة مع المؤسسين",
          hosts: "شركة نُور للحلول الذكية",
          venue_name: "قاعة الابتكار الرقمي — جدة",
          color: "#3b82f6",
          font: "Almarai"
        }
      }
    }
  };

  var DEFAULT_LEAD_DAYS = 45;

  /* ==========================================================================
     2. عناصر الواجهة (DOM Elements)
     ========================================================================== */

  var form = document.getElementById("builderForm");
  var templateRadios = document.querySelectorAll('input[name="template_type"]');
  var templateCards = document.querySelectorAll(".template-radio-card");
  var colorInput = document.getElementById("theme_color");
  var colorPresetBtns = document.querySelectorAll(".color-preset-btn");
  var fontSelect = document.getElementById("font_family");
  var titleInput = document.getElementById("title");
  var subtitleInput = document.getElementById("subtitle");
  var hostsInput = document.getElementById("hosts");
  var dateInput = document.getElementById("event_date");
  var timeInput = document.getElementById("event_time");
  var venueInput = document.getElementById("venue_name");
  var mapInput = document.getElementById("map_url");
  var coverImageInput = document.getElementById("cover_image_url");
  var countdownCheckbox = document.getElementById("show_countdown");
  var mediaUrlInput = document.getElementById("media_url");
  var allowPhotosCheckbox = document.getElementById("allow_post_event_photos");

  /* عناصر المعاينة الحية */
  var liveCard = document.getElementById("liveCard");
  var liveCover = document.getElementById("liveCover");
  var liveKicker = document.getElementById("liveKicker");
  var liveMonogram = document.getElementById("liveMonogram");
  var liveCoverNote = document.getElementById("liveCoverNote");
  var liveHosts = document.getElementById("liveHosts");
  var liveTitle = document.getElementById("liveTitle");
  var liveSubtitle = document.getElementById("liveSubtitle");
  var liveDateText = document.getElementById("liveDateText");
  var liveTimeText = document.getElementById("liveTimeText");
  var liveVenueText = document.getElementById("liveVenueText");
  var liveMapLink = document.getElementById("liveMapLink");
  var liveCountdownBlock = document.getElementById("liveCountdownBlock");
  var liveDays = document.getElementById("liveDays");
  var liveHours = document.getElementById("liveHours");
  var liveMinutes = document.getElementById("liveMinutes");
  var liveSeconds = document.getElementById("liveSeconds");
  var previewThemeBadge = document.getElementById("previewThemeBadge");

  /* أدوات التبديل للشاشات الصغيرة */
  var builderLayout = document.getElementById("builderLayout");
  var btnViewEditor = document.getElementById("btnViewEditor");
  var btnViewPreview = document.getElementById("btnViewPreview");

  /* النافذة المنبثقة للنتائج */
  var publishModal = document.getElementById("publishModal");
  var inviteLinkInput = document.getElementById("inviteLinkInput");
  var dashboardLinkInput = document.getElementById("dashboardLinkInput");
  var btnGoToInvite = document.getElementById("btnGoToInvite");
  var btnCloseModal = document.getElementById("btnCloseModal");
  var publishFeedback = document.getElementById("publishFeedback");
  var storageModeNote = document.getElementById("storageModeNote");
  var btnPublish = document.getElementById("btnPublish");

  var countdownInterval = null;
  var isPublishing = false;
  var lastFocusedElement = null;

  /* ==========================================================================
     3. أدوات مساعدة (Helpers)
     ========================================================================== */

  function getConfig() {
    return window.DaawaConfig || window.daawaConfig || null;
  }

  function pad2(value) {
    return String(value).padStart(2, "0");
  }

  function toISODate(date) {
    return date.getFullYear() + "-" + pad2(date.getMonth() + 1) + "-" + pad2(date.getDate());
  }

  function addDays(date, days) {
    var copy = new Date(date.getTime());
    copy.setDate(copy.getDate() + days);
    return copy;
  }

  function formatArabicDate(dateStr) {
    var config = getConfig();
    if (config && typeof config.formatArabicDate === "function") {
      return config.formatArabicDate(dateStr, "حدد تاريخ المناسبة") || "حدد تاريخ المناسبة";
    }

    if (!dateStr) return "حدد تاريخ المناسبة";
    var parts = dateStr.split("-");
    if (parts.length !== 3) return dateStr;

    var date = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    if (isNaN(date.getTime())) return dateStr;

    var days = ["الأحد", "الإثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];
    var months = [
      "يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو",
      "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"
    ];
    return days[date.getDay()] + " " + date.getDate() + " " + months[date.getMonth()] + " " + date.getFullYear();
  }

  function formatArabicTime(timeStr) {
    var config = getConfig();
    if (config && typeof config.formatArabicTime === "function") {
      return config.formatArabicTime(timeStr);
    }
    if (!timeStr) return "";
    var parts = timeStr.split(":");
    if (parts.length < 2) return "";
    var hours = parseInt(parts[0], 10);
    var period = hours >= 12 ? "مساءً" : "صباحًا";
    return "(" + (hours % 12 || 12) + ":" + parts[1] + " " + period + ")";
  }

  function extractMonogram(title, templateType) {
    var config = getConfig();
    if (config && typeof config.deriveMonogram === "function") {
      return config.deriveMonogram(title, templateType);
    }
    if (!title || !title.trim()) return TEMPLATE_PRESETS[templateType].monogram;
    var cleaned = title.trim();
    if (cleaned.indexOf("&") !== -1) {
      var halves = cleaned.split("&");
      var first = halves[0].trim().charAt(0);
      var second = (halves[1] || "").trim().charAt(0);
      if (first && second) return first + " & " + second;
    }
    var words = cleaned.split(/\s+/);
    return words[0].length <= 5 ? words[0] : words[0].charAt(0);
  }

  function safeUrl(value) {
    var config = getConfig();
    if (config && typeof config.safeUrl === "function") {
      return config.safeUrl(value);
    }
    var raw = (value || "").trim();
    return /^https?:\/\//i.test(raw) ? raw : "";
  }

  function normalizeTemplateKey(key) {
    return Object.prototype.hasOwnProperty.call(TEMPLATE_PRESETS, key) ? key : "wedding";
  }

  function getSelectedTemplateKey() {
    var selected = document.querySelector('input[name="template_type"]:checked');
    return selected && TEMPLATE_PRESETS[selected.value] ? selected.value : "wedding";
  }

  function getVariantKeys(templateKey) {
    var preset = TEMPLATE_PRESETS[normalizeTemplateKey(templateKey)];
    return preset && preset.variants ? Object.keys(preset.variants) : [];
  }

  function setFeedback(message, type) {
    if (!publishFeedback) return;
    publishFeedback.textContent = message || "";
    publishFeedback.className = "builder-form-note" + (type ? " is-" + type : "");
  }

  /* ==========================================================================
     4. قراءة معلمات الرابط (URL Parameters)
     ========================================================================== */

  function getUrlParams() {
    var params = new URLSearchParams(window.location.search);
    var templateParam = (params.get("template") || "").trim().toLowerCase();
    var variantParam = (params.get("variant") || "").trim();

    var templateKey = Object.prototype.hasOwnProperty.call(TEMPLATE_PRESETS, templateParam)
      ? templateParam
      : "wedding";

    var validVariant =
      variantParam && getVariantKeys(templateKey).indexOf(variantParam) !== -1
        ? variantParam
        : null;

    return { template: templateKey, variant: validVariant };
  }

  /* ==========================================================================
     5. العداد التنازلي في المعاينة
     ========================================================================== */

  function updateCountdown() {
    if (!countdownCheckbox || !countdownCheckbox.checked || !dateInput.value) {
      return;
    }

    if (!liveDays || !liveHours || !liveMinutes || !liveSeconds) return;

    var timeVal = timeInput.value || "20:00";
    var targetDate = new Date(dateInput.value + "T" + timeVal + ":00");
    var diff = targetDate.getTime() - Date.now();

    if (isNaN(diff) || diff <= 0) {
      liveDays.textContent = "00";
      liveHours.textContent = "00";
      liveMinutes.textContent = "00";
      liveSeconds.textContent = "00";
      return;
    }

    var totalSeconds = Math.floor(diff / 1000);
    liveDays.textContent = pad2(Math.floor(totalSeconds / 86400));
    liveHours.textContent = pad2(Math.floor((totalSeconds % 86400) / 3600));
    liveMinutes.textContent = pad2(Math.floor((totalSeconds % 3600) / 60));
    liveSeconds.textContent = pad2(totalSeconds % 60);
  }

  function stopCountdownTimer() {
    if (countdownInterval) {
      clearInterval(countdownInterval);
      countdownInterval = null;
    }
  }

  function startCountdownTimer() {
    stopCountdownTimer();
    updateCountdown();
    countdownInterval = setInterval(updateCountdown, 1000);
  }

  function syncCountdownTimer() {
    var enabled = countdownCheckbox && countdownCheckbox.checked;
    if (enabled) {
      startCountdownTimer();
    } else {
      stopCountdownTimer();
    }
  }

  /* ==========================================================================
     6. تحديث المعاينة الحية فورًا (Live Preview Updater)
     ========================================================================== */

  function applyCoverImage() {
    if (!liveCover) return;

    var coverUrl = safeUrl(coverImageInput ? coverImageInput.value : "");
    if (coverUrl) {
      liveCover.style.backgroundImage =
        'linear-gradient(rgba(0, 0, 0, 0.35), rgba(0, 0, 0, 0.55)), url("' + coverUrl + '")';
      liveCover.style.backgroundSize = "cover";
      liveCover.style.backgroundPosition = "center";
      liveCover.style.color = "#ffffff";
    } else {
      liveCover.style.backgroundImage = "";
      liveCover.style.backgroundSize = "";
      liveCover.style.backgroundPosition = "";
      liveCover.style.color = "";
    }
  }

  function updateLivePreview() {
    if (!liveCard) return;

    var templateKey = getSelectedTemplateKey();
    var preset = TEMPLATE_PRESETS[templateKey];

    /* 1. تطبيق الثيم */
    liveCard.classList.remove("theme-wedding", "theme-birthday", "theme-graduation", "theme-event");
    liveCard.classList.add(preset.themeClass);

    if (previewThemeBadge) {
      previewThemeBadge.textContent = preset.badge;
    }

    /* 2. اللون المخصص والخط */
    var currentColor = ((colorInput && colorInput.value) || preset.defaultColor).toLowerCase();
    liveCard.style.setProperty("--inv-primary", currentColor);

    if (getConfig() && typeof getConfig().withAlpha === "function") {
      liveCard.style.setProperty("--inv-soft", getConfig().withAlpha(currentColor, 0.12));
    }

    var currentFont = (fontSelect && fontSelect.value) || preset.defaultFont;
    var fontStack = '"' + currentFont + '", "Cairo", sans-serif';
    liveCard.style.setProperty("--inv-font", fontStack);
    liveCard.style.setProperty("--inv-display-font", fontStack);

    /* 3. النصوص */
    var titleVal = titleInput ? titleInput.value.trim() : "";
    var subtitleVal = subtitleInput ? subtitleInput.value.trim() : "";
    var hostsVal = hostsInput ? hostsInput.value.trim() : "";

    if (liveTitle) liveTitle.textContent = titleVal || "عنوان الدعوة";
    if (liveSubtitle) liveSubtitle.textContent = subtitleVal;

    if (liveHosts) {
      liveHosts.textContent = hostsVal;
      liveHosts.style.display = hostsVal ? "block" : "none";
    }

    if (liveKicker) liveKicker.textContent = preset.kicker;
    if (liveMonogram) liveMonogram.textContent = extractMonogram(titleVal, templateKey);
    if (liveCoverNote) liveCoverNote.textContent = preset.coverNote;

    /* 4. التاريخ والوقت والمكان والخريطة */
    if (liveDateText) {
      liveDateText.textContent = formatArabicDate(dateInput ? dateInput.value : "");
    }

    if (liveTimeText) {
      var formattedTime = formatArabicTime(timeInput ? timeInput.value : "");
      liveTimeText.textContent = formattedTime;
      liveTimeText.style.display = formattedTime ? "inline" : "none";
    }

    if (liveVenueText) {
      liveVenueText.textContent = (venueInput && venueInput.value.trim()) || "مكان المناسبة";
    }

    var mapUrl = safeUrl(mapInput ? mapInput.value : "");
    if (liveMapLink) {
      if (mapUrl) {
        liveMapLink.href = mapUrl;
        liveMapLink.style.display = "inline-flex";
      } else {
        liveMapLink.removeAttribute("href");
        liveMapLink.style.display = "none";
      }
    }

    /* 5. صورة الغلاف */
    applyCoverImage();

    /* 6. العداد التنازلي */
    if (liveCountdownBlock) {
      liveCountdownBlock.style.display = countdownCheckbox && countdownCheckbox.checked ? "grid" : "none";
    }
    syncCountdownTimer();

    /* 7. تحديد زر اللون النشط */
    colorPresetBtns.forEach(function (btn) {
      var isMatching = (btn.dataset.color || "").toLowerCase() === currentColor;
      btn.classList.toggle("is-active", isMatching);
    });
  }

  /* ==========================================================================
     7. تطبيق إعداد مسبق لقالب أو تنويع (Apply Preset)
     ========================================================================== */

  function applyTemplatePreset(templateKey, variantKey) {
    var safeTemplateKey = normalizeTemplateKey(templateKey);
    var preset = TEMPLATE_PRESETS[safeTemplateKey];

    /* تحديد زر الراديو المطابق */
    var targetRadio = document.querySelector(
      'input[name="template_type"][value="' + safeTemplateKey + '"]'
    );
    if (targetRadio) targetRadio.checked = true;

    templateCards.forEach(function (card) {
      card.classList.toggle("is-active", card.dataset.template === safeTemplateKey);
    });

    /* اختيار التنويع المطلوب أو أول تنويع متاح */
    var variantKeys = preset.variants ? Object.keys(preset.variants) : [];
    var chosenVariant =
      variantKey && preset.variants && preset.variants[variantKey]
        ? preset.variants[variantKey]
        : variantKeys.length
          ? preset.variants[variantKeys[0]]
          : null;

    if (chosenVariant) {
      if (titleInput) titleInput.value = chosenVariant.title;
      if (subtitleInput) subtitleInput.value = chosenVariant.subtitle;
      if (hostsInput) hostsInput.value = chosenVariant.hosts;
      if (venueInput) venueInput.value = chosenVariant.venue_name;
      if (colorInput) colorInput.value = chosenVariant.color;
      if (fontSelect) fontSelect.value = chosenVariant.font;
    } else {
      if (colorInput) colorInput.value = preset.defaultColor;
      if (fontSelect) fontSelect.value = preset.defaultFont;
    }

    updateLivePreview();
  }

  /* ==========================================================================
     8. تبديل العرض (Editor / Preview) على الشاشات الصغيرة
     ========================================================================== */

  function setView(view) {
    if (!builderLayout) return;
    var isPreview = view === "preview";
    builderLayout.setAttribute("data-view", isPreview ? "preview" : "editor");

    if (btnViewEditor) {
      btnViewEditor.classList.toggle("is-active", !isPreview);
      btnViewEditor.setAttribute("aria-selected", isPreview ? "false" : "true");
    }
    if (btnViewPreview) {
      btnViewPreview.classList.toggle("is-active", isPreview);
      btnViewPreview.setAttribute("aria-selected", isPreview ? "true" : "false");
    }
  }

  /* ==========================================================================
     9. أحداث النموذج والمعاينة
     ========================================================================== */

  function setupEventListeners() {
    var liveInputs = [
      titleInput, subtitleInput, hostsInput, dateInput, timeInput,
      venueInput, mapInput, coverImageInput, fontSelect, colorInput
    ];

    liveInputs.forEach(function (input) {
      if (!input) return;
      input.addEventListener("input", updateLivePreview);
      input.addEventListener("change", updateLivePreview);
    });

    if (countdownCheckbox) {
      countdownCheckbox.addEventListener("change", updateLivePreview);
    }

    templateRadios.forEach(function (radio) {
      radio.addEventListener("change", function () {
        if (radio.checked) {
          applyTemplatePreset(radio.value, null);
        }
      });
    });

    colorPresetBtns.forEach(function (btn) {
      btn.addEventListener("click", function () {
        if (!colorInput) return;
        colorInput.value = btn.dataset.color;
        updateLivePreview();
      });
    });

    if (btnViewEditor) {
      btnViewEditor.addEventListener("click", function () {
        setView("editor");
      });
    }
    if (btnViewPreview) {
      btnViewPreview.addEventListener("click", function () {
        setView("preview");
      });
    }

    if (form) {
      form.addEventListener("submit", function (event) {
        event.preventDefault();
        if (isPublishing) return;
        handlePublish();
      });
    }

    document.querySelectorAll("[data-copy-target]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        copyLinkField(btn);
      });
    });

    if (btnCloseModal) {
      btnCloseModal.addEventListener("click", closePublishModal);
    }

    if (publishModal) {
      publishModal.addEventListener("click", function (event) {
        if (event.target === publishModal) closePublishModal();
      });
    }

    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && publishModal && !publishModal.hidden) {
        closePublishModal();
      }
    });
  }

  function copyLinkField(button) {
    var targetId = button.getAttribute("data-copy-target");
    var input = targetId ? document.getElementById(targetId) : null;
    if (!input || !input.value) return;

    var label = button.querySelector("span");
    var originalText = label ? label.textContent : "";

    function showCopyStatus(text) {
      if (!label) return;
      label.textContent = text;
      window.setTimeout(function () {
        label.textContent = originalText;
      }, 2200);
    }

    input.focus();
    input.select();
    input.setSelectionRange(0, input.value.length);

    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      navigator.clipboard.writeText(input.value).then(
        function () {
          showCopyStatus("تم النسخ!");
        },
        legacyCopy
      );
    } else {
      legacyCopy();
    }

    function legacyCopy() {
      var copied = false;
      try {
        copied = document.execCommand("copy");
      } catch (error) {
        copied = false;
      }
      /* حتى لو منع المتصفح النسخ التلقائي، النص محدد وجاهز للنسخ اليدوي */
      showCopyStatus(copied ? "تم النسخ!" : "تم التحديد");
    }
  }

  function openPublishModal() {
    if (!publishModal) return;
    lastFocusedElement = document.activeElement;
    publishModal.hidden = false;
    if (inviteLinkInput) {
      inviteLinkInput.focus();
      inviteLinkInput.select();
    }
  }

  function closePublishModal() {
    if (!publishModal) return;
    publishModal.hidden = true;

    var target =
      lastFocusedElement &&
      document.contains(lastFocusedElement) &&
      typeof lastFocusedElement.focus === "function"
        ? lastFocusedElement
        : btnPublish;

    if (target && typeof target.focus === "function") {
      target.focus();
    }
  }

  /* ==========================================================================
     10. الحفظ والنشر (Persistence & Publish)
     ========================================================================== */

  function getLocalInvitations() {
    try {
      var raw = window.localStorage.getItem("daawa_invitations");
      var parsed = raw ? JSON.parse(raw) : {};
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch (error) {
      return {};
    }
  }

  function slugExists(slug) {
    var store = getLocalInvitations();
    if (Array.isArray(store)) {
      return store.some(function (item) {
        return item && item.slug === slug;
      });
    }
    return Object.prototype.hasOwnProperty.call(store, slug);
  }

  function generateUniqueSlug(title) {
    var config = getConfig();
    var createSlug =
      config && typeof config.generateSlug === "function"
        ? function () {
            return config.generateSlug(title);
          }
        : function () {
            var base = (title || "invite")
              .trim()
              .toLowerCase()
              .replace(/[^\u0621-\u064A0-9a-zA-Z\s-_]/g, "")
              .replace(/\s+/g, "-")
              .substring(0, 24);
            return (
              (base || "invite") + "-" + Math.random().toString(36).substring(2, 8)
            );
          };

    var slug = createSlug();
    var attempts = 0;
    while (slugExists(slug) && attempts < 6) {
      slug = createSlug();
      attempts += 1;
    }
    return slug;
  }

  function generateOwnerKey() {
    var config = getConfig();
    if (config && typeof config.generateOwnerKey === "function") {
      return config.generateOwnerKey();
    }
    return "key_" + Math.random().toString(36).substring(2, 10) + Date.now().toString(36);
  }

  function createInvitationId() {
    var config = getConfig();
    if (config && typeof config.createId === "function") {
      return config.createId("inv");
    }
    return "inv_" + Date.now().toString(36) + Math.random().toString(36).substring(2, 7);
  }

  /**
   * حفظ احتياطي محلي متوافق تمامًا مع js/config.js
   * (يُستخدم فقط إذا لم تكن طبقة البيانات محمّلة لأي سبب).
   */
  function saveInvitationFallback(invitationData) {
    try {
      var storageKey = "daawa_invitations";
      var existing = JSON.parse(window.localStorage.getItem(storageKey) || "{}");
      if (Array.isArray(existing)) {
        existing = existing.filter(function (item) {
          return item && item.slug !== invitationData.slug;
        });
        existing.push(invitationData);
      } else {
        if (!existing || typeof existing !== "object") existing = {};
        existing[invitationData.slug] = invitationData;
      }
      window.localStorage.setItem(storageKey, JSON.stringify(existing));

      var myInvitationsKey = "daawa_my_invitations";
      var myList = JSON.parse(window.localStorage.getItem(myInvitationsKey) || "[]");
      if (!Array.isArray(myList)) myList = [];
      myList = myList.filter(function (item) {
        return item && item.slug !== invitationData.slug;
      });
      myList.unshift({
        slug: invitationData.slug,
        owner_key: invitationData.owner_key,
        title: invitationData.title,
        template_type: invitationData.template_type,
        created_at: invitationData.created_at
      });
      window.localStorage.setItem(myInvitationsKey, JSON.stringify(myList.slice(0, 60)));

      return Promise.resolve(invitationData);
    } catch (error) {
      console.warn("LocalStorage save warning:", error);
      return Promise.resolve(invitationData);
    }
  }

  /** يستدعي saveInvitation من js/config.js — المصدر الوحيد للحفظ */
  function saveInvitationRecord(invitationData) {
    var config = getConfig();
    if (config && typeof config.saveInvitation === "function") {
      return Promise.resolve(config.saveInvitation(invitationData));
    }
    if (typeof window.saveInvitation === "function") {
      return Promise.resolve(window.saveInvitation(invitationData));
    }
    return saveInvitationFallback(invitationData);
  }

  function buildBaseUrl() {
    var url = window.location.href.split("#")[0].split("?")[0];
    return url.replace(/[^/]*$/, "");
  }

  function setPublishButtonState(isBusy) {
    if (!btnPublish) return;
    btnPublish.disabled = isBusy;
    var label = btnPublish.querySelector("span");
    if (label) {
      label.textContent = isBusy ? "جارٍ الحفظ..." : "حفظ ونشر الدعوة";
    }
  }

  function validateForm() {
    if (!titleInput || !titleInput.value.trim()) {
      setFeedback("يرجى كتابة عنوان الدعوة الرئيسي.", "error");
      if (titleInput) titleInput.focus();
      return false;
    }
    if (!dateInput || !dateInput.value) {
      setFeedback("يرجى اختيار تاريخ المناسبة.", "error");
      if (dateInput) dateInput.focus();
      return false;
    }
    if (!venueInput || !venueInput.value.trim()) {
      setFeedback("يرجى كتابة اسم المكان أو القاعة.", "error");
      if (venueInput) venueInput.focus();
      return false;
    }
    return true;
  }

  function handlePublish() {
    if (isPublishing) return;
    setFeedback("", "");

    if (!validateForm()) return;

    var templateKey = getSelectedTemplateKey();
    var slug = generateUniqueSlug(titleInput.value);
    var ownerKey = generateOwnerKey();

    var invitationPayload = {
      id: createInvitationId(),
      slug: slug,
      owner_key: ownerKey,
      template_type: templateKey,
      theme_color: (colorInput && colorInput.value) || TEMPLATE_PRESETS[templateKey].defaultColor,
      font_family: (fontSelect && fontSelect.value) || "Cairo",
      title: titleInput.value.trim(),
      subtitle: subtitleInput.value.trim() || null,
      hosts: hostsInput.value.trim() || null,
      event_date: dateInput.value,
      event_time: timeInput.value || null,
      venue_name: venueInput.value.trim(),
      map_url: (mapInput && mapInput.value.trim()) || null,
      cover_image_url: (coverImageInput && coverImageInput.value.trim()) || null,
      show_countdown: Boolean(countdownCheckbox && countdownCheckbox.checked),
      media_url: (mediaUrlInput && mediaUrlInput.value.trim()) || null,
      allow_post_event_photos: Boolean(allowPhotosCheckbox && allowPhotosCheckbox.checked),
      created_at: new Date().toISOString()
    };

    isPublishing = true;
    setPublishButtonState(true);
    setFeedback("جارٍ حفظ الدعوة وإنشاء الروابط…", "");

    saveInvitationRecord(invitationPayload).then(
      function (savedRecord) {
        var saved = savedRecord || invitationPayload;
        var baseUrl = buildBaseUrl();
        var inviteUrl = baseUrl + "invite.html?slug=" + encodeURIComponent(saved.slug);
        var dashboardUrl =
          baseUrl +
          "dashboard.html?slug=" +
          encodeURIComponent(saved.slug) +
          "&key=" +
          encodeURIComponent(saved.owner_key);

        if (inviteLinkInput) inviteLinkInput.value = inviteUrl;
        if (dashboardLinkInput) dashboardLinkInput.value = dashboardUrl;
        if (btnGoToInvite) btnGoToInvite.href = inviteUrl;

        setFeedback("تم حفظ الدعوة بنجاح.", "success");
        openPublishModal();
      },
      function (error) {
        console.error(error);
        setFeedback(
          "تعذّر حفظ الدعوة: " + (error && error.message ? error.message : "يرجى المحاولة مرة أخرى."),
          "error"
        );
      }
    ).then(function () {
      isPublishing = false;
      setPublishButtonState(false);
    });
  }

  /* ==========================================================================
     11. بدء التشغيل الأولي (Initialization)
     ========================================================================== */

  function ensureFutureDefaultDate() {
    if (!dateInput) return;
    var value = dateInput.value;
    var current = value ? new Date(value + "T00:00:00") : null;
    var needsDefault = !value || isNaN(current.getTime()) || current.getTime() < Date.now();

    if (needsDefault) {
      dateInput.value = toISODate(addDays(new Date(), DEFAULT_LEAD_DAYS));
    }
  }

  function showStorageMode() {
    if (!storageModeNote) return;
    var config = getConfig();
    var configured = Boolean(config && typeof config.isSupabaseConfigured === "function" && config.isSupabaseConfigured());

    storageModeNote.hidden = false;
    storageModeNote.textContent = configured
      ? "متصل بـ Supabase — ستُحفظ الدعوة سحابيًا وتظهر لكل المدعوين."
      : "وضع التجربة: تُحفظ الدعوة في هذا المتصفح فقط. أضف مفاتيح Supabase في js/config.js للتفعيل السحابي.";
    storageModeNote.classList.toggle("is-cloud", configured);
  }

  function init() {
    setupEventListeners();

    var urlParams = getUrlParams();
    applyTemplatePreset(urlParams.template, urlParams.variant);

    ensureFutureDefaultDate();
    updateLivePreview();

    showStorageMode();
    setFeedback("", "");
    setView("editor");

    if (countdownCheckbox && countdownCheckbox.checked) {
      startCountdownTimer();
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
