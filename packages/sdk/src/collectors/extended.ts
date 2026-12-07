import { UnsupportedSignalError, type SignalCollector } from "../types.js";
import { digest } from "../normalization.js";
export const extendedCollectors: Record<
  "audio" | "fonts" | "runtime",
  SignalCollector
> = {
  audio: {
    name: "audio",
    category: "Audio",
    async collect({ signal }) {
      if (typeof OfflineAudioContext === "undefined")
        throw new UnsupportedSignalError(
          "Offline audio rendering is unavailable",
        );
      // Offline rendering never connects to an output device or requests microphone access.
      const context = new OfflineAudioContext(1, 4096, 44100);
      const oscillator = context.createOscillator(),
        compressor = context.createDynamicsCompressor();
      oscillator.type = "triangle";
      oscillator.frequency.value = 10000;
      compressor.threshold.value = -50;
      compressor.knee.value = 40;
      compressor.ratio.value = 12;
      compressor.attack.value = 0;
      compressor.release.value = 0.25;
      oscillator.connect(compressor);
      compressor.connect(context.destination);
      let started = false,
        stopped = false;
      const stop = () => {
        if (started && !stopped) {
          stopped = true;
          try {
            oscillator.stop();
          } catch {
            /* Already stopped by the renderer. */
          }
        }
      };
      const release = () => {
        stop();
        oscillator.disconnect();
        compressor.disconnect();
      };
      signal.addEventListener("abort", release, { once: true });
      try {
        if (signal.aborted) throw signal.reason;
        oscillator.start(0);
        started = true;
        const buffer = await context.startRendering();
        if (signal.aborted) throw signal.reason;
        const values = Array.from(buffer.getChannelData(0));
        return {
          sha256: await digest(values),
          sampleRate: buffer.sampleRate,
          frames: buffer.length,
          channels: buffer.numberOfChannels,
          method: "triangle-compressor-v1",
        };
      } catch (error) {
        if (
          error instanceof DOMException &&
          ["NotAllowedError", "SecurityError", "NotSupportedError"].includes(
            error.name,
          )
        )
          throw new UnsupportedSignalError(
            "Offline audio rendering is blocked or unsupported",
          );
        throw error;
      } finally {
        signal.removeEventListener("abort", release);
        release();
      }
    },
  },
  fonts: {
    name: "fonts",
    category: "Typography",
    collect() {
      const context = document.createElement("canvas").getContext("2d");
      if (!context)
        throw new UnsupportedSignalError(
          "Canvas text measurement is unavailable",
        );
      const text = "mmmmmmmmmmlliWW0123456789",
        size = 72;
      const bases = ["monospace", "sans-serif", "serif"];
      const measure = (font: string) => {
        context.font = `${size}px ${font}`;
        return context.measureText(text).width;
      };
      const widths = bases.map(measure);
      const families = [
        "Arial",
        "Arial Black",
        "Calibri",
        "Cambria",
        "Courier New",
        "Georgia",
        "Helvetica Neue",
        "Times New Roman",
        "Trebuchet MS",
        "Verdana",
      ];
      if (!document.fonts)
        throw new UnsupportedSignalError("Font loading state is unavailable");
      const pageFamilies = new Set<string>();
      document.fonts.forEach((face) =>
        pageFamilies.add(
          face.family
            .replace(/^["']|["']$/g, "")
            .trim()
            .toLowerCase(),
        ),
      );
      const fonts = families.map((family) => {
        // check() alone can report true for an unloaded FontFace. Never measure
        // named page faces: they can start a download when used by canvas.
        if (
          pageFamilies.has(family.toLowerCase()) ||
          !document.fonts.check(`${size}px "${family}"`, text)
        )
          return { family, widths: null, differsFromFallback: null };
        const measured = bases.map((base) => measure(`"${family}",${base}`));
        return {
          family,
          widths: measured,
          differsFromFallback: measured.some((width, i) => width !== widths[i]),
        };
      });
      return {
        method: "canvas-width-v1",
        text,
        sizePx: size,
        bases,
        widths,
        fonts,
      };
    },
  },
  runtime: {
    name: "runtime",
    category: "Runtime",
    collect({ signal }) {
      const samplesMs: number[] = [];
      let checksum = 0;
      // Bounded workload, deliberately variable: a performance observation, never an identity signal.
      for (let sample = 0; sample < 7; sample++) {
        if (signal.aborted) throw signal.reason;
        const start = performance.now();
        for (let i = 1; i <= 20000; i++)
          checksum = (checksum + Math.imul(i, i ^ sample)) | 0;
        samplesMs.push(performance.now() - start);
      }
      const sorted = [...samplesMs].sort((a, b) => a - b);
      return {
        method: "integer-loop-v1",
        iterationsPerSample: 20000,
        samplesMs,
        medianMs: sorted[3],
        minMs: sorted[0],
        maxMs: sorted[6],
        checksum,
      };
    },
  },
};
