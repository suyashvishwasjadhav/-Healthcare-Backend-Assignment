from rest_framework import status, viewsets
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from .models import Patient
from .permissions import IsPatientOwner
from .serializers import PatientSerializer


class PatientViewSet(viewsets.ModelViewSet):
    """CRUD API endpoints for managing authenticated user's patients."""

    serializer_class = PatientSerializer
    permission_classes = [IsAuthenticated, IsPatientOwner]

    def get_queryset(self):
        if self.action == 'list':
            return Patient.objects.filter(created_by=self.request.user)
        return Patient.objects.all()

    def perform_create(self, serializer):
        serializer.save(created_by=self.request.user)

    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()
        self.perform_destroy(instance)
        return Response(
            {'message': 'Patient record deleted successfully.'},
            status=status.HTTP_200_OK,
        )
