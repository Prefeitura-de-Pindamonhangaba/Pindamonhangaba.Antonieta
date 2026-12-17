from support import DatabaseTestCase


class CorsTests(DatabaseTestCase):
    def test_cors_only_accepts_configured_origins(self):
        for origin, allowed in [('http://localhost:3000', True), ('https://untrusted.example', False)]:
            with self.subTest(origin=origin):
                response = self.client.options('/beneficiary/', headers={
                    'Origin': origin, 'Access-Control-Request-Method': 'GET',
                    'Access-Control-Request-Headers': 'Authorization',
                })
                self.assertEqual(response.status_code, 200 if allowed else 400)
                self.assertEqual(response.headers.get('access-control-allow-origin'), origin if allowed else None)

    def test_cors_exposes_download_file_name_to_the_frontend(self):
        response = self.client.get('/reports/distribution-volume-by-month?year=2026',
                                   headers={**self.user, 'Origin': 'http://localhost:3000'})
        self.assertEqual(response.status_code, 200, response.text)
        exposed = response.headers.get('access-control-expose-headers', '')
        self.assertIn('Content-Disposition', exposed)
