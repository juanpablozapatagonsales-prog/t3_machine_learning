import {
  ALLOWED_IMAGE_EXTENSIONS,
  ALLOWED_IMAGE_TYPES,
  LIVE_DEFAULT_FPS,
  MAX_FILE_SIZE_BYTES,
} from "./config.js";
import { ApiError, detectFaces } from "./api.js";
import {
  CameraController,
  cameraErrorMessage,
  enumerateCameras,
  isCameraSupported,
} from "./camera.js";
import {
  clearCameraOverlay,
  clearCanvas,
  createSnapshot,
  drawCameraOverlay,
  drawFaceBoxes,
  renderImage,
} from "./canvas.js";

const elements = {
  imageModeButton: document.querySelector("#image-mode-button"),
  cameraModeButton: document.querySelector("#camera-mode-button"),
  imageModePanel: document.querySelector("#image-mode-panel"),
  cameraModePanel: document.querySelector("#camera-mode-panel"),
  fileInput: document.querySelector("#image-file"),
  dropZone: document.querySelector("#drop-zone"),
  chooseButton: document.querySelector("#choose-file"),
  clearButton: document.querySelector("#clear-selection"),
  detectButton: document.querySelector("#detect-faces"),
  cancelButton: document.querySelector("#cancel-detection"),
  buttonLabel: document.querySelector("#detect-button-label"),
  spinner: document.querySelector("#detect-spinner"),
  fileName: document.querySelector("#file-name"),
  liveStatus: document.querySelector("#live-status"),
  errorAlert: document.querySelector("#error-alert"),
  errorMessage: document.querySelector("#error-message"),
  previewCanvas: document.querySelector("#preview-canvas"),
  previewEmpty: document.querySelector("#preview-empty"),
  previewSection: document.querySelector("#preview-section"),
  resultsSection: document.querySelector("#results-section"),
  resultSummary: document.querySelector("#result-summary"),
  faceCount: document.querySelector("#face-count"),
  imageDimensions: document.querySelector("#image-dimensions"),
  requestDuration: document.querySelector("#request-duration"),
  faceRows: document.querySelector("#face-rows"),
  cameraError: document.querySelector("#camera-error"),
  cameraErrorMessage: document.querySelector("#camera-error-message"),
  cameraDevice: document.querySelector("#camera-device"),
  cameraFacing: document.querySelector("#camera-facing"),
  processingFps: document.querySelector("#processing-fps"),
  scaleFactor: document.querySelector("#scale-factor"),
  minNeighbors: document.querySelector("#min-neighbors"),
  minFaceSize: document.querySelector("#min-face-size"),
  showBoxes: document.querySelector("#show-boxes"),
  showLabels: document.querySelector("#show-labels"),
  mirrorPreview: document.querySelector("#mirror-preview"),
  startCamera: document.querySelector("#start-camera"),
  stopCamera: document.querySelector("#stop-camera"),
  takeSnapshot: document.querySelector("#take-snapshot"),
  sendSnapshot: document.querySelector("#send-snapshot"),
  cameraStatus: document.querySelector("#camera-status"),
  cameraLiveSection: document.querySelector("#camera-live-section"),
  cameraPlaceholder: document.querySelector("#camera-placeholder"),
  liveVideo: document.querySelector("#live-video"),
  liveOverlay: document.querySelector("#live-overlay"),
  liveFaceCount: document.querySelector("#live-face-count"),
};

const cameraController = new CameraController(elements.liveVideo);
const cameraSupported = isCameraSupported();
elements.processingFps.value = String(LIVE_DEFAULT_FPS);

let selectedFile = null;
let previewReady = false;
let isPreviewing = false;
let isRequesting = false;
let selectionVersion = 0;
let activeController = null;

let isCameraStarting = false;
let isCameraActive = false;
let cameraStartSequence = 0;
let lastFaces = [];
let lastProcessedFrame = null;
let lastFrameDimensions = null;
let lastAnnouncedFaceCount = null;
let lastFaceAnnouncementAt = 0;
let lastSnapshotBlob = null;
let isCapturingSnapshot = false;

function updateImageControls() {
  elements.fileInput.disabled = isRequesting;
  elements.chooseButton.disabled = isRequesting;
  elements.dropZone.setAttribute("aria-disabled", String(isRequesting));
  elements.previewSection.setAttribute(
    "aria-busy",
    String(isRequesting || isPreviewing),
  );
  elements.clearButton.disabled = !selectedFile && !isRequesting;
  elements.detectButton.disabled =
    isRequesting || isPreviewing || !selectedFile || !previewReady;
  elements.cancelButton.hidden = !isRequesting;
  elements.spinner.hidden = !isRequesting;
  elements.buttonLabel.textContent = isRequesting
    ? "Analizando..."
    : "Detectar rostros";
  elements.resultsSection.setAttribute("aria-busy", String(isRequesting));
}

function updateCameraControls() {
  elements.startCamera.disabled =
    !cameraSupported || isCameraStarting || isCameraActive;
  elements.stopCamera.disabled = !isCameraStarting && !isCameraActive;
  elements.cameraDevice.disabled = !cameraSupported || isCameraStarting;
  elements.cameraFacing.disabled = !cameraSupported || isCameraStarting;
  elements.takeSnapshot.disabled =
    !isCameraActive || isCapturingSnapshot || !lastProcessedFrame;
  elements.sendSnapshot.disabled = !lastSnapshotBlob;
}

function clearResults() {
  elements.resultsSection.hidden = true;
  elements.resultSummary.textContent = "";
  elements.faceCount.textContent = "—";
  elements.imageDimensions.textContent = "—";
  elements.requestDuration.textContent = "—";
  elements.faceRows.replaceChildren();
}

function clearImageError() {
  elements.errorAlert.hidden = true;
  elements.errorMessage.textContent = "";
}

function showImageError(message) {
  elements.errorMessage.textContent = message;
  elements.errorAlert.hidden = false;
}

function clearCameraError() {
  elements.cameraError.hidden = true;
  elements.cameraErrorMessage.textContent = "";
}

function showCameraError(message) {
  elements.cameraErrorMessage.textContent = message;
  elements.cameraError.hidden = false;
}

function validateFile(file) {
  const fileType = file.type.toLowerCase();
  const extension = file.name.toLowerCase().match(/\.[^.]+$/)?.[0] || "";
  if (
    !ALLOWED_IMAGE_TYPES.has(fileType) &&
    !ALLOWED_IMAGE_EXTENSIONS.has(extension)
  ) {
    return "Formato no admitido. Selecciona una imagen JPEG, PNG o WEBP.";
  }
  if (file.size === 0) {
    return "El archivo está vacío. Selecciona otra imagen.";
  }
  if (file.size > MAX_FILE_SIZE_BYTES) {
    return "La imagen supera el límite de 10 MB.";
  }
  return null;
}

function addFaceRows(faces) {
  const rows = document.createDocumentFragment();
  faces.forEach((face, index) => {
    const row = document.createElement("tr");
    const values = [index + 1, face.x, face.y, face.width, face.height];
    values.forEach((value) => {
      const cell = document.createElement("td");
      cell.textContent = String(value);
      row.append(cell);
    });
    rows.append(row);
  });

  if (faces.length === 0) {
    const row = document.createElement("tr");
    const cell = document.createElement("td");
    cell.colSpan = 5;
    cell.textContent = "No se detectaron rostros en esta imagen.";
    row.append(cell);
    rows.append(row);
  }
  elements.faceRows.replaceChildren(rows);
}

async function selectFile(file) {
  const validationError = validateFile(file);
  elements.fileInput.value = "";
  if (validationError) {
    showImageError(validationError);
    return;
  }

  activeController?.abort();
  activeController = null;
  isRequesting = false;
  selectionVersion += 1;
  const currentVersion = selectionVersion;
  selectedFile = file;
  previewReady = false;
  isPreviewing = true;

  clearImageError();
  clearResults();
  clearCanvas(elements.previewCanvas);
  elements.previewEmpty.hidden = false;
  elements.previewSection.setAttribute("aria-busy", "true");
  elements.fileName.textContent = file.name;
  elements.liveStatus.textContent = "Cargando la vista previa de la imagen.";
  updateImageControls();

  try {
    const rendered = await renderImage(
      elements.previewCanvas,
      file,
      () => currentVersion === selectionVersion,
    );
    if (!rendered || currentVersion !== selectionVersion) {
      return;
    }
    previewReady = true;
    elements.previewEmpty.hidden = true;
    elements.liveStatus.textContent =
      "Imagen lista. Selecciona Detectar rostros para analizarla.";
  } catch {
    if (currentVersion === selectionVersion) {
      showImageError("No se pudo abrir la imagen. Prueba con otro archivo válido.");
      elements.liveStatus.textContent = "No se pudo cargar la vista previa.";
    }
  } finally {
    if (currentVersion === selectionVersion) {
      isPreviewing = false;
      elements.previewSection.setAttribute("aria-busy", "false");
      updateImageControls();
    }
  }
}

function clearImageSelection() {
  selectionVersion += 1;
  activeController?.abort();
  activeController = null;
  selectedFile = null;
  previewReady = false;
  isPreviewing = false;
  isRequesting = false;
  elements.fileInput.value = "";
  elements.fileName.textContent = "Ninguna imagen seleccionada";
  elements.liveStatus.textContent =
    "Selecciona o arrastra una imagen para empezar.";
  elements.previewEmpty.hidden = false;
  elements.previewSection.setAttribute("aria-busy", "false");
  clearCanvas(elements.previewCanvas);
  clearImageError();
  clearResults();
  updateImageControls();
}

async function submitImage() {
  if (!selectedFile || !previewReady || isRequesting) {
    return;
  }

  const file = selectedFile;
  const currentVersion = selectionVersion;
  const controller = new AbortController();
  activeController = controller;
  isRequesting = true;
  clearImageError();
  elements.liveStatus.textContent = "Enviando la imagen para detectar rostros.";
  updateImageControls();

  const startTime = performance.now();
  try {
    const result = await detectFaces(file, { signal: controller.signal });
    if (currentVersion !== selectionVersion || selectedFile !== file) {
      return;
    }

    drawFaceBoxes(elements.previewCanvas, result.faces);
    elements.faceCount.textContent = String(result.count);
    elements.imageDimensions.textContent =
      `${result.image_width} × ${result.image_height} px`;
    elements.requestDuration.textContent =
      `${Math.round(performance.now() - startTime)} ms`;
    elements.resultSummary.textContent =
      `Detección completada. ${result.count} ${
        result.count === 1 ? "rostro encontrado" : "rostros encontrados"
      }.`;
    addFaceRows(result.faces);
    elements.resultsSection.hidden = false;
    elements.liveStatus.textContent = elements.resultSummary.textContent;
  } catch (error) {
    if (currentVersion !== selectionVersion) {
      return;
    }
    if (error instanceof ApiError && error.kind === "cancelled") {
      elements.liveStatus.textContent = "La detección fue cancelada.";
    } else {
      const message =
        error instanceof ApiError
          ? error.message
          : "Ocurrió un error inesperado al procesar la imagen.";
      showImageError(message);
      elements.liveStatus.textContent = "No se pudo completar la detección.";
    }
  } finally {
    if (activeController === controller) {
      activeController = null;
      isRequesting = false;
      updateImageControls();
    }
  }
}

function readCameraOptions() {
  const inputs = [
    elements.scaleFactor,
    elements.minNeighbors,
    elements.minFaceSize,
  ];
  if (inputs.some((input) => !input.checkValidity())) {
    return null;
  }

  const minSize = Number(elements.minFaceSize.value);
  return {
    scale_factor: Number(elements.scaleFactor.value),
    min_neighbors: Number(elements.minNeighbors.value),
    min_width: minSize,
    min_height: minSize,
  };
}

function getCameraOptions() {
  const options = readCameraOptions();
  if (options) {
    return options;
  }

  const invalidInput = [
    elements.scaleFactor,
    elements.minNeighbors,
    elements.minFaceSize,
  ].find((input) => !input.checkValidity());
  invalidInput?.reportValidity();
  return null;
}

function currentVisualOptions() {
  return {
    showBoxes: elements.showBoxes.checked,
    showLabels: elements.showLabels.checked,
    mirror: elements.mirrorPreview.checked,
  };
}

function redrawLiveOverlay() {
  elements.liveVideo.classList.toggle(
    "is-mirrored",
    elements.mirrorPreview.checked,
  );
  if (isCameraActive && lastFrameDimensions) {
    drawCameraOverlay(
      elements.liveOverlay,
      lastFrameDimensions.width,
      lastFrameDimensions.height,
      lastFaces,
      currentVisualOptions(),
    );
  }
}

function announceLiveCount(count, force = false) {
  const now = performance.now();
  const changed = count !== lastAnnouncedFaceCount;
  if (
    changed &&
    (force || lastAnnouncedFaceCount === null || now - lastFaceAnnouncementAt >= 1800)
  ) {
    elements.liveFaceCount.textContent =
      `${count} ${count === 1 ? "rostro detectado" : "rostros detectados"}.`;
    lastAnnouncedFaceCount = count;
    lastFaceAnnouncementAt = now;
  }
}

function handleLiveResult(result, frame) {
  const isFirstFrame = lastProcessedFrame === null;
  lastFaces = result.faces;
  lastProcessedFrame = frame;
  lastFrameDimensions = {
    width: result.image_width,
    height: result.image_height,
  };
  drawCameraOverlay(
    elements.liveOverlay,
    result.image_width,
    result.image_height,
    result.faces,
    currentVisualOptions(),
  );
  announceLiveCount(result.count);
  if (isFirstFrame) {
    updateCameraControls();
  }
}

function clearLivePreview() {
  clearCameraOverlay(elements.liveOverlay);
  elements.liveVideo.classList.remove("is-mirrored");
  elements.liveVideo.hidden = true;
  elements.cameraPlaceholder.hidden = false;
  elements.cameraLiveSection.setAttribute("aria-busy", "false");
  lastFaces = [];
  lastProcessedFrame = null;
  lastFrameDimensions = null;
  lastAnnouncedFaceCount = null;
  elements.liveFaceCount.textContent = "Esperando detección de rostros.";
}

async function refreshCameraDevices() {
  if (!cameraSupported) {
    showCameraError(
      "Este navegador no permite acceder a la cámara. La cámara requiere un navegador actualizado y una conexión segura (localhost o HTTPS).",
    );
    updateCameraControls();
    return;
  }

  try {
    const selectedDevice = elements.cameraDevice.value;
    const cameras = await enumerateCameras();
    const placeholder = document.createElement("option");
    placeholder.value = "";
    placeholder.textContent = "Usar la preferencia de cámara";
    elements.cameraDevice.replaceChildren(placeholder);

    cameras.forEach((camera) => {
      const option = document.createElement("option");
      option.value = camera.deviceId;
      option.textContent = camera.label;
      elements.cameraDevice.append(option);
    });
    if (cameras.some((camera) => camera.deviceId === selectedDevice)) {
      elements.cameraDevice.value = selectedDevice;
    }

    if (cameras.length === 0) {
      showCameraError("No se detectaron cámaras disponibles en este dispositivo.");
    } else {
      clearCameraError();
    }
  } catch (error) {
    showCameraError(cameraErrorMessage(error));
  }
  updateCameraControls();
}

async function startCamera() {
  if (isCameraStarting || isCameraActive) {
    return;
  }
  const parameters = getCameraOptions();
  if (!parameters) {
    return;
  }

  clearCameraError();
  clearLivePreview();
  lastSnapshotBlob = null;
  isCameraStarting = true;
  const currentStartSequence = ++cameraStartSequence;
  elements.cameraStatus.textContent = "Solicitando acceso a la cámara...";
  updateCameraControls();

  try {
    const started = await cameraController.start({
      deviceId: elements.cameraDevice.value,
      facingMode: elements.cameraFacing.value,
      getIntervalMs: () => 1000 / Number(elements.processingFps.value),
      onFrame: async (frame, signal) => {
        elements.cameraLiveSection.setAttribute("aria-busy", "true");
        try {
          const result = await detectFaces(frame.blob, {
            signal,
            parameters: readCameraOptions() || parameters,
          });
          if (!signal.aborted) {
            handleLiveResult(result, frame);
          }
        } finally {
          elements.cameraLiveSection.setAttribute("aria-busy", "false");
        }
      },
      onError: (error) => {
        if (currentStartSequence === cameraStartSequence) {
          handleCameraFailure(error);
        }
      },
      onUnexpectedStop: (error) => {
        if (currentStartSequence === cameraStartSequence) {
          handleCameraFailure(error);
        }
      },
    });

    if (!started || currentStartSequence !== cameraStartSequence) {
      return;
    }
    isCameraActive = true;
    elements.liveVideo.hidden = false;
    elements.cameraPlaceholder.hidden = true;
    redrawLiveOverlay();
    elements.cameraStatus.textContent =
      "Cámara activa. El análisis envía fotogramas de forma secuencial.";
    await refreshCameraDevices();
  } catch (error) {
    if (currentStartSequence === cameraStartSequence) {
      showCameraError(cameraErrorMessage(error));
      elements.cameraStatus.textContent = "No se pudo iniciar la cámara.";
    }
  } finally {
    if (currentStartSequence === cameraStartSequence) {
      isCameraStarting = false;
      isCameraActive = cameraController.active;
      updateCameraControls();
    }
  }
}

function handleCameraFailure(error) {
  cameraController.stop();
  isCameraStarting = false;
  isCameraActive = false;
  cameraStartSequence += 1;
  clearLivePreview();
  showCameraError(
    `Se detuvo la cámara porque falló el procesamiento. ${cameraErrorMessage(error)}`,
  );
  elements.cameraStatus.textContent = "La cámara se detuvo por un error.";
  updateCameraControls();
}

function stopCamera(message = "Cámara detenida.") {
  cameraStartSequence += 1;
  cameraController.stop();
  isCameraStarting = false;
  isCameraActive = false;
  clearLivePreview();
  elements.cameraStatus.textContent = message;
  updateCameraControls();
}

async function restartCamera() {
  if (!isCameraStarting && !isCameraActive) {
    return;
  }
  stopCamera("Cambiando la fuente de cámara...");
  await startCamera();
}

function switchMode(mode) {
  const showCamera = mode === "camera";
  if (showCamera) {
    activeController?.abort();
    activeController = null;
    isRequesting = false;
    updateImageControls();
  } else {
    stopCamera();
  }

  elements.imageModePanel.hidden = showCamera;
  elements.cameraModePanel.hidden = !showCamera;
  elements.imageModeButton.setAttribute("aria-pressed", String(!showCamera));
  elements.cameraModeButton.setAttribute("aria-pressed", String(showCamera));
  elements.imageModeButton.classList.toggle("btn-primary", !showCamera);
  elements.imageModeButton.classList.toggle("btn-outline-primary", showCamera);
  elements.cameraModeButton.classList.toggle("btn-primary", showCamera);
  elements.cameraModeButton.classList.toggle("btn-outline-primary", !showCamera);
  if (showCamera) {
    void refreshCameraDevices();
  }
}

async function captureSnapshot() {
  if (!isCameraActive || !lastProcessedFrame || isCapturingSnapshot) {
    return;
  }

  isCapturingSnapshot = true;
  updateCameraControls();
  try {
    const blob = await createSnapshot(
      lastProcessedFrame,
      lastFaces,
      currentVisualOptions(),
    );
    lastSnapshotBlob = blob;
    const objectUrl = URL.createObjectURL(blob);
    const downloadLink = document.createElement("a");
    downloadLink.href = objectUrl;
    downloadLink.download = "captura-facial.jpg";
    document.body.append(downloadLink);
    downloadLink.click();
    downloadLink.remove();
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
    elements.cameraStatus.textContent =
      "Captura descargada. También puedes analizarla en el modo imagen.";
  } catch (error) {
    showCameraError(error.message);
  } finally {
    isCapturingSnapshot = false;
    updateCameraControls();
  }
}

function sendSnapshotToImageMode() {
  if (!lastSnapshotBlob) {
    return;
  }
  const snapshotFile = new File([lastSnapshotBlob], "captura-facial.jpg", {
    type: "image/jpeg",
    lastModified: Date.now(),
  });
  switchMode("image");
  void selectFile(snapshotFile);
}

elements.fileInput.addEventListener("change", () => {
  const [file] = elements.fileInput.files;
  if (file) {
    void selectFile(file);
  }
});

elements.chooseButton.addEventListener("click", () => {
  if (!isRequesting) {
    elements.fileInput.click();
  }
});

elements.dropZone.addEventListener("keydown", (event) => {
  if (!isRequesting && (event.key === "Enter" || event.key === " ")) {
    event.preventDefault();
    elements.fileInput.click();
  }
});

elements.dropZone.addEventListener("dragover", (event) => {
  event.preventDefault();
  if (!isRequesting) {
    elements.dropZone.classList.add("is-dragging");
  }
});

elements.dropZone.addEventListener("dragleave", () => {
  elements.dropZone.classList.remove("is-dragging");
});

elements.dropZone.addEventListener("drop", (event) => {
  event.preventDefault();
  elements.dropZone.classList.remove("is-dragging");
  if (!isRequesting && event.dataTransfer.files[0]) {
    void selectFile(event.dataTransfer.files[0]);
  }
});

elements.clearButton.addEventListener("click", clearImageSelection);
elements.detectButton.addEventListener("click", () => {
  void submitImage();
});
elements.cancelButton.addEventListener("click", () => {
  activeController?.abort();
});
elements.imageModeButton.addEventListener("click", () => switchMode("image"));
elements.cameraModeButton.addEventListener("click", () => switchMode("camera"));
elements.startCamera.addEventListener("click", () => {
  void startCamera();
});
elements.stopCamera.addEventListener("click", () => stopCamera());
elements.takeSnapshot.addEventListener("click", () => {
  void captureSnapshot();
});
elements.sendSnapshot.addEventListener("click", sendSnapshotToImageMode);

elements.cameraDevice.addEventListener("change", () => {
  void restartCamera();
});
elements.cameraFacing.addEventListener("change", () => {
  elements.cameraDevice.value = "";
  elements.mirrorPreview.checked = elements.cameraFacing.value === "user";
  redrawLiveOverlay();
  void restartCamera();
});
[
  elements.showBoxes,
  elements.showLabels,
  elements.mirrorPreview,
].forEach((input) => {
  input.addEventListener("change", redrawLiveOverlay);
});

window.addEventListener("pagehide", () => {
  cameraController.stop();
  activeController?.abort();
});

updateImageControls();
updateCameraControls();
