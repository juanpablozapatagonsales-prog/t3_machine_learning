export async function renderImage(canvas, file, isCurrent = () => true) {
  const objectUrl = URL.createObjectURL(file);
  const image = new Image();

  try {
    image.src = objectUrl;
    await image.decode();
    if (!isCurrent()) {
      return false;
    }

    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const context = canvas.getContext("2d");
    if (!context) {
      throw new Error("El navegador no pudo crear el contexto del canvas.");
    }
    context.drawImage(image, 0, 0);
    canvas.hidden = false;
    canvas.setAttribute(
      "aria-label",
      `Vista previa de ${file.name}, ${image.naturalWidth} por ${image.naturalHeight} píxeles.`,
    );
    return true;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function drawFaceBoxes(canvas, faces) {
  const context = canvas.getContext("2d");
  if (!context) {
    throw new Error("El navegador no pudo crear el contexto del canvas.");
  }

  context.save();
  context.strokeStyle = "#ffb000";
  context.lineWidth = Math.max(3, Math.round(canvas.width / 300));
  for (const face of faces) {
    context.strokeRect(face.x, face.y, face.width, face.height);
  }
  context.restore();

  const faceLabel = faces.length === 1 ? "un rostro" : `${faces.length} rostros`;
  canvas.setAttribute(
    "aria-label",
    `Vista previa con ${faceLabel} resaltado${faces.length === 1 ? "" : "s"}.`,
  );
}

export function clearCanvas(canvas) {
  const context = canvas.getContext("2d");
  if (context) {
    context.clearRect(0, 0, canvas.width, canvas.height);
  }
  canvas.width = 0;
  canvas.height = 0;
  canvas.hidden = true;
  canvas.removeAttribute("aria-label");
}

export function drawCameraOverlay(
  canvas,
  width,
  height,
  faces,
  { showBoxes = true, showLabels = true, mirror = false } = {},
) {
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }

  const context = canvas.getContext("2d");
  if (!context) {
    throw new Error("El navegador no pudo crear el contexto del canvas.");
  }

  context.clearRect(0, 0, width, height);
  drawDetectionOverlay(context, width, faces, {
    showBoxes,
    showLabels,
    mirror,
  });
  canvas.hidden = false;
  canvas.setAttribute(
    "aria-label",
    `Recuadros de detección para ${faces.length} ${
      faces.length === 1 ? "rostro" : "rostros"
    }.`,
  );
}

function drawDetectionOverlay(context, width, faces, options) {
  const { showBoxes, showLabels, mirror } = options;
  context.font = `${Math.max(14, Math.round(width / 36))}px system-ui, sans-serif`;
  context.textBaseline = "top";

  faces.forEach((face, index) => {
    const x = mirror ? width - face.x - face.width : face.x;
    if (showBoxes) {
      context.strokeStyle = "#ffb000";
      context.lineWidth = Math.max(2, Math.round(width / 320));
      context.strokeRect(x, face.y, face.width, face.height);
    }
    if (showLabels && showBoxes) {
      drawLabel(context, `Rostro ${index + 1}`, x, face.y, width);
    }
  });

  if (showLabels) {
    drawLabel(
      context,
      `Total: ${faces.length}`,
      Math.max(8, width - Math.max(120, width * 0.24)),
      8,
      width,
    );
  }
}

function drawLabel(context, text, x, y, imageWidth) {
  const padding = Math.max(4, Math.round(imageWidth / 160));
  const height = Math.max(22, Math.round(imageWidth / 24));
  const labelY = Math.max(0, y - height);
  const labelWidth = context.measureText(text).width + padding * 2;
  const labelX = Math.min(Math.max(0, x), Math.max(0, imageWidth - labelWidth));
  context.fillStyle = "rgba(0, 0, 0, 0.82)";
  context.fillRect(labelX, labelY, labelWidth, height);
  context.fillStyle = "#ffffff";
  context.fillText(text, labelX + padding, labelY + padding);
}

export function clearCameraOverlay(canvas) {
  const context = canvas.getContext("2d");
  if (context) {
    context.clearRect(0, 0, canvas.width, canvas.height);
  }
  canvas.width = 0;
  canvas.height = 0;
  canvas.hidden = true;
  canvas.removeAttribute("aria-label");
}

export async function createSnapshot(
  frame,
  faces,
  {
    showBoxes = true,
    showLabels = true,
    mirror = false,
    maxWidth = 1280,
  } = {},
) {
  if (!frame?.blob || !frame.width || !frame.height) {
    throw new Error("Todavía no hay un fotograma procesado para capturar.");
  }

  const objectUrl = URL.createObjectURL(frame.blob);
  const image = new Image();
  let canvas;
  try {
    image.src = objectUrl;
    await image.decode();

    const scale = Math.min(1, maxWidth / frame.width);
    const width = Math.max(1, Math.round(frame.width * scale));
    const height = Math.max(1, Math.round(frame.height * scale));
    canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) {
      throw new Error("El navegador no pudo crear el contexto del canvas.");
    }

    if (mirror) {
      context.save();
      context.translate(width, 0);
      context.scale(-1, 1);
      context.drawImage(image, 0, 0, width, height);
      context.restore();
    } else {
      context.drawImage(image, 0, 0, width, height);
    }

    const scaleX = width / frame.width;
    const scaleY = height / frame.height;
    const snapshotFaces = faces.map((face) => ({
      x: Math.round(face.x * scaleX),
      y: Math.round(face.y * scaleY),
      width: Math.round(face.width * scaleX),
      height: Math.round(face.height * scaleY),
    }));
    drawDetectionOverlay(context, width, snapshotFaces, {
      showBoxes,
      showLabels,
      mirror,
    });

    const blob = await new Promise((resolve, reject) => {
      canvas.toBlob(
        (result) => {
          if (result) {
            resolve(result);
          } else {
            reject(new Error("No se pudo codificar la captura."));
          }
        },
        "image/jpeg",
        0.92,
      );
    });
    return blob;
  } finally {
    URL.revokeObjectURL(objectUrl);
    if (canvas) {
      canvas.width = 0;
      canvas.height = 0;
    }
  }
}
