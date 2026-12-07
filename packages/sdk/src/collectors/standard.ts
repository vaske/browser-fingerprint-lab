import {
  defaultCollectorNames,
  UnsupportedSignalError,
  type SignalCollector,
} from "../types.js";
import { digest } from "../normalization.js";
export const standardCollectors: Record<
  (typeof defaultCollectorNames)[number],
  SignalCollector
> = {
  browser: {
    name: "browser",
    category: "Browser",
    collect: () => ({
      userAgent: navigator.userAgent,
      languages: [...navigator.languages],
      platform: navigator.platform,
      cookieEnabled: navigator.cookieEnabled,
    }),
  },
  display: {
    name: "display",
    category: "Display",
    collect: () => ({
      width: screen.width,
      height: screen.height,
      availableWidth: screen.availWidth,
      availableHeight: screen.availHeight,
      colorDepth: screen.colorDepth,
      pixelRatio: devicePixelRatio,
    }),
  },
  hardware: {
    name: "hardware",
    category: "Hardware",
    collect: () => ({
      logicalCores: navigator.hardwareConcurrency ?? null,
      deviceMemoryGB:
        (navigator as Navigator & { deviceMemory?: number }).deviceMemory ??
        null,
      maxTouchPoints: navigator.maxTouchPoints ?? null,
    }),
  },
  environment: {
    name: "environment",
    category: "Environment",
    collect: () => ({
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      locale: Intl.DateTimeFormat().resolvedOptions().locale,
    }),
  },
  canvas: {
    name: "canvas",
    category: "Graphics",
    collect: async () => {
      const canvas = document.createElement("canvas");
      canvas.width = 320;
      canvas.height = 80;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new UnsupportedSignalError("Canvas 2D is unavailable");
      ctx.fillStyle = "#eee7d6";
      ctx.fillRect(0, 0, 320, 80);
      ctx.fillStyle = "#245f50";
      ctx.font = "19px sans-serif";
      ctx.fillText("Fingerprint Lab ∑ Ω 012345", 12, 35);
      ctx.globalCompositeOperation = "multiply";
      ctx.fillStyle = "#e7b658";
      ctx.beginPath();
      ctx.arc(230, 40, 25, 0, Math.PI * 2);
      ctx.fill();
      return {
        sha256: await digest(canvas.toDataURL()),
        method: "text-arc-v2",
        width: 320,
        height: 80,
      };
    },
  },
  webgl: {
    name: "webgl",
    category: "Graphics",
    collect: () => {
      const gl = document.createElement("canvas").getContext("webgl");
      if (!gl) throw new UnsupportedSignalError("WebGL is unavailable");
      try {
        const ext = gl.getExtension("WEBGL_debug_renderer_info");
        return {
          vendor: gl.getParameter(gl.VENDOR),
          renderer: gl.getParameter(gl.RENDERER),
          version: gl.getParameter(gl.VERSION),
          unmaskedVendor: ext
            ? gl.getParameter(ext.UNMASKED_VENDOR_WEBGL)
            : null,
          unmaskedRenderer: ext
            ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)
            : null,
          maxTextureSize: gl.getParameter(gl.MAX_TEXTURE_SIZE),
        };
      } finally {
        gl.getExtension("WEBGL_lose_context")?.loseContext();
      }
    },
  },
  capabilities: {
    name: "capabilities",
    category: "Capabilities",
    collect: () => ({
      webAssembly: typeof WebAssembly !== "undefined",
      webRTC: typeof RTCPeerConnection !== "undefined",
      serviceWorker: "serviceWorker" in navigator,
      webGPU: "gpu" in navigator,
      offscreenCanvas: typeof OffscreenCanvas !== "undefined",
      pdfViewer: navigator.pdfViewerEnabled ?? null,
    }),
  },
  automation: {
    name: "automation",
    category: "Automation",
    collect: () => ({
      webdriver: navigator.webdriver ?? null,
      note: "An exposed automation indicator is an observation, not a bot classification.",
    }),
  },
};
