import {
  LIVE_FRAME_JPEG_QUALITY,
  LIVE_FRAME_MAX_WIDTH,
} from "./config.js";

export class CameraError extends Error {
  constructor(message) {
    super(message);
    this.name = "CameraError";
  }
}

export function isCameraSupported() {
  return Boolean(
    navigator.mediaDevices &&
      typeof navigator.mediaDevices.getUserMedia === "function",
  );
}

export async function enumerateCameras() {
  if (!navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) {
    return [];
  }

  try {
    const devices = await navigator.mediaDevices.enumerateDevices();
    return devices
      .filter((device) => device.kind === "videoinput")
      .map((device, index) => ({
        deviceId: device.deviceId,
        label: device.label || `Cámara ${index + 1}`,
      }));
  } catch (error) {
    throw new CameraError(cameraErrorMessage(error));
  }
}

export function cameraErrorMessage(error) {
  switch (error?.name) {
    case "NotAllowedError":
    case "SecurityError":
      return "No se concedió permiso para usar la cámara. Revisa los permisos del navegador y vuelve a intentarlo.";
    case "NotFoundError":
    case "DevicesNotFoundError":
      return "No se encontró una cámara conectada a este dispositivo.";
    case "NotReadableError":
    case "TrackStartError":
      return "La cámara no está disponible. Puede estar siendo usada por otra aplicación.";
    case "OverconstrainedError":
      return "La cámara seleccionada no admite la configuración solicitada. Elige otra cámara.";
    default:
      return error instanceof Error && error.message
        ? error.message
        : "No se pudo iniciar la cámara. Comprueba el dispositivo y vuelve a intentarlo.";
  }
}

export class CameraController {
  #video;
  #stream = null;
  #captureCanvas = document.createElement("canvas");
  #generation = 0;
  #abortController = null;
  #active = false;

  constructor(video) {
    this.#video = video;
  }

  get active() {
    return this.#active;
  }

  async start({
    deviceId = "",
    facingMode = "user",
    getIntervalMs,
    onFrame,
    onError,
    onUnexpectedStop,
  }) {
    this.stop();
    if (!isCameraSupported()) {
      throw new CameraError(
        "Este navegador no permite acceder a la cámara. La cámara requiere un navegador actualizado y una conexión segura (localhost o HTTPS).",
      );
    }

    const generation = this.#generation;
    const videoConstraints = {
      width: { ideal: 640 },
      height: { ideal: 480 },
      frameRate: { ideal: 15, max: 30 },
    };
    if (deviceId) {
      videoConstraints.deviceId = { exact: deviceId };
    } else {
      videoConstraints.facingMode = { ideal: facingMode };
    }

    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: videoConstraints,
      });
    } catch (error) {
      if (generation !== this.#generation) {
        return false;
      }
      throw new CameraError(cameraErrorMessage(error));
    }

    if (generation !== this.#generation) {
      stream.getTracks().forEach((track) => track.stop());
      return false;
    }

    this.#stream = stream;
    this.#video.srcObject = stream;
    try {
      await this.#video.play();
    } catch (error) {
      if (generation === this.#generation) {
        this.stop();
        throw new CameraError(cameraErrorMessage(error));
      }
      return false;
    }

    if (generation !== this.#generation) {
      stream.getTracks().forEach((track) => track.stop());
      return false;
    }

    this.#active = true;
    const controller = new AbortController();
    this.#abortController = controller;
    for (const track of stream.getVideoTracks()) {
      track.addEventListener(
        "ended",
        () => {
          if (this.#stream === stream) {
            this.stop();
            onUnexpectedStop?.(
              new CameraError("La conexión con la cámara se interrumpió."),
            );
          }
        },
        { once: true },
      );
    }

    void this.#processFrames({
      generation,
      signal: controller.signal,
      getIntervalMs,
      onFrame,
      onError,
    });
    return true;
  }

  stop() {
    this.#generation += 1;
    this.#active = false;
    this.#abortController?.abort();
    this.#abortController = null;

    const stream = this.#stream;
    this.#stream = null;
    if (stream) {
      stream.getTracks().forEach((track) => track.stop());
    }
    this.#video.pause();
    this.#video.srcObject = null;
    this.#captureCanvas.width = 0;
    this.#captureCanvas.height = 0;
  }

  async #processFrames({
    generation,
    signal,
    getIntervalMs,
    onFrame,
    onError,
  }) {
    while (!signal.aborted && generation === this.#generation) {
      const startedAt = performance.now();
      try {
        const frame = await this.#captureFrame();
        if (signal.aborted || generation !== this.#generation) {
          return;
        }
        await onFrame(frame, signal);
      } catch (error) {
        if (signal.aborted || generation !== this.#generation) {
          return;
        }
        this.stop();
        onError(error);
        return;
      }

      const elapsed = performance.now() - startedAt;
      await waitFor(Math.max(0, getIntervalMs() - elapsed), signal);
    }
  }

  async #captureFrame() {
    const sourceWidth = this.#video.videoWidth;
    const sourceHeight = this.#video.videoHeight;
    if (!sourceWidth || !sourceHeight) {
      throw new CameraError("La cámara no está entregando fotogramas.");
    }

    const scale = Math.min(1, LIVE_FRAME_MAX_WIDTH / sourceWidth);
    const width = Math.max(1, Math.round(sourceWidth * scale));
    const height = Math.max(1, Math.round(sourceHeight * scale));
    this.#captureCanvas.width = width;
    this.#captureCanvas.height = height;
    const context = this.#captureCanvas.getContext("2d");
    if (!context) {
      throw new CameraError("No se pudo preparar el fotograma de la cámara.");
    }
    context.drawImage(this.#video, 0, 0, width, height);

    const blob = await new Promise((resolve, reject) => {
      this.#captureCanvas.toBlob(
        (frameBlob) => {
          if (frameBlob) {
            resolve(frameBlob);
          } else {
            reject(new CameraError("No se pudo codificar el fotograma."));
          }
        },
        "image/jpeg",
        LIVE_FRAME_JPEG_QUALITY,
      );
    });
    return { blob, width, height };
  }
}

function waitFor(milliseconds, signal) {
  if (milliseconds <= 0 || signal.aborted) {
    return Promise.resolve();
  }

  return new Promise((resolve) => {
    const finish = () => {
      window.clearTimeout(timeoutId);
      signal.removeEventListener("abort", finish);
      resolve();
    };
    const timeoutId = window.setTimeout(finish, milliseconds);
    signal.addEventListener("abort", finish, { once: true });
  });
}
