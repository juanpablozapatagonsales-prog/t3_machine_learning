from unittest.mock import patch

import requests
from django.test import TestCase

from .views import API_URL


class InicioViewTests(TestCase):
    @patch("prediccion.views.requests.post")
    def test_posts_surface_and_formats_price(self, mock_post):
        mock_post.return_value.json.return_value = {
            "superficie_m2": 85,
            "precio_estimado_cop": 1234567.89,
        }

        response = self.client.post("/", {"superficie_m2": "85"})

        self.assertEqual(response.status_code, 200)
        self.assertContains(response, "$1.234.568 COP")
        mock_post.assert_called_once_with(
            API_URL,
            json={"superficie_m2": 85.0},
            timeout=5,
        )

    @patch("prediccion.views.requests.post")
    def test_invalid_surface_shows_error_without_calling_api(self, mock_post):
        response = self.client.post("/", {"superficie_m2": "no es un número"})

        self.assertEqual(response.status_code, 200)
        self.assertContains(response, "Escribe un número válido.")
        mock_post.assert_not_called()

    @patch("prediccion.views.requests.post")
    def test_unavailable_api_shows_error(self, mock_post):
        mock_post.side_effect = requests.ConnectionError

        response = self.client.post("/", {"superficie_m2": "85"})

        self.assertEqual(response.status_code, 200)
        self.assertContains(response, "puerto 8001")
