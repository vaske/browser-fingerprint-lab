import { UnsupportedSignalError, type SignalCollector } from "../types.js";
/** Returns named limits only; arrays are normalized before JSON snapshotting. */
export const graphicsCollectors: Record<"webgl2", SignalCollector> = {
  webgl2: {
    name: "webgl2",
    category: "Graphics",
    collect() {
      const gl = document.createElement("canvas").getContext("webgl2");
      if (!gl) throw new UnsupportedSignalError("WebGL 2 is unavailable");
      try {
        const parameterNames = [
          "MAX_TEXTURE_SIZE",
          "MAX_CUBE_MAP_TEXTURE_SIZE",
          "MAX_RENDERBUFFER_SIZE",
          "MAX_VIEWPORT_DIMS",
          "MAX_COMBINED_TEXTURE_IMAGE_UNITS",
          "MAX_VERTEX_TEXTURE_IMAGE_UNITS",
          "MAX_TEXTURE_IMAGE_UNITS",
          "MAX_VERTEX_ATTRIBS",
          "MAX_VERTEX_UNIFORM_VECTORS",
          "MAX_FRAGMENT_UNIFORM_VECTORS",
          "MAX_VARYING_VECTORS",
          "ALIASED_LINE_WIDTH_RANGE",
          "ALIASED_POINT_SIZE_RANGE",
          "RED_BITS",
          "GREEN_BITS",
          "BLUE_BITS",
          "ALPHA_BITS",
          "DEPTH_BITS",
          "STENCIL_BITS",
          "MAX_3D_TEXTURE_SIZE",
          "MAX_ARRAY_TEXTURE_LAYERS",
          "MAX_COLOR_ATTACHMENTS",
          "MAX_DRAW_BUFFERS",
          "MAX_SAMPLES",
          "MAX_UNIFORM_BUFFER_BINDINGS",
          "MAX_UNIFORM_BLOCK_SIZE",
          "MAX_TRANSFORM_FEEDBACK_INTERLEAVED_COMPONENTS",
          "MAX_VERTEX_OUTPUT_COMPONENTS",
          "MAX_FRAGMENT_INPUT_COMPONENTS",
          "MAX_ELEMENT_INDEX",
          "MAX_SERVER_WAIT_TIMEOUT",
        ];
        const constants = gl as unknown as Record<string, number>;
        const limits = Object.fromEntries(
          parameterNames.map((name) => {
            const value = gl.getParameter(constants[name]);
            return [
              name,
              ArrayBuffer.isView(value)
                ? Array.from(value as unknown as ArrayLike<number>)
                : value,
            ];
          }),
        );
        const precision: Record<string, unknown> = {};
        for (const [stageName, stage] of [
          ["vertex", gl.VERTEX_SHADER],
          ["fragment", gl.FRAGMENT_SHADER],
        ] as const) {
          const formats: Record<string, unknown> = {};
          for (const [name, type] of [
            ["lowFloat", gl.LOW_FLOAT],
            ["mediumFloat", gl.MEDIUM_FLOAT],
            ["highFloat", gl.HIGH_FLOAT],
            ["lowInt", gl.LOW_INT],
            ["mediumInt", gl.MEDIUM_INT],
            ["highInt", gl.HIGH_INT],
          ] as const) {
            const value = gl.getShaderPrecisionFormat(stage, type);
            formats[name] = value
              ? {
                  precision: value.precision,
                  rangeMin: value.rangeMin,
                  rangeMax: value.rangeMax,
                }
              : null;
          }
          precision[stageName] = formats;
        }
        const attributes = gl.getContextAttributes();
        if (gl.isContextLost())
          throw new UnsupportedSignalError("WebGL 2 context was lost");
        return {
          vendor: gl.getParameter(gl.VENDOR),
          renderer: gl.getParameter(gl.RENDERER),
          version: gl.getParameter(gl.VERSION),
          shadingLanguageVersion: gl.getParameter(gl.SHADING_LANGUAGE_VERSION),
          limits,
          precision,
          extensions: gl.getSupportedExtensions()?.sort() ?? null,
          attributes: attributes
            ? {
                alpha: attributes.alpha,
                antialias: attributes.antialias,
                depth: attributes.depth,
                stencil: attributes.stencil,
                premultipliedAlpha: attributes.premultipliedAlpha,
                preserveDrawingBuffer: attributes.preserveDrawingBuffer,
              }
            : null,
        };
      } finally {
        gl.getExtension("WEBGL_lose_context")?.loseContext();
      }
    },
  },
};
