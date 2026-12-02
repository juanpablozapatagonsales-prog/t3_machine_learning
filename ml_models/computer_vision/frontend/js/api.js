import { API_BASE_URL, API_TIMEOUT_MS } from "./config.js";

export class ApiError extends Error {
  constructor(message, kind, status = null) {
    super(message);
    this.name = "ApiError";
    this.kind = kind;
    this.status = status;
  }
}

function isDetectionResponse(value) {
  return (
    value !== null &&
    typeof value === "object" &&
    Number.isInteger(value.count) &&
    value.count >= 0 &&
    Number.isInteger(value.image_width) &&
    value.image_width > 0 &&
    Number.isInteger(value.image_height) &&
    value.image_height > 0 &&
    Array.isArray(value.faces) &&
    value.faces.length === value.count &&
    value.faces.every(
      (face) =>
        face !== null &&
        typeof face === "object" &&
        Number.isInteger(face.x) &&
        face.x >= 0 &&
        Number.isInteger(face.y) &&
        face.y >= 0 &&
        Number.isInteger(face.width) &&
        face.width > 0 &&
        Number.isInteger(face.height) &&
        face.height > 0,
    )
  );
}

async function getErrorMessage(response) {
  const body = await response.text();
  if (body) {
    try {
      const payload = JSON.parse(body);
      if (payload && typeof payload.detail === "string") {
        return payload.detail;
      }
      if (payload && Array.isArray(payload.detail)) {
        return payload.detail
          .map((item) => item.msg)
          .filter((message) => typeof message === "string")
          .join(" ");
      }
    } catch (error) {
      if (!(error instanceof SyntaxError)) {
        throw error;
      }
    }
  }
  return `El servidor respondió con el estado HTTP ${response.status}.`;
}

export async function detectFaces(
  file,
  { signal, timeoutMs = API_TIMEOUT_MS, parameters = {} } = {},
) {
  const controller = new AbortController();
  let timedOut = false;
  const abortFromCaller = () => controller.abort();

  if (signal?.aborted) {
    throw new ApiError("La detección fue cancelada.", "cancelled");
  }
  signal?.addEventListener("abort", abortFromCaller, { once: true });

  const timeoutId = window.setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  try {
    const apiBaseUrl = API_BASE_URL.trim();
    if (!apiBaseUrl) {
      throw new ApiError(
        "Configura VITE_API_URL con la dirección de la API de detección.",
        "configuration",
      );
    }

    let url;
    try {
      url = new URL(`${apiBaseUrl.replace(/\/+$/, "")}/detect-faces`);
    } catch (error) {
      if (error instanceof TypeError) {
        throw new ApiError(
          "VITE_API_URL debe ser una dirección HTTP o HTTPS válida.",
          "configuration",
        );
      }
      throw error;
    }
    if (url.protocol !== "http:" && url.protocol !== "https:") {
      throw new ApiError(
        "VITE_API_URL debe usar el protocolo HTTP o HTTPS.",
        "configuration",
      );
    }

    const formData = new FormData();
    formData.append("file", file, file.name || "camera-frame.jpg");
    const allowedParameters = [
      "scale_factor",
      "min_neighbors",
      "min_width",
      "min_height",
    ];
    for (const key of allowedParameters) {
      if (parameters[key] !== undefined) {
        url.searchParams.set(key, String(parameters[key]));
      }
    }

    const response = await fetch(url, {
      method: "POST",
      body: formData,
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new ApiError(
        await getErrorMessage(response),
        "http",
        response.status,
      );
    }

    let payload;
    try {
      payload = await response.json();
    } catch (error) {
      if (error instanceof SyntaxError) {
        throw new ApiError(
          "El servidor devolvió una respuesta JSON no válida.",
          "invalid_response",
          response.status,
        );
      }
      throw error;
    }

    if (!isDetectionResponse(payload)) {
      throw new ApiError(
        "La respuesta del servidor no tiene el formato esperado.",
        "invalid_response",
        response.status,
      );
    }
    return payload;
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    if (timedOut) {
      throw new ApiError(
        "La solicitud superó el tiempo máximo de espera.",
        "timeout",
      );
    }
    if (signal?.aborted) {
      throw new ApiError("La detección fue cancelada.", "cancelled");
    }
    throw new ApiError(
      "No se pudo conectar con la API. Comprueba que FastAPI esté ejecutándose y que FRONTEND_ORIGINS permita el origen de Vite.",
      "network",
    );
  } finally {
    window.clearTimeout(timeoutId);
    signal?.removeEventListener("abort", abortFromCaller);
  }
}
