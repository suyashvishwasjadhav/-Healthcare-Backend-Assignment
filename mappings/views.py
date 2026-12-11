from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.exceptions import PermissionDenied
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from patients.models import Patient

from .models import PatientDoctorMapping
from .serializers import AssignedDoctorSerializer, PatientDoctorMappingSerializer


class MappingListCreateView(APIView):
    """Handle listing all mappings and assigning a doctor to a patient."""

    permission_classes = [IsAuthenticated]

    def get(self, request):
        mappings = PatientDoctorMapping.objects.filter(
            patient__created_by=request.user
        ).select_related('patient', 'doctor', 'assigned_by')
        serializer = PatientDoctorMappingSerializer(mappings, many=True)
        return Response(serializer.data, status=status.HTTP_200_OK)

    def post(self, request):
        serializer = PatientDoctorMappingSerializer(
            data=request.data,
            context={'request': request},
        )
        serializer.is_valid(raise_exception=True)
        mapping = serializer.save(assigned_by=request.user)
        return Response(
            PatientDoctorMappingSerializer(mapping).data,
            status=status.HTTP_201_CREATED,
        )


class MappingDetailView(APIView):
    """
    GET /api/mappings/<patient_id>/ -> List all doctors assigned to a patient.
    DELETE /api/mappings/<id>/ -> Remove a mapping record by mapping ID.
    """

    permission_classes = [IsAuthenticated]

    def get(self, request, pk):
        patient = get_object_or_404(Patient, pk=pk)
        if patient.created_by != request.user:
            raise PermissionDenied(
                'You do not have permission to view mappings for this patient.'
            )

        mappings = PatientDoctorMapping.objects.filter(
            patient=patient
        ).select_related('doctor')
        serializer = AssignedDoctorSerializer(mappings, many=True)
        return Response(
            {
                'patient_id': patient.id,
                'patient_name': patient.name,
                'assigned_doctors': serializer.data,
            },
            status=status.HTTP_200_OK,
        )

    def delete(self, request, pk):
        mapping = get_object_or_404(
            PatientDoctorMapping.objects.select_related('patient'),
            pk=pk,
        )
        if mapping.patient.created_by != request.user:
            raise PermissionDenied(
                'You do not have permission to remove this mapping.'
            )

        mapping.delete()
        return Response(
            {'message': 'Doctor removed from patient successfully.'},
            status=status.HTTP_200_OK,
        )
