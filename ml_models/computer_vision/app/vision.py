"""Procesamiento de imágenes y detección facial con OpenCV."""

from dataclasses import dataclass
from pathlib import Path

import cv2
import numpy as np


class CascadeLoadError(RuntimeError):
    """Error al cargar el clasificador Haar Cascade."""


class InvalidImageError(ValueError):
    """La entrada no se puede decodificar como imagen."""


@dataclass(frozen=True)
class FaceBox:
    """Coordenadas enteras de un rostro detectado."""

    x: int
    y: int
    width: int
    height: int


class HaarFaceDetector:
    """Mantiene un clasificador cargado y lo reutiliza para cada imagen."""

    def __init__(self, cascade_path: Path) -> None:
        if not cascade_path.is_file():
            raise CascadeLoadError(
                f"No existe el archivo del clasificador Haar Cascade: {cascade_path}"
            )

        try:
            cascade = cv2.CascadeClassifier(str(cascade_path))
        except cv2.error as exc:
            raise CascadeLoadError(
                f"No se pudo cargar el clasificador Haar Cascade: {cascade_path}"
            ) from exc

        if cascade.empty():
            raise CascadeLoadError(
                f"El clasificador Haar Cascade está vacío o no es válido: {cascade_path}"
            )

        self._cascade = cascade

    def detect(
        self,
        image_bytes: bytes,
        *,
        scale_factor: float = 1.1,
        min_neighbors: int = 5,
        min_size: tuple[int, int] = (40, 40),
    ) -> tuple[np.ndarray, list[FaceBox]]:
        """Decodifica una imagen y devuelve la imagen BGR y los rostros encontrados."""
        image = decode_image(image_bytes)
        gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
        detections = self._cascade.detectMultiScale(
            gray,
            scaleFactor=scale_factor,
            minNeighbors=min_neighbors,
            minSize=min_size,
        )
        faces = [
            FaceBox(
                x=int(x),
                y=int(y),
                width=int(width),
                height=int(height),
            )
            for x, y, width, height in detections
        ]
        return image, faces


def decode_image(image_bytes: bytes) -> np.ndarray:
    """Decodifica bytes de imagen en memoria como una matriz BGR de OpenCV."""
    if not image_bytes:
        raise InvalidImageError("El archivo de imagen está vacío.")

    image_buffer = np.frombuffer(image_bytes, dtype=np.uint8)
    image = cv2.imdecode(image_buffer, cv2.IMREAD_COLOR)
    if image is None:
        raise InvalidImageError("El archivo no contiene una imagen válida o está dañado.")
    return image


def annotate_image(image: np.ndarray, faces: list[FaceBox]) -> np.ndarray:
    """Devuelve una copia de la imagen con rectángulos sobre los rostros."""
    annotated = image.copy()
    for face in faces:
        cv2.rectangle(
            annotated,
            (face.x, face.y),
            (face.x + face.width, face.y + face.height),
            (0, 255, 0),
            2,
        )
    return annotated
