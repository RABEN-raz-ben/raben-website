(() => {
  "use strict";

  // Shared defaults for the five existing effects and the configurable sale package.
  const catalog = {
    wash: {
      name: "שטיפה חיצונית",
      brief: "שטיפה ידנית, חישוקים וייבוש",
      choice: "לכלוך כביש על המרכב",
      purpose: "להסיר אבק, בוץ ולכלוך מהכביש.",
      includes: "ניקוי חישוקים, ריכוך הלכלוך בקצף, שטיפה ידנית וייבוש במגבת.",
      value: "מרכב וחישוקים נקיים. לסימני שפשוף עדינים בצבע כדאי לבדוק התאמה לפוליש.",
    },
    vacuum: {
      name: "ניקוי פנים",
      brief: "שאיבה, משטחים וחלונות",
      choice: "פירורים על שטיח הרכב",
      purpose: "לנקות אבק, פירורים וטביעות אצבע מתא הנוסעים.",
      includes: "שאיבת המושבים והשטיחים, ניגוב לוח המחוונים ומחזיקי הכוסות וניקוי החלונות מבפנים.",
      value: "תא נוסעים נקי יותר. לכתמים שנספגו בבד אפשר להוסיף ניקוי ריפודים.",
    },
    nano: {
      name: "ציפוי ננו",
      brief: "שכבת הגנה דוחה מים",
      choice: "מים נפרשים על הצבע",
      purpose: "להקל על שטיפות התחזוקה ולשמור על הברק.",
      includes: "ניקוי והכנת הצבע, יישום ציפוי קרמי ומתן זמן להתקשות לפי הוראות היצרן.",
      value: "המים מתכנסים לטיפות וקל יותר לייבש את הרכב. הציפוי לא מונע כל שריטה.",
    },
    polish: {
      name: "פוליש",
      brief: "ליטוש סימנים והחזרת הברק",
      choice: "סימנים דקים בצבע",
      purpose: "לצמצם סימני שטיפה מעגליים ועכירות בצבע.",
      includes: "בדיקת מצב הצבע, בחירת פד וחומר ליטוש, ליטוש במכונה ובדיקת הגימור באור.",
      value: "ברק אחיד יותר ופחות סימנים שטחיים. שריטות עמוקות עלולות להישאר.",
    },
    upholstery: {
      name: "ניקוי ריפודים",
      brief: "ניקוי עמוק למושבי בד",
      choice: "כתם בבד המושב",
      purpose: "לטפל בלכלוך ובכתמים שנספגו בסיבי הבד.",
      includes: "שאיבה יבשה, טיפול מקומי בכתמים, החדרת תמיסת ניקוי ושאיבת הנוזל והלכלוך.",
      value: "בד נקי יותר שדורש זמן לייבוש. כתמים ישנים עשויים להישאר גם אחרי הניקוי.",
    },
    sale: {
      name: "הכנה למכירת רכב",
      choice: "הצגת הרכב לקונים",
      purpose: "להכין את הרכב לצילומי המודעה ולמפגש עם קונים.",
      value: "רכב מוכן להצגה, עם דגש על האזורים שיראו בתמונות ובבדיקה מקרוב.",
    },
  };

  // Select the profile here, never from a visitor-controlled URL.
  const settings = {
    activeProfile: "studio",
    profiles: {
      studio: {
        name: "Demo Wash",
        description: "בחרו טיפול וראו איך הוא עובד.",
        selectionLabel: "בחירה לפי הבעיה",
        logo: "/bookeasy/wash/wash-mark.svg",
        colors: {accent: "#F0CC87", paper: "#090F17", text: "#FAF8F2", onAccent: "#17140F"},
        phone: "",
        address: "",
        hours: "",
        vehicleTypes: {
          private: "רכב קטן · פרייבט",
          suv: "רכב בינוני · ג׳יפ",
          pickup: "רכב גדול · טנדר",
        },
        // Key order is display order. Override any catalog text per business here.
        services: {
          wash: {},
          vacuum: {},
          nano: {},
          polish: {},
          upholstery: {},
          sale: {package: ["wash", "vacuum"], value: "מרכב וחישוקים נקיים, מושבים שאובים וחלונות נקיים מבפנים. הרכב מוכן לצילום מבחוץ ומבפנים."},
        },
        booking: {allowPreferred: true, allowCallback: true, allowDemo: true, demoFirst: true, demo: true},
        availability: null,
        // This is a manual contact link. Nothing is submitted by this site.
        contact: {
          label: "פתיחת טופס ראבן",
          href: "https://www.raben.co.il/#contact-room",
          verified: true,
        },
        inquiryIntro: "היי ראבן, אשמח לשמוע על אתר לעסק שלי עם הדגמת טיפול ברכב.",
      },
      synthetic: {
        name: "עסק לדוגמה",
        synthetic: true,
        description: "תרגול בחירת טיפול עם נתוני בדיקה סינתטיים.",
        selectionLabel: "מה תרצו לנקות?",
        colors: {accent: "#88E1FF"},
        address: "כתובת לדוגמה בלבד",
        hours: "שעות לדוגמה בלבד",
        vehicleTypes: {private: "רכב הדגמה קטן"},
        services: {
          upholstery: {name: "טיפול בד לדוגמה", choice: "כתם על ריפוד"},
          wash: {choice: "לכלוך חיצוני", durationMinutes: 35, startingPrice: {amount: 60, currency: "ILS"}},
        },
        contact: {label: "טופס בדיקה", href: "https://example.invalid/request", verified: false},
      },
    },
  };

  function text(value) {
    return typeof value === "string" ? value.trim() : "";
  }

  function safeUrl(value, local = false) {
    const href = text(value);
    if (!href) return "";
    try {
      const url = local ? new URL(href, document.baseURI) : new URL(href);
      if (url.username || url.password) return "";
      if (url.protocol === "https:" || (local && url.origin === location.origin && url.protocol === "http:")) {
        return url.href;
      }
    } catch {
      // An invalid destination should leave the local, copyable draft available.
    }
    return "";
  }

  function resolveServices(entries) {
    const services = {};
    for (const [key, overrides] of Object.entries(entries || {})) {
      if (!Object.hasOwn(catalog, key) || !overrides || typeof overrides !== "object") continue;
      const service = {...catalog[key]};
      for (const field of Object.keys(service)) {
        service[field] = text(overrides[field]) || service[field];
      }
      const {durationMinutes, startingPrice} = overrides;
      if (Number.isSafeInteger(durationMinutes) && durationMinutes > 0) service.durationMinutes = durationMinutes;
      if (Number.isFinite(startingPrice?.amount) && startingPrice.amount >= 0 &&
          /^[A-Z]{3}$/.test(text(startingPrice.currency))) {
        service.startingPrice = {amount: startingPrice.amount, currency: text(startingPrice.currency)};
      }
      service.vehiclePrices = {};
      for (const [id, price] of Object.entries(overrides.vehiclePrices || {})) {
        if (Number.isFinite(price?.amount) && price.amount >= 0 && /^[A-Z]{3}$/.test(text(price.currency))) {
          service.vehiclePrices[id] = {amount: price.amount, currency: text(price.currency)};
        }
      }
      services[key] = service;
    }
    if (services.sale) {
      const parts = entries.sale.package;
      // Omit incomplete packages instead of silently changing what the business offers.
      if (Array.isArray(parts) && parts.length && parts.every(key =>
        typeof key === "string" && key !== "sale" && Object.hasOwn(services, key))) {
        services.sale.package = [...new Set(parts)];
        services.sale.includes = services.sale.package.map(key => services[key].name).join(", ");
        services.sale.brief = services.sale.package.map(key => services[key].name).join(" + ");
      } else {
        delete services.sale;
      }
    }
    return services;
  }

  const source = Object.hasOwn(settings.profiles, settings.activeProfile) ? settings.profiles[settings.activeProfile] : {};
  const synthetic = source.synthetic === true;
  const href = safeUrl(source.contact?.href);
  const profile = {
    name: text(source.name) || "טיפולי רכב",
    synthetic,
    description: text(source.description),
    selectionLabel: text(source.selectionLabel) || "בחירת טיפול",
    logo: safeUrl(source.logo, true),
    address: text(source.address),
    hours: text(source.hours),
    phone: text(source.phone),
    inquiryIntro: text(source.inquiryIntro),
    services: resolveServices(source.services),
    vehicleTypes: Object.fromEntries(Object.entries(source.vehicleTypes || settings.profiles.studio.vehicleTypes)
      .filter(([key,label]) => ["private","suv","pickup"].includes(key) && text(label))),
    booking: {
      allowPreferred: source.booking?.allowPreferred !== false,
      allowCallback: source.booking?.allowCallback !== false,
      allowDemo: source.booking?.allowDemo === true,
      demoFirst: source.booking?.demoFirst === true,
      demo: synthetic || source.booking?.demo === true,
    },
    availability: source.availability,
    contact: !synthetic && !source.booking?.demo && source.contact?.verified === true && href
      ? {label: text(source.contact.label) || "יצירת קשר", href, verified: true} : null,
  };

  const colors = {accent: "--accent", paper: "--paper", text: "--text", onAccent: "--on-accent"};
  for (const [field, variable] of Object.entries(colors)) {
    const color = text(source.colors?.[field]);
    if (!/^#[a-f0-9]{6}$/i.test(color)) continue;
    document.documentElement.style.setProperty(variable, color);
    if (field === "paper") document.querySelector('meta[name="theme-color"]')?.setAttribute("content", color);
  }

  function serviceLabel(key) {
    const service = profile.services[key];
    return service.package ? service.name + " (" + service.includes + ")" : service.name;
  }

  if (!Object.keys(profile.vehicleTypes).length) profile.vehicleTypes = {private: "רכב קטן · פרייבט"};
  function serviceTerms(key, vehicle) {
    const {startingPrice: fallback, durationMinutes, vehiclePrices} = profile.services[key];
    const startingPrice = vehiclePrices[vehicle] || fallback;
    const terms = [];
    if (startingPrice) {
      const price = new Intl.NumberFormat("he-IL", {
        style: "currency", currency: startingPrice.currency, minimumFractionDigits: 0,
      }).format(startingPrice.amount);
      terms.push("החל מ־" + price);
    }
    if (durationMinutes) terms.push(durationMinutes + " דקות");
    return terms.join(" · ");
  }

  function applyBrand(node) {
    const words = profile.name.split(/\s+/);
    const last = words.pop();
    node.replaceChildren();
    node.dir = "auto";
    node.removeAttribute("lang");
    if (profile.logo) {
      const logo = new Image();
      logo.alt = "";
      logo.referrerPolicy = "no-referrer";
      logo.onerror = () => logo.remove();
      logo.src = profile.logo;
      node.append(logo);
    }
    if (words.length) node.append(words.join(" ") + " ");
    node.append(Object.assign(document.createElement("span"), {textContent: last}));
    if (profile.synthetic) node.append(" · נתוני בדיקה");
    node.setAttribute("aria-label", node.textContent.trim());
  }

  function renderDetails(node) {
    node.replaceChildren();
    for (const [label, value] of [["כתובת", profile.address], ["שעות פעילות", profile.hours], ["טלפון", profile.phone]]) {
      if (!value) continue;
      const term = document.createElement("dt");
      const detail = document.createElement("dd");
      term.textContent = label;
      detail.textContent = value;
      detail.dir = "auto";
      node.append(term, detail);
    }
    node.hidden = !node.childElementCount;
  }

  window.RabenBusinessConfig = {...settings, profile, applyBrand, renderDetails, serviceLabel, serviceTerms};
})();
