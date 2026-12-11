from django.contrib.auth import get_user_model
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from doctors.models import Doctor
from patients.models import Patient

from .models import PatientDoctorMapping

User = get_user_model()


class MappingAPITests(APITestCase):
    def setUp(self):
        self.user1 = User.objects.create_user(
            email='u1@example.com', name='User One', password='Password123!'
        )
        self.user2 = User.objects.create_user(
            email='u2@example.com', name='User Two', password='Password123!'
        )
        self.patient1 = Patient.objects.create(
            name='Patient One', age=40, gender='Male', created_by=self.user1
        )
        self.patient2 = Patient.objects.create(
            name='Patient Two', age=30, gender='Female', created_by=self.user2
        )
        self.doctor1 = Doctor.objects.create(
            name='Dr. Strange', specialization='Neurosurgery', created_by=self.user1
        )
        self.doctor2 = Doctor.objects.create(
            name='Dr. Banner', specialization='Radiology', created_by=self.user1
        )
        self.list_create_url = reverse('mapping-list-create')

    def test_unauthenticated_mapping_access_rejected(self):
        self.assertEqual(
            self.client.get(self.list_create_url).status_code,
            status.HTTP_401_UNAUTHORIZED,
        )

    def test_assign_list_get_by_patient_and_delete_mapping(self):
        self.client.force_authenticate(user=self.user1)

        # Assign doctor1 to patient1
        resp = self.client.post(
            self.list_create_url,
            {'patient': self.patient1.id, 'doctor': self.doctor1.id, 'notes': 'Initial consult'},
            format='json',
        )
        self.assertEqual(resp.status_code, status.HTTP_201_CREATED)
        mapping_id = resp.data['id']

        # Assign doctor2 using _id aliases
        resp2 = self.client.post(
            self.list_create_url,
            {'patient_id': self.patient1.id, 'doctor_id': self.doctor2.id},
            format='json',
        )
        self.assertEqual(resp2.status_code, status.HTTP_201_CREATED)

        # Duplicate assignment rejected
        dup_resp = self.client.post(
            self.list_create_url,
            {'patient': self.patient1.id, 'doctor': self.doctor1.id},
            format='json',
        )
        self.assertEqual(dup_resp.status_code, status.HTTP_400_BAD_REQUEST)

        # List all mappings for authenticated user's patients
        list_resp = self.client.get(self.list_create_url)
        self.assertEqual(list_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(len(list_resp.data), 2)

        # Get all doctors assigned to specific patient
        patient_mappings_url = reverse('mapping-detail', args=[self.patient1.id])
        patient_resp = self.client.get(patient_mappings_url)
        self.assertEqual(patient_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(patient_resp.data['patient_id'], self.patient1.id)
        self.assertEqual(len(patient_resp.data['assigned_doctors']), 2)

        # Delete mapping by mapping ID
        delete_url = reverse('mapping-detail', args=[mapping_id])
        del_resp = self.client.delete(delete_url)
        self.assertEqual(del_resp.status_code, status.HTTP_200_OK)
        self.assertFalse(PatientDoctorMapping.objects.filter(id=mapping_id).exists())

    def test_cannot_assign_or_view_other_users_patient_mappings(self):
        self.client.force_authenticate(user=self.user1)

        assign_resp = self.client.post(
            self.list_create_url,
            {'patient': self.patient2.id, 'doctor': self.doctor1.id},
            format='json',
        )
        self.assertEqual(assign_resp.status_code, status.HTTP_403_FORBIDDEN)

        view_resp = self.client.get(reverse('mapping-detail', args=[self.patient2.id]))
        self.assertEqual(view_resp.status_code, status.HTTP_403_FORBIDDEN)
