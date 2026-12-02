"""Modelos de respuesta de la API."""

from pydantic import BaseModel


class Face(BaseModel):
    """Rectángulo de un rostro detectado."""

    x: int
    y: int
    width: int
    height: int


class FaceDetectionResponse(BaseModel):
    """Resultado de la detección facial para una imagen."""

    count: int
    image_width: int
    image_height: int
    faces: list[Face]
