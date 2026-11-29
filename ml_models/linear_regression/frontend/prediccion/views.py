import math

import requests
from django.shortcuts import render
from django.conf import settings

API_URL = f"{settings.BACKEND_URL.rstrip('/')}/predecir"

def inicio(request):
    resultado = None
    error = None

    if request.method == "POST":
        try:
            m2 = float(request.POST.get("superficie_m2", ""))
        except ValueError:
            error = "Escribe un número válido."
        else:
            if not math.isfinite(m2) or m2 <= 0:
                error = "La superficie debe ser un número mayor que cero."
            else:
                try:
                    respuesta = requests.post(
                        API_URL,
                        json={"superficie_m2": m2},
                        timeout=30,
                    )
                    respuesta.raise_for_status()
                    datos = respuesta.json()
                    precio = float(datos["precio_estimado_cop"])
                except requests.RequestException as e:
                    error = (
                        f"No se pudo obtener una predicción: {e}"
                    )
                except (KeyError, TypeError, ValueError):
                    error = "La API devolvió una respuesta inválida."
                else:
                    resultado = {
                        "m2": datos["superficie_m2"],
                        "precio": f"{precio:,.0f}".replace(",", "."),
                    }

    return render(request, "prediccion/inicio.html", {"resultado": resultado, "error": error})
