from rest_framework import serializers

from .models import Patient


class PatientSerializer(serializers.ModelSerializer):
    """Serializer for creating, reading, and updating Patient records."""

    created_by = serializers.ReadOnlyField(source='created_by.email')
    gender = serializers.CharField(max_length=20)

    class Meta:
        model = Patient
        fields = (
            'id',
            'name',
            'age',
            'gender',
            'email',
            'phone',
            'address',
            'medical_history',
            'created_by',
            'created_at',
            'updated_at',
        )
        read_only_fields = ('id', 'created_by', 'created_at', 'updated_at')

    def validate_name(self, value):
        cleaned = value.strip()
        if not cleaned:
            raise serializers.ValidationError('Patient name cannot be blank.')
        return cleaned

    def validate_gender(self, value):
        normalized_map = {
            'm': 'Male',
            'male': 'Male',
            'f': 'Female',
            'female': 'Female',
            'o': 'Other',
            'other': 'Other',
        }
        key = value.strip().lower()
        if key not in normalized_map:
            raise serializers.ValidationError(
                'Gender must be one of: Male, Female, Other.'
            )
        return normalized_map[key]

    def validate_email(self, value):
        return value.strip().lower() if value else ''
