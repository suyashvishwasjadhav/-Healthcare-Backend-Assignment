from django.contrib.auth import get_user_model
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from .models import Doctor

User = get_user_model()


class DoctorAPITests(APITestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            email='docadmin@example.com', name='Admin', password='Password123!'
        )
        self.list_url = reverse('doctor-list')
        self.doctor = Doctor.objects.create(
            name='Dr. Gregory House',
            specialization='Diagnostics',
            email='house@hospital.com',
            experience_years=15,
            created_by=self.user,
        )

    def test_unauthenticated_rejected(self):
        self.assertEqual(self.client.get(self.list_url).status_code, status.HTTP_401_UNAUTHORIZED)

    def test_create_list_retrieve_update_delete_doctor(self):
        self.client.force_authenticate(user=self.user)

        # Create
        create_resp = self.client.post(
            self.list_url,
            {
                'name': 'Dr. Lisa Cuddy',
                'specialization': 'Endocrinology',
                'email': 'cuddy@hospital.com',
                'experience_years': 12,
            },
            format='json',
        )
        self.assertEqual(create_resp.status_code, status.HTTP_201_CREATED)
        created_id = create_resp.data['id']

        # List all doctors
        list_resp = self.client.get(self.list_url)
        self.assertEqual(list_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(len(list_resp.data), 2)

        # Retrieve
        detail_url = reverse('doctor-detail', args=[created_id])
        get_resp = self.client.get(detail_url)
        self.assertEqual(get_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(get_resp.data['name'], 'Dr. Lisa Cuddy')

        # Update
        put_resp = self.client.put(
            detail_url,
            {
                'name': 'Dr. Lisa Cuddy MD',
                'specialization': 'Internal Medicine',
                'email': 'cuddy@hospital.com',
                'experience_years': 14,
            },
            format='json',
        )
        self.assertEqual(put_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(put_resp.data['specialization'], 'Internal Medicine')

        # Delete
        del_resp = self.client.delete(detail_url)
        self.assertEqual(del_resp.status_code, status.HTTP_200_OK)
        self.assertFalse(Doctor.objects.filter(id=created_id).exists())

    def test_duplicate_doctor_email_rejected(self):
        self.client.force_authenticate(user=self.user)
        resp = self.client.post(
            self.list_url,
            {
                'name': 'Dr. Clone',
                'specialization': 'Cardiology',
                'email': 'HOUSE@HOSPITAL.COM',
            },
            format='json',
        )
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)
