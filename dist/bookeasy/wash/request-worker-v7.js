let canvas, context, renderer;
self.onmessage = ({ data: { id, type, payload } }) => {
  try {
    let result;
    if (type === "probe") {
      canvas = payload;
      context = canvas.getContext("webgl2", { alpha: true, antialias: true, powerPreference: "low-power" });
      if (!context) throw new Error("WebGL unavailable");
      canvas.addEventListener("webglcontextlost", () => self.postMessage({ lost: true }));
      const labels = context.getExtension("WEBGL_debug_renderer_info");
      result = context.getParameter(labels?.UNMASKED_RENDERER_WEBGL || context.RENDERER);
    } else if (type === "start") {
      if (!renderer)
        importScripts(
          "vendor/three.min.js",
          "garage/form.js",
          "garage/mesh.js",
          "garage/cabin.js",
          "garage/care.js",
          "garage/bonnet.js",
          "garage/studio.js",
        );
      renderer?.dispose();
      renderer = makeStudio(canvas, context, payload, renderer?.render);
    } else if (type === "draw") {
      const { angle, service, progress, dimensions, clock } = payload;
      if (dimensions) renderer.resize(...dimensions);
      result = renderer.draw(angle, 0.195, service, progress, clock);
    }
    self.postMessage({ id, result });
  } catch (error) {
    self.postMessage({ id, error: error.message });
  }
};
