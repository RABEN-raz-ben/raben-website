(() => {
  "use strict";

  // Give each viewing its own media element. After a switch, late media
  // events and rejected play promises must not affect the next preview.
  window.createWashFilm = function (stage, asset, profile, step, showComparison) {
    const button = document.getElementById("film-toggle");
    const data = stage.dataset;
    const tools = { wash: "water", vacuum: "interior" };
    let film = null;
    let queued = null;
    let paused = false;
    let timeout;

    function release(video) {
      if (!video) return;
      video.pause();
      video.removeAttribute("src");
      video.load();
      video.remove();
    }

    function stop() {
      clearTimeout(timeout);
      button.hidden = true;
      const old = film;
      film = null;
      release(old);
      release(queued);
      queued = null;
    }

    function fail() {
      stop();
      showComparison();
    }

    // A stalled connection should never hold the viewer on an empty frame
    // for longer than the demonstration. Ignore a timer from a previous play.
    function watchBuffer(video) {
      clearTimeout(timeout);
      const position = video.currentTime;
      timeout = setTimeout(() => {
        if (film !== video || paused || video.paused || video.ended || document.hidden) return;
        if (video.currentTime <= position && video.readyState < HTMLMediaElement.HAVE_FUTURE_DATA)
          fail();
      }, 7000);
    }

    function pause(value) {
      paused = value;
      button.classList.toggle("paused", value);
      button.setAttribute("aria-label", value ? "המשך ההמחשה" : "השהיית ההמחשה");
      if (value) {
        clearTimeout(timeout);
        data.phase = "paused";
        film.pause();
      }
    }

    function visibility(visible) {
      if (!film || paused || film.ended) return;
      if (!visible) {
        clearTimeout(timeout);
        film.pause();
        return;
      }
      if (!film.paused) return;
      const active = film;
      if (active.readyState < HTMLMediaElement.HAVE_FUTURE_DATA) watchBuffer(active);
      active.play().catch((error) => {
        if (film !== active || error.name === "AbortError") return;
        if (error.name === "NotAllowedError") pause(true);
        else fail();
      });
    }

    function start(vehicle, steps) {
      // Keep one rendition across rotation, zoom and all chapters. The
      // standalone document contains the full-size edit only.
      const compact = !window.localAsset &&
        (matchMedia("(max-width: 48rem)").matches || navigator.connection?.effectiveType === "3g");
      const source = (key) => asset("bay/" + vehicle + "/" + key + (compact ? "-mobile.mp4" : ".mp4"));
      function prepare(key) {
        const video = document.createElement("video");
        video.playsInline = video.muted = video.defaultMuted = true;
        video.setAttribute("aria-label", "המחשה ממוחשבת · " + profile.services[key].name + " · " + profile.vehicleTypes[vehicle]);
        video.setAttribute("aria-describedby", "film-" + key);
        video.disablePictureInPicture = true;
        video.preload = "auto";
        video.src = source(key);
        return video;
      }
      // Both full 10s edits fit the package's 11.4s runtime. Keep the
      // configured service order, even in a custom business profile.
      const rate = steps.length === 1 ? 1 : steps.length * 0.875;
      function play(index) {
        const old = film;
        const video = (film = queued || prepare(steps[index]));
        queued = null;
        release(old);
        if (index) step(index);
        if (video.error) return fail();
        video.id = "wash-film";
        video.defaultPlaybackRate = video.playbackRate = rate;
        stage.append(video);
        data.phase = "loading";
        const on = (type, handler) => video.addEventListener(type, () => {
          if (video === film) handler();
        });
        on("error", fail);
        on("waiting", () => {
          if (!video.paused) watchBuffer(video);
        });
        on("playing", () => {
          clearTimeout(timeout);
          if (video.paused) return;
          video.classList.add("started");
          data.phase = "playing";
          data.tool = tools[steps[index]] || steps[index];
          // Start fetching only the next included service, once this one
          // is already visible. Never download a separate package movie.
          if (!queued && index + 1 < steps.length) queued = prepare(steps[index + 1]);
        });
        on("timeupdate", () => {
          if (video.duration) {
            const progress = (index + video.currentTime / video.duration) / steps.length;
            stage.style.setProperty("--played", progress * 100 + "%");
          }
        });
        on("ended", () => {
          clearTimeout(timeout);
          if (index + 1 < steps.length) return play(index + 1);
          data.phase = "wide";
          data.tool = "";
          button.hidden = true;
        });
        visibility(!document.hidden && Boolean(stage.clientHeight));
      }
      data.renderer = "film";
      stage.style.setProperty("--played", "0%");
      button.hidden = false;
      pause(false);
      play(0);
    }

    button.addEventListener("click", () => {
      if (!film) return;
      pause(!paused);
      if (!paused) visibility(true);
    });
    return { start, stop, visibility };
  };
})();
