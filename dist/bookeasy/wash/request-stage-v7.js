(() => {
  "use strict";
  const base = document.currentScript.src;
  const asset = (path) => window.localAsset?.(path) || new URL(path, base).href;
  const defaultAngle = 0.815;

  window.createBookingStage = function (stage, profile) {
    const canvas = stage.querySelector("canvas");
    const poster = stage.querySelector(".poster");
    const glimpse = document.getElementById("treatment-glimpse");
    const closeup = document.getElementById("glimpse-image");
    const caption = document.getElementById("glimpse-caption");
    const next = document.getElementById("glimpse-next");
    const turn = document.getElementById("turn-car");
    const actions = document.getElementById("bay-actions");
    const watch = document.getElementById("watch-wash");
    watch.hidden = !profile.services.wash;
    const motion = (window.bookEasyMotion || matchMedia("(prefers-reduced-motion: reduce)"));
    const connection = navigator.connection;
    const saveData = connection?.saveData || ["2g", "slow-2g"].includes(connection?.effectiveType);
    let stillsOnly = !canvas.transferControlToOffscreen || !window.Worker || saveData;
    let worker,
      probe,
      fetching,
      missingModel = false,
      clipped = false,
      ready = false,
      drawing = false,
      request = 0;
    let sizeChanged = true,
      sequence = 0,
      generation = 0,
      stamp = 0;
    let vehicle = "",
      current = "",
      steps = [],
      index = 0,
      angle = defaultAngle;
    let comparing = false;
    const tasks = new Map();
    const data = stage.dataset;
    const staticMode = () => Boolean(data.bay) || motion.matches || stillsOnly || missingModel;
    const film = window.createWashFilm(stage, asset, profile, step, () => {
      data.bay = "compare";
      data.renderer = "stills";
      data.phase = data.tool = "";
      showStill();
    });
    function showStill() {
      glimpse.hidden = !current || data.bay === "film" || !(comparing || staticMode());
      next.hidden = glimpse.hidden || steps.length < 2;
      next.textContent = index === steps.length - 1 ? "לשלב הראשון" : "לשלב הבא";
      if (glimpse.hidden) return;
      const key = steps[index];
      const name = profile.services[key].name;
      const url = asset(window.detailAsset(vehicle, key, "after"));
      if (closeup.src !== url) {
        closeup.style.visibility = "hidden";
        closeup.src = url;
      }
      closeup.alt = name + " · " + profile.vehicleTypes[vehicle] + " · אחרי הטיפול";
      caption.textContent = name;
    }
    closeup.addEventListener("load", () => {
      if (closeup.currentSrc === closeup.src) closeup.style.visibility = "";
    });
    poster.addEventListener("load", () => {
      if (poster.currentSrc === poster.src) poster.style.visibility = "";
    });
    poster.addEventListener("error", () => {
      poster.style.visibility = "";
    });
    function step(i) {
      index = i;
      data.step = steps[i] || "";
      data.phase = data.tool = "";
      if (data.bay === "film") setPoster(window.detailAsset(vehicle, data.step, "before"));
      showStill();
      stage.dispatchEvent(
        new CustomEvent("treatmentstep", { detail: { key: current, step: data.step, comparing } }),
      );
    }
    next.addEventListener("click", () => step((index + 1) % steps.length));
    function setPoster(path) {
      const src = asset(path);
      if (poster.src !== src) {
        // Never leave the previous vehicle visible under a loading film.
        poster.style.visibility = "hidden";
        poster.src = src;
      }
      poster.alt = profile.vehicleTypes[vehicle] + (current ? " · " + profile.services[data.step].name : "");
    }
    function updateFilm() {
      // The order form can change the vehicle while the stage is hidden.
      // Only request that vehicle's film if the visitor returns to the picker.
      const visible = !document.hidden && !clipped && Boolean(stage.clientHeight);
      if (visible && data.bay === "film" && !data.phase) film.start(vehicle, steps);
      else film.visibility(visible);
    }
    function select(key, compare = false, rotateModel = false) {
      const service = profile.services[key];
      if (key && !service) return;
      film.stop();
      stamp++;
      sizeChanged = true;
      current = key;
      comparing = compare;
      // A model and its worker are only needed on explicit 360° requests.
      if (!rotateModel) {
        data.bay = !key ? "poster" : compare || motion.matches || saveData ? "compare" : "film";
        delete data.triangles;
        if (fetching) {
          generation++;
          fetching.abort();
          fetching = null;
        }
      } else delete data.bay;
      turn.hidden = motion.matches || stillsOnly || missingModel;
      actions.hidden = data.bay !== "poster" || (turn.hidden && watch.hidden);
      if (data.bay) stage.removeAttribute("aria-busy");
      data.renderer = "stills";
      data.effect = key;
      steps = key ? service.package || [key] : [];
      angle = defaultAngle;
      canvas.hidden = true;
      step(0);
      if (data.bay !== "film")
        setPoster(rotateModel ? "garage/" + vehicle + ".webp" : window.detailAsset(vehicle, "wash", "after"));
      if (data.bay === "poster") data.phase = "wide";
      updateFilm();
      launch();
      schedule();
    }
    turn.addEventListener("click", () => {
      select("", false, true);
      document.getElementById("end-preview").focus({ preventScroll: true });
    });
    function stopWorker() {
      stillsOnly = true;
      stage.removeAttribute("aria-busy");
      fetching?.abort();
      worker?.terminate();
      worker = null;
      ready = false;
      canvas.hidden = true;
      turn.hidden = true;
      if (!data.bay) {
        data.renderer = "stills";
        data.phase = data.tool = "";
      }
      for (const { reject, timer } of tasks.values()) {
        clearTimeout(timer);
        reject(new Error("Stage unavailable"));
      }
      tasks.clear();
      showStill();
    }
    function send(type, payload, transfer = []) {
      return new Promise((resolve, reject) => {
        const id = ++sequence;
        const timer = setTimeout(() => {
          tasks.delete(id);
          reject(new Error("Stage took too long"));
        }, 22000);
        tasks.set(id, { resolve, reject, timer });
        worker.postMessage({ id, type, payload }, transfer);
      });
    }
    async function launch() {
      if (ready || fetching || staticMode() || document.hidden || clipped || !vehicle || comparing) return;
      const version = generation;
      stage.setAttribute("aria-busy", "true");
      const controller = (fetching = new AbortController());
      const timer = setTimeout(() => controller.abort(), 22000);
      try {
        if (!worker) {
          worker = new Worker(asset("request-worker-v7.js"));
          worker.onmessage = ({ data }) => {
            if (data.lost) {
              stopWorker();
              return;
            }
            const task = tasks.get(data.id);
            if (!task) return;
            tasks.delete(data.id);
            clearTimeout(task.timer);
            if (data.error) task.reject(new Error(data.error));
            else task.resolve(data.result);
          };
          worker.onerror = stopWorker;
          const screen = canvas.transferControlToOffscreen();
          probe = send("probe", screen, [screen]);
        }
        data.driver = await probe;
        if (version !== generation) return;
        const response = await fetch(asset("garage/" + vehicle + ".json"), { signal: controller.signal });
        if (!response.ok) throw new Error("Missing vehicle");
        const spec = await response.json();
        if (spec.id !== vehicle) throw new Error("Wrong model");
        const mesh = await fetch(asset("garage/" + spec.id + ".bin"), { signal: controller.signal });
        if (!mesh.ok) throw new Error("Missing geometry");
        spec.mesh = await mesh.arrayBuffer();
        if (version !== generation) return;
        await send("start", spec, [spec.mesh]);
        if (version !== generation) return;
        ready = sizeChanged = true;
        schedule();
      } catch {
        if (version !== generation) return;
        if (!data.driver) return stopWorker();
        // A missing or malformed mesh only affects this vehicle. Retain the
        // transferred canvas and worker so the next selection can recover.
        missingModel = true;
        stage.removeAttribute("aria-busy");
        showStill();
      } finally {
        clearTimeout(timer);
        if (fetching === controller) fetching = null;
      }
    }
    function changeVehicle(id) {
      if (id === vehicle) return;
      generation++;
      fetching?.abort();
      fetching = null;
      missingModel = false;
      ready = false;
      vehicle = data.vehicle = id;
      delete data.triangles;
      select(current, comparing);
    }
    function schedule() {
      if (ready && !drawing && !request && !staticMode() && !clipped && !document.hidden && !comparing)
        request = requestAnimationFrame(draw);
    }
    async function draw(now) {
      request = 0;
      if (
        !ready ||
        staticMode() ||
        clipped ||
        document.hidden ||
        comparing ||
        !stage.clientWidth ||
        !stage.clientHeight
      )
        return;
      const latest = stamp;
      let dimensions;
      if (sizeChanged) {
        const software = /swiftshader|software|llvmpipe/i.test(data.driver);
        const dpr = Math.max(window.devicePixelRatio || 1, software ? 1 : 1.32);
        const detailFloor = Math.min(1, 344 / (stage.clientWidth * dpr));
        dimensions = [
          stage.clientWidth,
          stage.clientHeight,
          dpr,
          software ? Math.max(detailFloor, 0.84) : 1,
        ];
        sizeChanged = false;
      }
      drawing = true;
      try {
        const result = await send("draw", { angle, clock: now, dimensions });
        if (latest !== stamp || staticMode() || document.hidden || clipped || result.vehicle !== vehicle)
          return;
        stage.removeAttribute("aria-busy");
        canvas.hidden = false;
        data.renderer = "webgl";
        data.phase = result.phase;
        data.triangles = result.triangles;
      } catch {
        if (latest === stamp) stopWorker();
      } finally {
        drawing = false;
        if (sizeChanged || stamp !== latest) schedule();
      }
    }
    function resize() {
      sizeChanged = true;
      updateFilm();
      schedule();
    }
    new ResizeObserver(resize).observe(stage);
    function visibilityChanged() {
      updateFilm();
      launch();
      schedule();
    }
    if (window.IntersectionObserver)
      new IntersectionObserver(([entry]) => {
        clipped = !entry.isIntersecting;
        visibilityChanged();
      }).observe(stage);
    document.addEventListener("visibilitychange", visibilityChanged);
    const reduced = () => {
      stamp++;
      data.motion = motion.matches ? "still" : "full";
      if (data.bay) return select(current, comparing);
      if (motion.matches) {
        stage.removeAttribute("aria-busy");
        canvas.hidden = true;
        data.renderer = "stills";
        data.phase = data.tool = "";
      }
      showStill();
      visibilityChanged();
    };
    motion.addEventListener("change", reduced);
    reduced();

    // Do not capture vertical scrolling, taps on the comparison, or pinch zoom.
    let drag;
    function rotate(to) {
      if (!ready || staticMode() || comparing) return;
      angle = to;
      stamp++;
      schedule();
    }
    canvas.addEventListener("pointerdown", (e) => {
      if (e.isPrimary && e.button === 0) {
        drag = { id: e.pointerId, x: e.clientX, start: angle };
        canvas.setPointerCapture(e.pointerId);
      }
    });
    canvas.addEventListener("pointermove", (e) => {
      if (e.pointerId !== drag?.id) return;
      const dx = e.clientX - drag.x;
      if (Math.abs(dx) > 3) rotate(drag.start - (dx * 5) / stage.clientWidth);
    });
    canvas.addEventListener("lostpointercapture", () => (drag = null));
    for (const direction of [-1, 1]) {
      document
        .querySelector('[data-turn="' + direction + '"]')
        .addEventListener("click", () => rotate(angle + (direction * Math.PI) / 6));
    }
    return {
      changeVehicle,
      play: (key) => select(key),
      compare: (key) => select(key, true),
      clear: () => select(""),
      cancel(key) {
        if (key === current) select("");
      },
    };
  };
})();
