/**
 * دعوة — طبقة البيانات والإعدادات المشتركة (Stage 3)
 * Daawa Data Layer
 *
 * يوفّر هذا الملف:
 *  1. إعدادات Supabase (عناوين مؤقتة يتم استبدالها بمفتاحك الحقيقي).
 *  2. طبقة بيانات موحّدة تعمل مع Supabase عند الإعداد،
 *     وتعود تلقائيًا إلى localStorage عند عدم الإعداد (fallback نظيف).
 *  3. الدوال المطلوبة: saveInvitation / getInvitationBySlug /
 *     submitRsvp / getRsvpsByInvitationId.
 *  4. دوال مساعدة للتاريخ والعداد التنازلي وتأمين الروابط والنصوص.
 *
 * ملاحظة: أسماء مفاتيح localStorage مطابقة تمامًا لما يستخدمه
 * js/builder.js (daawa_invitations / daawa_my_invitations) حتى تعمل
 * الدعوات التي أُنشئت في المرحلة 2 مع صفحات المرحلة 3 دون أي ترحيل.
 */
(function (global) {
  "use strict";

  /* ==========================================================================
     1. إعدادات Supabase — ضع بيانات مشروعك هنا لتفعيل الوضع السحابي
     ========================================================================== */

  var SUPABASE_URL = "https://nvbsoqlphixplbogmkoy.supabase.co"; // مثال: "https://nvbsOqlphixplbogmoky.supabase.co"
  var SUPABASE_ANON_KEY = "sb_publishable_gvIYjKMPyBZ4uKkWbdcSIA_Jr-4DskC"; // مثال: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im52YnNvcWxwaGl4cGxib2dta295Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY4Njg4MTQsImV4cCI6MjExMjQ0NDgxNH0.HCXoJN3NDARahZPV0vcGJZrTrRKH6Y5vfDclyiFmatg";

  /* أسماء الجداول في Supabase */
  var TABLES = {
    invitations: "invitations",
    rsvps: "rsvps"
  };

  /* مفاتيح التخزين المحلي (متوافقة مع المرحلة 1–2) */
  var STORAGE_KEYS = {
    invitations: "daawa_invitations",
    rsvps: "daawa_rsvps",
    myInvitations: "daawa_my_invitations",
    rsvpReceiptPrefix: "daawa_rsvp_receipt_"
  };

  var TEMPLATE_TYPES = ["wedding", "birthday", "graduation", "event"];

  /* البيانات الوصفية لكل قالب (تستخدمها صفحة الدعوة) */
  var TEMPLATE_META = {
    wedding: {
      themeClass: "theme-wedding",
      label: "زفاف",
      kicker: "دعوة زفاف",
      coverNote: "بكل الحب والفرح",
      monogram: "💍",
      defaultColor: "#a9586b",
      defaultFont: "Amiri"
    },
    birthday: {
      themeClass: "theme-birthday",
      label: "عيد ميلاد",
      kicker: "عيد ميلاد",
      coverNote: "سنة أحلى وأجمل",
      monogram: "🎂",
      defaultColor: "#e8590c",
      defaultFont: "Baloo Bhaijaan 2"
    },
    graduation: {
      themeClass: "theme-graduation",
      label: "تخرج",
      kicker: "حفل تخرج",
      coverNote: "بعد تعب السنوات وفرحة الإنجاز",
      monogram: "🎓",
      defaultColor: "#0f766e",
      defaultFont: "Reem Kufi"
    },
    event: {
      themeClass: "theme-event",
      label: "فعالية",
      kicker: "دعوة فعالية",
      coverNote: "انطلق معنا نحو المستقبل",
      monogram: "✨",
      defaultColor: "#4f46e5",
      defaultFont: "Almarai"
    }
  };

  /* الخطوط المسموح بها فقط — حماية من أي حقن داخل متغيرات CSS */
  var ALLOWED_FONTS = ["Amiri", "Cairo", "Baloo Bhaijaan 2", "Reem Kufi", "Almarai"];

  /* ==========================================================================
     2. أدوات التخزين المحلي (مع بديل في الذاكرة عند تعطيل المتصفح)
     ========================================================================== */

  var memoryStore = {};

  function storageWorks() {
    try {
      var testKey = "__daawa_storage_test__";
      global.localStorage.setItem(testKey, "1");
      global.localStorage.removeItem(testKey);
      return true;
    } catch (error) {
      return false;
    }
  }

  var hasLocalStorage = storageWorks();

  function readJson(key, fallback) {
    if (!hasLocalStorage) {
      return Object.prototype.hasOwnProperty.call(memoryStore, key) ? memoryStore[key] : fallback;
    }
    try {
      var raw = global.localStorage.getItem(key);
      if (raw === null || raw === "") return fallback;
      var parsed = JSON.parse(raw);
      return parsed === null || typeof parsed === "undefined" ? fallback : parsed;
    } catch (error) {
      console.warn("[DaawaConfig] تعذّر قراءة البيانات المحلية:", key, error);
      return fallback;
    }
  }

  function writeJson(key, value) {
    if (!hasLocalStorage) {
      memoryStore[key] = value;
      return true;
    }
    try {
      global.localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (error) {
      console.warn("[DaawaConfig] تعذّر حفظ البيانات المحلية:", key, error);
      memoryStore[key] = value;
      return false;
    }
  }

  /* ==========================================================================
     3. أدوات النصوص والروابط الآمنة
     ========================================================================== */

  var HTML_ESCAPES = {
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  };

  function cleanText(value) {
    if (value === null || typeof value === "undefined") return "";
    return String(value).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim();
  }

  function safeText(value) {
    return cleanText(value);
  }

  function escapeHtml(value) {
    return String(value === null || typeof value === "undefined" ? "" : value).replace(
      /[&<>"']/g,
      function (character) {
        return HTML_ESCAPES[character];
      }
    );
  }

  /**
   * يعيد رابطًا آمنًا (http/https فقط) أو نصًا فارغًا.
   * يمنع javascript: و data: و vbscript: تمامًا.
   */
  function safeUrl(value) {
    var raw = cleanText(value);
    if (!raw) return "";
    try {
      var parsed = new global.URL(raw, global.location.href);
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return "";
      return parsed.href;
    } catch (error) {
      return "";
    }
  }

  /* ==========================================================================
     4. أدوات التاريخ والأرقام العربية والعداد التنازلي
     ========================================================================== */

  var ARABIC_DIGITS = ["٠", "١", "٢", "٣", "٤", "٥", "٦", "٧", "٨", "٩"];
  var ARABIC_DAYS = ["الأحد", "الإثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];
  var ARABIC_MONTHS = [
    "يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو",
    "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"
  ];

  function toArabicDigits(value) {
    return String(value === null || typeof value === "undefined" ? "" : value).replace(/[0-9]/g, function (digit) {
      return ARABIC_DIGITS[Number(digit)];
    });
  }

  function pad2(value) {
    return String(value).padStart(2, "0");
  }

  /** يحوّل "2026-10-24" إلى كائن تاريخ محلي (بدون انزياح المناطق الزمنية) */
  function parseDateOnly(dateStr) {
    var match = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(cleanText(dateStr));
    if (!match) return null;
    var date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
    return isNaN(date.getTime()) ? null : date;
  }

  /** يحوّل "20:30" إلى {hours, minutes} أو null */
  function parseTimeOnly(timeStr) {
    var match = /^(\d{1,2}):(\d{2})/.exec(cleanText(timeStr));
    if (!match) return null;
    var hours = Number(match[1]);
    var minutes = Number(match[2]);
    if (hours > 23 || minutes > 59) return null;
    return { hours: hours, minutes: minutes };
  }

  function normalizeDateValue(value) {
    var date = parseDateOnly(value);
    if (!date) return "";
    return (
      date.getFullYear() + "-" + pad2(date.getMonth() + 1) + "-" + pad2(date.getDate())
    );
  }

  function normalizeTimeValue(value) {
    var time = parseTimeOnly(value);
    if (!time) return "";
    return pad2(time.hours) + ":" + pad2(time.minutes);
  }

  function formatArabicDate(dateStr, fallback) {
    var date = parseDateOnly(dateStr);
    if (!date) return typeof fallback === "string" ? fallback : "";
    return (
      ARABIC_DAYS[date.getDay()] +
      " " +
      toArabicDigits(date.getDate()) +
      " " +
      ARABIC_MONTHS[date.getMonth()] +
      " " +
      toArabicDigits(date.getFullYear())
    );
  }

  function formatArabicTime(timeStr, fallback) {
    var time = parseTimeOnly(timeStr);
    if (!time) return typeof fallback === "string" ? fallback : "";
    var period = time.hours >= 12 ? "مساءً" : "صباحًا";
    var hours12 = time.hours % 12 || 12;
    return toArabicDigits(hours12) + ":" + toArabicDigits(pad2(time.minutes)) + " " + period;
  }

  /** تاريخ ووقت المناسبة ككائن Date محلي (افتراضيًا 8 مساءً) */
  function getEventDate(invitation) {
    if (!invitation) return null;
    var date = parseDateOnly(invitation.event_date);
    if (!date) return null;
    var time = parseTimeOnly(invitation.event_time) || { hours: 20, minutes: 0 };
    date.setHours(time.hours, time.minutes, 0, 0);
    return date;
  }

  function getCountdownParts(target) {
    var targetTime = target instanceof Date ? target.getTime() : Number(target);
    var diff = targetTime - Date.now();

    if (isNaN(targetTime) || diff <= 0) {
      return { expired: true, total: 0, days: 0, hours: 0, minutes: 0, seconds: 0 };
    }

    var totalSeconds = Math.floor(diff / 1000);
    return {
      expired: false,
      total: diff,
      days: Math.floor(totalSeconds / 86400),
      hours: Math.floor((totalSeconds % 86400) / 3600),
      minutes: Math.floor((totalSeconds % 3600) / 60),
      seconds: totalSeconds % 60
    };
  }

  function formatCountdownPart(value) {
    var number = Number(value);
    if (isNaN(number) || number < 0) number = 0;
    return pad2(number);
  }

  /* ==========================================================================
     5. أدوات الهوية والقالب والتحقق من البيانات (Schema)
     ========================================================================== */

  function randomSuffix(length) {
    var size = length || 5;
    var text = Math.random().toString(36).replace(/[^a-z0-9]/g, "");
    while (text.length < size) {
      text += Math.random().toString(36).replace(/[^a-z0-9]/g, "");
    }
    return text.slice(0, size);
  }

  function randomToken(byteLength) {
    if (global.crypto && typeof global.crypto.getRandomValues === "function") {
      var buffer = new Uint8Array(byteLength || 16);
      global.crypto.getRandomValues(buffer);
      return Array.prototype.map
        .call(buffer, function (byte) {
          return ("0" + byte.toString(16)).slice(-2);
        })
        .join("");
    }
    var token = "";
    while (token.length < (byteLength || 16) * 2) {
      token += Math.random().toString(16).slice(2);
    }
    return token.slice(0, (byteLength || 16) * 2);
  }

  function createId(prefix) {
    return (prefix || "id") + "_" + Date.now().toString(36) + randomSuffix(5);
  }

  function generateSlug(title) {
    var base = cleanText(title)
      .toLowerCase()
      .replace(/[^\u0621-\u064A0-9a-zA-Z\s-_]/g, "")
      .replace(/\s+/g, "-")
      .replace(/-+/g, "-")
      .replace(/^-+|-+$/g, "")
      .substring(0, 32);

    return (base || "invite") + "-" + randomSuffix(6);
  }

  function generateOwnerKey() {
    return "key_" + randomToken(16);
  }

  function normalizeSlug(value) {
    return cleanText(value).replace(/\s+/g, "-");
  }

  function normalizeTemplateType(value) {
    var type = cleanText(value).toLowerCase();
    return TEMPLATE_TYPES.indexOf(type) !== -1 ? type : "wedding";
  }

  function getTemplateMeta(value) {
    return TEMPLATE_META[normalizeTemplateType(value)];
  }

  function normalizeFont(value) {
    var font = cleanText(value);
    return ALLOWED_FONTS.indexOf(font) !== -1 ? font : "Cairo";
  }

  function normalizeColor(value, templateType) {
    var color = cleanText(value);
    if (/^#[0-9a-f]{6}$/i.test(color)) return color.toLowerCase();
    if (/^#[0-9a-f]{3}$/i.test(color)) {
      return ("#" + color[1] + color[1] + color[2] + color[2] + color[3] + color[3]).toLowerCase();
    }
    return getTemplateMeta(templateType).defaultColor;
  }

  function toBoolean(value) {
    return value === true || value === "true" || value === 1 || value === "1";
  }

  /** يبني مونوغرام مختصر من العنوان (مثل «ن & س») */
  function deriveMonogram(title, templateType) {
    var meta = getTemplateMeta(templateType);
    var cleaned = cleanText(title);
    if (!cleaned) return meta.monogram;

    if (cleaned.indexOf("&") !== -1) {
      var halves = cleaned.split("&");
      var first = cleanText(halves[0]).charAt(0);
      var second = cleanText(halves[1] || "").charAt(0);
      if (first && second) return first + " & " + second;
    }

    var words = cleaned.split(/\s+/).filter(Boolean);
    if (!words.length) return meta.monogram;
    if (words.length >= 2 && normalizeTemplateType(templateType) === "wedding") {
      return words[0].charAt(0) + " & " + words[1].charAt(0);
    }
    return words[0].length <= 5 ? words[0] : words[0].charAt(0);
  }

  /**
   * يطبّع سجل الدعوة إلى الهيكل الموحد `invitations`
   * ويعيد null إذا كانت البيانات غير صالحة تمامًا.
   */
  function normalizeInvitation(raw) {
    if (!raw || typeof raw !== "object") return null;

    var templateType = normalizeTemplateType(raw.template_type);
    var title = cleanText(raw.title);
    var slug = normalizeSlug(raw.slug);

    if (!title && !slug) return null;

    var createdAt = cleanText(raw.created_at);

    return {
      id: cleanText(raw.id) || createId("inv"),
      slug: slug,
      owner_key: cleanText(raw.owner_key),
      template_type: templateType,
      theme_color: normalizeColor(raw.theme_color, templateType),
      font_family: normalizeFont(raw.font_family),
      title: title,
      subtitle: cleanText(raw.subtitle),
      hosts: cleanText(raw.hosts),
      event_date: normalizeDateValue(raw.event_date),
      event_time: normalizeTimeValue(raw.event_time),
      venue_name: cleanText(raw.venue_name),
      map_url: safeUrl(raw.map_url),
      cover_image_url: safeUrl(raw.cover_image_url),
      show_countdown: toBoolean(raw.show_countdown),
      media_url: safeUrl(raw.media_url),
      allow_post_event_photos: toBoolean(raw.allow_post_event_photos),
      created_at: createdAt || new Date().toISOString()
    };
  }

  function normalizeRsvp(raw) {
    if (!raw || typeof raw !== "object") return null;
    var invitationId = cleanText(raw.invitation_id);
    var guestName = cleanText(raw.guest_name);
    if (!invitationId || !guestName) return null;

    var status = cleanText(raw.status).toLowerCase() === "declining" ? "declining" : "attending";
    var guestsCount = parseInt(raw.guests_count, 10);
    if (isNaN(guestsCount) || guestsCount < 1) guestsCount = 1;
    if (guestsCount > 20) guestsCount = 20;
    if (status === "declining") guestsCount = 0;

    return {
      id: cleanText(raw.id) || createId("rsvp"),
      invitation_id: invitationId,
      guest_name: guestName,
      status: status,
      guests_count: guestsCount,
      congrats_message: cleanText(raw.congrats_message).slice(0, 500) || null,
      created_at: cleanText(raw.created_at) || new Date().toISOString()
    };
  }

  /** يحوّل لون HEX إلى rgba() لاستخدامه في تدرجات آمنة */
  function withAlpha(color, alpha) {
    var hex = normalizeColor(color, "event").replace("#", "");
    var red = parseInt(hex.substring(0, 2), 16);
    var green = parseInt(hex.substring(2, 4), 16);
    var blue = parseInt(hex.substring(4, 6), 16);
    var opacity = typeof alpha === "number" ? Math.min(1, Math.max(0, alpha)) : 0.12;
    return "rgba(" + red + ", " + green + ", " + blue + ", " + opacity + ")";
  }

  /* ==========================================================================
     6. عميل Supabase (REST عبر fetch — بدون أي مكتبة خارجية)
     ========================================================================== */

  function isSupabaseConfigured() {
    var url = cleanText(SUPABASE_URL);
    var key = cleanText(SUPABASE_ANON_KEY);

    if (!url || !key) return false;
    if (url.indexOf("YOUR_") !== -1 || key.indexOf("YOUR_") !== -1) return false;
    if (typeof global.fetch !== "function") return false;
    if (key.length < 40) return false;

    return /^https?:\/\/[a-z0-9.-]+\.supabase\.co\/?$/i.test(url);
  }

  function supabaseRequest(path, options) {
    var settings = options || {};
    var baseUrl = cleanText(SUPABASE_URL).replace(/\/+$/, "");
    var headers = {
      apikey: cleanText(SUPABASE_ANON_KEY),
      Authorization: "Bearer " + cleanText(SUPABASE_ANON_KEY),
      Accept: "application/json"
    };

    if (settings.body) headers["Content-Type"] = "application/json";
    if (settings.prefer) headers.Prefer = settings.prefer;

    return global
      .fetch(baseUrl + "/rest/v1/" + path, {
        method: settings.method || "GET",
        headers: headers,
        body: settings.body ? JSON.stringify(settings.body) : undefined,
        cache: "no-store"
      })
      .then(function (response) {
        if (!response.ok) {
          return response.text().then(function (text) {
            throw new Error(
              "[DaawaConfig] خطأ من Supabase (" + response.status + "): " + (text || response.statusText)
            );
          });
        }
        if (response.status === 204) return null;
        return response.text().then(function (text) {
          return text ? JSON.parse(text) : null;
        });
      });
  }

  /* ==========================================================================
     7. حفظ الدعوات وقراءتها
     ========================================================================== */

  function rememberMyInvitation(invitation) {
    var list = readJson(STORAGE_KEYS.myInvitations, []);
    if (!Array.isArray(list)) list = [];

    list = list.filter(function (item) {
      return item && item.slug !== invitation.slug;
    });

    list.unshift({
      slug: invitation.slug,
      owner_key: invitation.owner_key,
      title: invitation.title,
      template_type: invitation.template_type,
      created_at: invitation.created_at
    });

    writeJson(STORAGE_KEYS.myInvitations, list.slice(0, 60));
  }

  function getMyInvitations() {
    var list = readJson(STORAGE_KEYS.myInvitations, []);
    return Array.isArray(list) ? list : [];
  }

  function saveInvitationToLocal(record) {
    var store = readJson(STORAGE_KEYS.invitations, {});

    if (Array.isArray(store)) {
      store = store.filter(function (item) {
        return item && item.slug !== record.slug;
      });
      store.push(record);
    } else {
      if (!store || typeof store !== "object") store = {};
      store[record.slug] = record;
    }

    writeJson(STORAGE_KEYS.invitations, store);
    rememberMyInvitation(record);
    return record;
  }

  /**
   * حفظ دعوة جديدة.
   * @param {Object} invitationData بيانات الدعوة بالهيكل الموحد
   * @returns {Promise<Object>} الدعوة المحفوظة
   */
  function saveInvitation(invitationData) {
    var record;
    try {
      record = normalizeInvitation(invitationData);
    } catch (error) {
      return Promise.reject(error);
    }

    if (!record) {
      return Promise.reject(new Error("بيانات الدعوة غير صالحة."));
    }
    if (!record.title) {
      return Promise.reject(new Error("عنوان الدعوة مطلوب."));
    }

    if (!record.slug) record.slug = generateSlug(record.title);
    if (!record.owner_key) record.owner_key = generateOwnerKey();
    if (!record.id) record.id = createId("inv");

    if (isSupabaseConfigured()) {
      return supabaseRequest(TABLES.invitations, {
        method: "POST",
        body: record,
        prefer: "return=representation"
      }).then(function (rows) {
        var saved = normalizeInvitation((Array.isArray(rows) && rows[0]) || record) || record;
        rememberMyInvitation(saved);
        return saved;
      });
    }

    return Promise.resolve(saveInvitationToLocal(record));
  }

  function findLocalInvitation(store, slug) {
    if (!store) return null;

    if (Array.isArray(store)) {
      for (var index = 0; index < store.length; index += 1) {
        if (store[index] && store[index].slug === slug) return store[index];
      }
      return null;
    }

    if (typeof store === "object") {
      if (store[slug]) return store[slug];

      var keys = Object.keys(store);
      for (var keyIndex = 0; keyIndex < keys.length; keyIndex += 1) {
        var item = store[keys[keyIndex]];
        if (item && item.slug === slug) return item;
      }
    }

    return null;
  }

  /**
   * جلب دعوة عبر الـ slug.
   * @param {string} slug
   * @returns {Promise<Object|null>}
   */
  function getInvitationBySlug(slug) {
    var cleanSlug = normalizeSlug(slug);
    if (!cleanSlug) return Promise.resolve(null);

    if (isSupabaseConfigured()) {
      return supabaseRequest(
        TABLES.invitations +
          "?select=*&slug=eq." +
          encodeURIComponent(cleanSlug) +
          "&limit=1"
      ).then(function (rows) {
        if (!Array.isArray(rows) || !rows.length) return null;
        return normalizeInvitation(rows[0]);
      });
    }

    var store = readJson(STORAGE_KEYS.invitations, {});
    var found = findLocalInvitation(store, cleanSlug);

    /* مطابقة غير حساسة لحالة الأحرف كخطة بديلة */
    if (!found && typeof store === "object" && !Array.isArray(store)) {
      var lowerSlug = cleanSlug.toLowerCase();
      Object.keys(store).some(function (key) {
        var candidate = store[key];
        if (candidate && cleanText(candidate.slug).toLowerCase() === lowerSlug) {
          found = candidate;
          return true;
        }
        return false;
      });
    }

    return Promise.resolve(found ? normalizeInvitation(found) : null);
  }

  /* ==========================================================================
     8. تأكيدات الحضور (RSVPs)
     ========================================================================== */

  /**
   * إرسال تأكيد حضور جديد.
   * @param {Object} rsvpData { invitation_id, guest_name, status, guests_count, congrats_message }
   * @returns {Promise<Object>}
   */
  function submitRsvp(rsvpData) {
    var record;
    try {
      record = normalizeRsvp(rsvpData);
    } catch (error) {
      return Promise.reject(error);
    }

    if (!record) {
      return Promise.reject(new Error("بيانات تأكيد الحضور غير مكتملة."));
    }
    if (record.guest_name.length < 2) {
      return Promise.reject(new Error("يرجى كتابة الاسم بشكل صحيح."));
    }
    if (record.status === "attending" && (record.guests_count < 1 || record.guests_count > 20)) {
      return Promise.reject(new Error("عدد الحضور يجب أن يكون بين ١ و ٢٠."));
    }

    if (isSupabaseConfigured()) {
      return supabaseRequest(TABLES.rsvps, {
        method: "POST",
        body: record,
        prefer: "return=representation"
      }).then(function (rows) {
        return normalizeRsvp((Array.isArray(rows) && rows[0]) || record) || record;
      });
    }

    var list = readJson(STORAGE_KEYS.rsvps, []);
    if (!Array.isArray(list)) list = [];
    list.push(record);
    writeJson(STORAGE_KEYS.rsvps, list);

    return Promise.resolve(record);
  }

  /**
   * جلب كل تأكيدات الحضور المرتبطة بدعوة معيّنة.
   * @param {string} invitationId
   * @returns {Promise<Array>}
   */
  function getRsvpsByInvitationId(invitationId) {
    var cleanId = cleanText(invitationId);
    if (!cleanId) return Promise.resolve([]);

    if (isSupabaseConfigured()) {
      return supabaseRequest(
        TABLES.rsvps +
          "?select=*&invitation_id=eq." +
          encodeURIComponent(cleanId) +
          "&order=created_at.desc"
      ).then(function (rows) {
        if (!Array.isArray(rows)) return [];
        return rows.map(normalizeRsvp).filter(Boolean);
      });
    }

    var list = readJson(STORAGE_KEYS.rsvps, []);
    if (!Array.isArray(list)) return Promise.resolve([]);

    return Promise.resolve(
      list
        .filter(function (item) {
          return item && cleanText(item.invitation_id) === cleanId;
        })
        .map(normalizeRsvp)
        .filter(Boolean)
        .sort(function (a, b) {
          return String(b.created_at).localeCompare(String(a.created_at));
        })
    );
  }

  /* ذاكرة محلية صغيرة تمنع تكرار إرسال نفس الضيف على نفس المتصفح */
  function getRsvpReceipt(invitationId) {
    var cleanId = cleanText(invitationId);
    if (!cleanId) return null;
    var receipt = readJson(STORAGE_KEYS.rsvpReceiptPrefix + cleanId, null);
    return receipt && typeof receipt === "object" ? receipt : null;
  }

  function rememberRsvpReceipt(invitationId, rsvp) {
    var cleanId = cleanText(invitationId);
    if (!cleanId || !rsvp) return;
    writeJson(STORAGE_KEYS.rsvpReceiptPrefix + cleanId, rsvp);
  }

  /* ==========================================================================
     9. التصدير / الإتاحة العامة
     ========================================================================== */

  var api = {
    SUPABASE_URL: SUPABASE_URL,
    SUPABASE_ANON_KEY: SUPABASE_ANON_KEY,
    STORAGE_KEYS: STORAGE_KEYS,
    TEMPLATE_TYPES: TEMPLATE_TYPES,
    TEMPLATE_META: TEMPLATE_META,
    ALLOWED_FONTS: ALLOWED_FONTS,

    isSupabaseConfigured: isSupabaseConfigured,

    saveInvitation: saveInvitation,
    getInvitationBySlug: getInvitationBySlug,
    submitRsvp: submitRsvp,
    getRsvpsByInvitationId: getRsvpsByInvitationId,

    getMyInvitations: getMyInvitations,
    getRsvpReceipt: getRsvpReceipt,
    rememberRsvpReceipt: rememberRsvpReceipt,

    normalizeInvitation: normalizeInvitation,
    normalizeRsvp: normalizeRsvp,
    normalizeTemplateType: normalizeTemplateType,
    normalizeSlug: normalizeSlug,
    getTemplateMeta: getTemplateMeta,
    generateSlug: generateSlug,
    generateOwnerKey: generateOwnerKey,
    createId: createId,
    deriveMonogram: deriveMonogram,

    getEventDate: getEventDate,
    getCountdownParts: getCountdownParts,
    formatCountdownPart: formatCountdownPart,
    formatArabicDate: formatArabicDate,
    formatArabicTime: formatArabicTime,
    toArabicDigits: toArabicDigits,
    pad2: pad2,
    withAlpha: withAlpha,

    safeUrl: safeUrl,
    safeText: safeText,
    escapeHtml: escapeHtml
  };

  global.DaawaConfig = api;
  global.daawaConfig = api;

  /* اختصارات عامة للدوال المطلوبة في المواصفات */
  ["saveInvitation", "getInvitationBySlug", "submitRsvp", "getRsvpsByInvitationId"].forEach(
    function (name) {
      if (typeof global[name] !== "function") {
        global[name] = api[name];
      }
    }
  );
})(window);
