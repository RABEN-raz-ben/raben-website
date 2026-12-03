(() => {
  "use strict";
  const byId = id => document.getElementById(id);
  const dialog = byId("project-view");
  const stage = byId("project-stage");
  const about = byId("project-about");
  const closeButton = byId("project-close");
  const demoButton = dialog.querySelector('[data-view="demo"]');
  const aboutButton = dialog.querySelector('[data-view="about"]');
  const gallery = byId("project-gallery");
  const galleryOpen = byId("project-gallery-open");
  const galleryClose = byId("project-gallery-close");
  const galleryScroll = byId("project-gallery-scroll");
  const galleryStatus = byId("project-gallery-status");
  const galleryGrid = byId("project-gallery-grid");
  const projectSources = new Map(
    [...document.querySelectorAll("a[data-gallery-source]")].map(link => {
      const name = link.querySelector("strong") || link.closest("article").querySelector("h3");
      const action = link.querySelector("small");
      const directLabel = action.textContent;
      if (action.dataset.preview) {
        action.textContent = action.dataset.preview;
        link.setAttribute("aria-haspopup", "dialog");
      }
      return [link.dataset.project, {link, name, directLabel, previewLabel: action.textContent}];
    })
  );

  function useProjectDestination(link, source) {
    link.href = source.href;
    link.target = source.target;
    link.rel = source.rel;
  }

  function dismiss(dialog, trigger) {
    dialog.close();
    if (trigger?.isConnected) trigger.focus({preventScroll:true});
  }

  const requests = new Map();
  const galleryRetry = byId("project-gallery-retry");
  const projectLoad = byId("project-load");
  const projectRetry = byId("project-retry");
  const demoLoad = byId("demo-load");
  const demoRetry = byId("demo-retry");
  let projects, opener, activeProject, galleryOpener, galleryReady = false;
  let frame, frameTimer, readyCheck;
  galleryOpen.hidden = false;

  function setProjectImage(image, project, sizes) {
    image.sizes = sizes;
    image.srcset = project.imageSrcset || "";
    image.src = project.image;
  }

  function cancelRequest(owner) {
    requests.get(owner)?.abort();
    requests.delete(owner);
  }

  async function loadCatalog(owner, onReady, onFailure) {
    cancelRequest(owner);
    const controller = new AbortController();
    requests.set(owner, controller);
    const timeout = setTimeout(() => controller.abort(), 8000);
    try {
      if (!projects) {
        const response = await fetch("assets/projects/catalog.json", {signal:controller.signal});
        if (!response.ok) throw new Error("Project catalog unavailable");
        const catalog = await response.json();
        if (![...projectSources.keys()].every(id => catalog[id]?.name)) throw new Error("Incomplete project catalog");
        if (controller.signal.aborted) throw new Error("Project request expired");
        projects = catalog;
      }
      if (owner.open && requests.get(owner) === controller) onReady(projects);
    } catch {
      if (owner.open && requests.get(owner) === controller) onFailure();
    } finally {
      clearTimeout(timeout);
      if (requests.get(owner) === controller) requests.delete(owner);
    }
  }

  function openGallery(trigger) {
    if (!gallery.open) {
      galleryOpener = trigger;
      const priorScroll = galleryScroll.scrollTop;
      gallery.showModal();
      galleryClose.focus({preventScroll:true});
      galleryScroll.scrollTop = priorScroll;
    }
    if (galleryReady) return;
    galleryStatus.textContent = "טוען את הפרויקטים…";
    galleryRetry.hidden = true;
    loadCatalog(gallery, projects => {
      galleryGrid.replaceChildren(...[...projectSources].map(([id, source], index) => {
        const item = projects[id];
        const link = document.createElement("a");
        link.dataset.project = id;
        useProjectDestination(link, source.link);
        link.className = "project-gallery-card";
        if (id !== "bookeasy") link.setAttribute("aria-haspopup", "dialog");
        const figure = document.createElement("div");
        figure.className = "project-gallery-image";
        const img = document.createElement("img");
        setProjectImage(img, item, "(max-width:680px) calc(100vw - 32px), (max-width:980px) 46vw, (max-width:1400px) 32vw, 410px");
        img.alt = "";
        img.decoding = "async";
        if (index > 2) img.loading = "lazy";
        figure.append(img);
        const copy = document.createElement("div");
        copy.className = "project-gallery-card-copy";
        const description = document.createElement("p");
        description.textContent = item.summary;
        const name = document.createElement("h3");
        name.lang = item.lang || "en";
        name.dir = item.dir || "ltr";
        name.textContent = item.name;
        const action = document.createElement("span");
        action.textContent = source.previewLabel;
        action.className = "project-gallery-action";
        copy.append(name, description, action);
        link.append(figure, copy);
        return link;
      }));
      galleryStatus.textContent = "";
      galleryReady = true;
    }, () => {
      galleryStatus.textContent = "לא הצלחנו לטעון את הלוח. אפשר לפתוח פרויקט ישירות.";
      galleryRetry.hidden = false;
      galleryGrid.replaceChildren(...[...projectSources.values()].map(source => {
        const link = document.createElement("a");
        useProjectDestination(link, source.link);
        link.className = "project-direct-card";
        link.textContent = source.name.textContent + " · " + source.directLabel;
        return link;
      }));
    });
  }

  galleryRetry.onclick = () => { galleryClose.focus({preventScroll:true}); openGallery(galleryOpener); };
  galleryOpen.addEventListener("click", () => openGallery(galleryOpen));
  const closeGallery = () => dismiss(gallery, galleryOpener);
  galleryClose.addEventListener("click", closeGallery);
  gallery.addEventListener("cancel", event => {
    event.preventDefault();
    closeGallery();
  });
  gallery.addEventListener("click", event => {
    if (event.target !== gallery) return;
    const r = gallery.getBoundingClientRect();
    if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) closeGallery();
  });
  gallery.addEventListener("close", () => {
    if (gallery.open) return;
    cancelRequest(gallery);
  });

  function removeFrame() {
    clearTimeout(frameTimer);
    clearInterval(readyCheck);
    frame?.remove();
    frame = null;
    demoLoad.hidden = true;
  }

  function startDemo() {
    removeFrame();
    demoLoad.hidden = false;
    demoRetry.hidden = true;
    byId("demo-status").textContent = "ההדגמה נטענת…";
    frame = document.createElement("iframe");
    frame.title = "הדגמת " + activeProject.name;
    frame.referrerPolicy = "no-referrer";
    frame.src = activeProject.demo;
    frame.hidden = true;
    stage.append(frame);
    // The local React demos can finish rendering before the load event of an
    // unrelated analytics resource. Wait for their actual interactive surface.
    readyCheck = setInterval(() => {
      const doc = frame.contentDocument;
      if (!doc?.querySelector("#root > *")) return;
      clearInterval(readyCheck);
      clearTimeout(frameTimer);
      frame.hidden = false;
      demoLoad.hidden = true;
      doc.addEventListener("keydown", event => {
        if (event.key === "Escape" && !event.defaultPrevented && dialog.open) {
          event.preventDefault();
          closeProject();
        }
      });
    }, 100);
    frameTimer = setTimeout(() => {
      removeFrame();
      demoLoad.hidden = false;
      demoRetry.hidden = false;
      byId("demo-status").textContent = "ההדגמה לא נטענה. אפשר לנסות שוב או לפתוח אותה בחלון נפרד.";
    }, 8000);
  }

  function showView(name) {
    const live = name === "demo" && Boolean(activeProject?.demo);
    demoButton.setAttribute("aria-pressed", String(live));
    aboutButton.setAttribute("aria-pressed", String(!live));
    stage.hidden = !live;
    about.hidden = live;
    if (live && !frame && demoLoad.hidden) startDemo();
  }
  demoRetry.onclick = () => {
    if (activeProject?.demo) {
      demoButton.focus({preventScroll:true});
      startDemo();
    }
  };

  function renderCase(project, websiteAction) {
    const c = project.case;
    const panel = byId("project-case");
    panel.hidden = !c;
    dialog.classList.toggle("project-has-case", Boolean(c));
    dialog.dataset.caseStyle = c?.style || "";
    if (!c) return;
    byId("project-case-kicker").textContent = "מתיק העבודות · " + c.category;
    byId("project-case-intro").textContent = c.intro;
    byId("project-case-tags").replaceChildren(...c.tags.map(text => {
      const tag = document.createElement("li");
      tag.textContent = text;
      return tag;
    }));
    const photo = byId("project-case-photo");
    photo.hidden = !c.photo;
    if (c.photo) photo.src = project.image;
    else photo.removeAttribute("src");
    const link = byId("project-case-open");
    link.href = project.website;
    link.textContent = websiteAction;
    const picker = byId("project-case-picker");
    const buttons = c.screens.map((screen, index) => {
      const button = document.createElement("button");
      button.type = "button";
      button.setAttribute("aria-controls", "project-case-image");
      button.textContent = screen.name;
      button.addEventListener("click", () => select(index));
      return button;
    });
    function select(index) {
      buttons.forEach((button, i) => button.setAttribute("aria-pressed", String(i === index)));
      const screen = c.screens[index];
      const img = byId("project-case-image");
      if (screen.src === project.image) {
        setProjectImage(img, project, "(max-width:680px) 90vw, (max-width:1280px) 63vw, 816px");
      } else {
        img.removeAttribute("srcset");
        img.removeAttribute("sizes");
        img.src = screen.src;
      }
      img.alt = screen.alt;
      byId("project-case-caption").textContent = screen.caption;
    }
    picker.replaceChildren(...buttons);
    select(0);
  }

  function openProject(link) {
    opener = link;
    const source = projectSources.get(link.dataset.project);
    const {name} = source;
    const title = byId("project-name");
    title.textContent = name.textContent;
    title.lang = name.lang || "he";
    title.dir = name.dir || "auto";
    byId("project-context").textContent = "";
    byId("project-close-label").textContent = gallery.open ? "סגירה וחזרה ללוח" : "סגירה וחזרה";
    const inquiry = byId("project-inquiry");
    inquiry.dataset.inquiryTopic = "פרויקט דומה ל־" + name.textContent;
    inquiry.textContent = link.dataset.project === "etz-umlo" ? "לדבר על אתר לעסק שלי" : "לדבר על פרויקט דומה";
    const direct = byId("project-direct");
    useProjectDestination(direct, source.link);
    direct.textContent = source.directLabel;
    byId("project-status").textContent = "פרטי הפרויקט נטענים…";
    projectRetry.hidden = true;
    projectLoad.hidden = false;
    dialog.querySelector(".project-tools").hidden = true;
    dialog.classList.remove("project-has-case", "project-website", "project-interface");
    stage.hidden = about.hidden = true;
    removeFrame();
    if (!dialog.open) dialog.showModal();
    closeButton.focus({preventScroll:true});
    loadCatalog(dialog, catalog => renderProject(catalog[link.dataset.project], link), () => {
      byId("project-status").textContent = "פרטי הפרויקט לא נטענו. אפשר לנסות שוב או להמשיך לפרויקט.";
      projectRetry.hidden = false;
    });
  }

  function renderProject(project, link) {
    activeProject = project;
    projectLoad.hidden = true;
    dialog.querySelector(".project-tools").hidden = false;
    const fullAction = (project.websiteAction || "פתיחת ההדגמה").replace(/\s*↗$/, "") + " בכרטיסייה חדשה";
    renderCase(project, fullAction);
    dialog.classList.toggle("project-website", Boolean(project.website));
    dialog.classList.toggle("project-interface", project.imageType === "interface");
    const title = byId("project-name");
    title.textContent = project.name;
    title.lang = project.lang || "en";
    title.dir = project.dir || "ltr";
    byId("project-context").textContent = project.demo ? "הדגמה עם נתונים לדוגמה" : project.subtitle;
    byId("project-summary").textContent = project.summary;
    byId("project-facts").replaceChildren(...project.facts.map(text => {
      const item = document.createElement("li");
      item.textContent = text;
      return item;
    }));
    byId("project-edition").textContent = project.edition;
    setProjectImage(byId("project-image"), project, "(max-width:680px) 90vw, (max-width:1280px) 66vw, 870px");
    byId("project-image").alt = project.caption;
    byId("project-caption").textContent = project.caption;
    const fullLink = byId("project-full");
    fullLink.href = project.website || project.demo || link.href;
    fullLink.textContent = fullAction;
    demoButton.hidden = !project.demo;
    showView(project.demo ? "demo" : "about");
    about.scrollTop = 0;
  }

  projectRetry.onclick = () => openProject(opener);
  document.addEventListener("click", event => {
    const link = event.target.closest("a[data-project]");
    if (!link || link.dataset.project === "bookeasy" || !projectSources.has(link.dataset.project) || event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
    event.preventDefault();
    openProject(link);
  });
  demoButton.onclick = () => showView("demo");
  aboutButton.onclick = () => showView("about");
  const closeProject = () => dismiss(dialog, opener);
  closeButton.onclick = closeProject;
  dialog.addEventListener("cancel", event => {
    event.preventDefault();
    closeProject();
  });
  dialog.addEventListener("click", event => {
    if (event.target !== dialog) return;
    const r = dialog.getBoundingClientRect();
    if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) closeProject();
  });
  dialog.addEventListener("close", () => {
    if (dialog.open) return;
    cancelRequest(dialog);
    removeFrame();
    activeProject = null;
  });
})();
