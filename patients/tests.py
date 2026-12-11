from django.contrib.auth import get_user_model
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from .models import Patient

User = get_user_model()


class PatientAPITests(APITestCase):
    def setUp(self):
        self.user1 = User.objects.create_user(
            email='user1@example.com', name='User One', password='Password123!'
        )
        self.user2 = User.objects.create_user(
            email='user2@example.com', name='User Two', password='Password123!'
        )
        self.list_url = reverse('patient-list')
        self.patient_user1 = Patient.objects.create(
            name='John Doe',
            age=35,
            gender='Male',
            email='john@example.com',
            created_by=self.user1,
        )
        self.patient_user2 = Patient.objects.create(
            name='Jane Roe',
            age=29,
            gender='Female',
            created_by=self.user2,
        )

    def test_unauthenticated_access_rejected(self):
        response = self.client.get(self.list_url)
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_create_patient_authenticated(self):
        self.client.force_authenticate(user=self.user1)
        payload = {
            'name': 'Michael Scott',
            'age': 42,
            'gender': 'm',
            'phone': '555-0100',
            'medical_history': 'Mild hypertension',
        }
        response = self.client.post(self.list_url, payload, format='json')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data['gender'], 'Male')
        self.assertEqual(response.data['created_by'], self.user1.email)

    def test_list_patients_scoped_to_authenticated_user(self):
        self.client.force_authenticate(user=self.user1)
        response = self.client.get(self.list_url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data), 1)
        self.assertEqual(response.data[0]['name'], 'John Doe')

    def test_retrieve_update_delete_patient_owner_and_non_owner(self):
        detail_url = reverse('patient-detail', args=[self.patient_user1.id])

        # Non-owner forbidden
        self.client.force_authenticate(user=self.user2)
        self.assertEqual(self.client.get(detail_url).status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(
            self.client.put(
                detail_url, {'name': 'Hack', 'age': 30, 'gender': 'Male'}, format='json'
            ).status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.assertEqual(self.client.delete(detail_url).status_code, status.HTTP_403_FORBIDDEN)

        # Owner allowed
        self.client.force_authenticate(user=self.user1)
        get_resp = self.client.get(detail_url)
        self.assertEqual(get_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(get_resp.data['name'], 'John Doe')

        put_resp = self.client.put(
            detail_url,
            {'name': 'John Updated', 'age': 36, 'gender': 'Male'},
            format='json',
        )
        self.assertEqual(put_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(put_resp.data['name'], 'John Updated')

        del_resp = self.client.delete(detail_url)
        self.assertEqual(del_resp.status_code, status.HTTP_200_OK)
        self.assertFalse(Patient.objects.filter(id=self.patient_user1.id).exists())

    def test_patient_validation_error(self):
        self.client.force_authenticate(user=self.user1)
        response = self.client.post(
            self.list_url,
            {'name': 'Invalid', 'age': -5, 'gender': 'Unknown'},
            format='json',
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
