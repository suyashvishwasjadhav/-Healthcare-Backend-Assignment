from rest_framework import serializers
from rest_framework.exceptions import PermissionDenied

from doctors.serializers import DoctorSerializer
from patients.serializers import PatientSerializer

from .models import PatientDoctorMapping


class PatientDoctorMappingSerializer(serializers.ModelSerializer):
    """Serializer for creating and listing Patient-Doctor mappings."""

    patient_details = PatientSerializer(source='patient', read_only=True)
    doctor_details = DoctorSerializer(source='doctor', read_only=True)
    assigned_by = serializers.ReadOnlyField(source='assigned_by.email')

    class Meta:
        model = PatientDoctorMapping
        fields = (
            'id',
            'patient',
            'doctor',
            'patient_details',
            'doctor_details',
            'assigned_by',
            'notes',
            'assigned_at',
        )
        read_only_fields = ('id', 'assigned_by', 'assigned_at')

    def to_internal_value(self, data):
        # Accept patient_id / doctor_id aliases seamlessly alongside patient / doctor
        if isinstance(data, dict):
            normalized = data.copy()
            if 'patient' not in normalized and 'patient_id' in normalized:
                normalized['patient'] = normalized['patient_id']
            if 'doctor' not in normalized and 'doctor_id' in normalized:
                normalized['doctor'] = normalized['doctor_id']
            data = normalized
        return super().to_internal_value(data)

    def validate(self, attrs):
        request = self.context.get('request')
        patient = attrs['patient']
        doctor = attrs['doctor']

        if request and patient.created_by != request.user:
            raise PermissionDenied(
                'You can only assign doctors to patients you created.'
            )

        if PatientDoctorMapping.objects.filter(patient=patient, doctor=doctor).exists():
            raise serializers.ValidationError(
                'This doctor is already assigned to this patient.'
            )

        return attrs


class AssignedDoctorSerializer(serializers.ModelSerializer):
    """Serializer representing a doctor assigned to a specific patient."""

    mapping_id = serializers.IntegerField(source='id', read_only=True)
    doctor = DoctorSerializer(read_only=True)

    class Meta:
        model = PatientDoctorMapping
        fields = ('mapping_id', 'doctor', 'notes', 'assigned_at')
