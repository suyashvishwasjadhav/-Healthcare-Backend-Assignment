from django.contrib.auth import get_user_model
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

User = get_user_model()


class AuthenticationAPITests(APITestCase):
    def setUp(self):
        self.register_url = reverse('auth-register')
        self.login_url = reverse('auth-login')
        self.user_payload = {
            'name': 'Alice Johnson',
            'email': 'Alice@Example.com',
            'password': 'StrongPassword123!',
        }

    def test_register_success(self):
        response = self.client.post(self.register_url, self.user_payload, format='json')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data['user']['email'], 'alice@example.com')
        self.assertEqual(response.data['user']['name'], 'Alice Johnson')
        self.assertIn('access', response.data)
        self.assertIn('refresh', response.data)
        self.assertTrue(User.objects.filter(email='alice@example.com').exists())

    def test_register_duplicate_email_case_insensitive(self):
        self.client.post(self.register_url, self.user_payload, format='json')
        duplicate_payload = {
            'name': 'Alice Two',
            'email': 'alice@example.com',
            'password': 'StrongPassword123!',
        }
        response = self.client.post(self.register_url, duplicate_payload, format='json')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_register_invalid_password_and_blank_name(self):
        bad_payload = {'name': '   ', 'email': 'bob@example.com', 'password': '123'}
        response = self.client.post(self.register_url, bad_payload, format='json')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('name', response.data['details'])
        self.assertIn('password', response.data['details'])

    def test_login_success_and_case_insensitive_email(self):
        self.client.post(self.register_url, self.user_payload, format='json')
        login_payload = {'email': 'ALICE@EXAMPLE.COM', 'password': 'StrongPassword123!'}
        response = self.client.post(self.login_url, login_payload, format='json')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn('access', response.data)
        self.assertIn('refresh', response.data)
        self.assertEqual(response.data['user']['email'], 'alice@example.com')

    def test_login_invalid_credentials(self):
        self.client.post(self.register_url, self.user_payload, format='json')
        response = self.client.post(
            self.login_url,
            {'email': 'alice@example.com', 'password': 'WrongPassword!'},
            format='json',
        )
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)
