"""API HTTP para detección facial con FastAPI."""

import logging
import os
from contextlib import asynccontextmanager
from pathlib import Path
from typing import AsyncGenerator

from fastapi import FastAPI, File, HTTPException, Query, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
import numpy as np

from app.schemas import Face, FaceDetectionResponse
from app.vision import (
    CascadeLoadError,
    FaceBox,
    HaarFaceDetector,
    InvalidImageError,
)

logger = logging.getLogger(__name__)

SUPPORTED_MIME_TYPES = {
    "image/jpeg",
    "image/png",
    "image/webp",
    "image/bmp",
    "image/tiff",
}
SUPPORTED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp", ".bmp", ".tif", ".tiff"}
DEFAULT_CASCADE_PATH = (
    Path(__file__).resolve().parents[1] / "haarcascade_frontalface_default.xml"
)


@asynccontextmanager
async def lifespan(application: FastAPI) -> AsyncGenerator[None, None]:
    """Carga una única instancia del clasificador durante el inicio."""
    cascade_path = Path(
        os.environ.get("HAAR_CASCADE_PATH", str(DEFAULT_CASCADE_PATH))
    ).expanduser()
    application.state.detector = None
    application.state.detector_error = None

    try:
        application.state.detector = HaarFaceDetector(cascade_path)
    except CascadeLoadError as exc:
        application.state.detector_error = str(exc)
        logger.exception("No está disponible el clasificador Haar Cascade.")

    yield


app = FastAPI(
    title="API de detección facial",
    description="Detección de rostros en imágenes usando OpenCV Haar Cascade.",
    lifespan=lifespan,
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        origin.strip()
        for origin in os.environ.get("ALLOWED_ORIGINS", "").split(",")
        if origin.strip()
    ],
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)


@app.get("/health")
async def health() -> dict[str, str]:
    """Indica que el servicio está activo."""
    return {"status": "ok"}


def _get_detector(request: Request) -> HaarFaceDetector:
    detector = getattr(request.app.state, "detector", None)
    if detector is None:
        error = getattr(request.app.state, "detector_error", None)
        detail = "El clasificador Haar Cascade no está disponible."
        if error:
            detail = f"{detail} {error}"
        raise HTTPException(status_code=500, detail=detail)
    return detector


def _validate_upload(file: UploadFile) -> None:
    content_type = (file.content_type or "").split(";", maxsplit=1)[0].lower()
    extension = Path(file.filename or "").suffix.lower()
    if (
        content_type not in SUPPORTED_MIME_TYPES
        and extension not in SUPPORTED_EXTENSIONS
    ):
        raise HTTPException(
            status_code=400,
            detail=(
                "Formato de imagen no soportado. Use JPEG, PNG, WEBP, BMP o TIFF."
            ),
        )


async def _detect_upload(
    request: Request,
    file: UploadFile,
    scale_factor: float,
    min_neighbors: int,
    min_width: int,
    min_height: int,
) -> tuple[np.ndarray, list[FaceBox]]:
    _validate_upload(file)
    image_bytes = await file.read()
    detector = _get_detector(request)

    try:
        image, faces = detector.detect(
            image_bytes,
            scale_factor=scale_factor,
            min_neighbors=min_neighbors,
            min_size=(min_width, min_height),
        )
    except InvalidImageError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    return image, faces


@app.post("/detect-faces", response_model=FaceDetectionResponse)
async def detect_faces(
    request: Request,
    file: UploadFile = File(..., description="Imagen JPEG, PNG, WEBP, BMP o TIFF."),
    scale_factor: float = Query(1.1, gt=1.0, le=2.0),
    min_neighbors: int = Query(5, ge=0, le=20),
    min_width: int = Query(40, ge=1),
    min_height: int = Query(40, ge=1),
) -> FaceDetectionResponse:
    """Detecta rostros en la imagen recibida en memoria."""
    image, faces = await _detect_upload(
        request, file, scale_factor, min_neighbors, min_width, min_height
    )
    height, width = image.shape[:2]
    return FaceDetectionResponse(
        count=len(faces),
        image_width=int(width),
        image_height=int(height),
        faces=[
            Face(x=face.x, y=face.y, width=face.width, height=face.height)
            for face in faces
        ],
    )


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(
        app,
        host="0.0.0.0",
        port=int(os.environ.get("PORT", "8000")),
    )
