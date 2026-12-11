from rest_framework import serializers

from .models import Doctor


class DoctorSerializer(serializers.ModelSerializer):
    """Serializer for creating, reading, and updating Doctor records."""

    created_by = serializers.ReadOnlyField(source='created_by.email')

    class Meta:
        model = Doctor
        fields = (
            'id',
            'name',
            'specialization',
            'email',
            'phone',
            'experience_years',
            'created_by',
            'created_at',
            'updated_at',
        )
        read_only_fields = ('id', 'created_by', 'created_at', 'updated_at')

    def validate_name(self, value):
        cleaned = value.strip()
        if not cleaned:
            raise serializers.ValidationError('Doctor name cannot be blank.')
        return cleaned

    def validate_specialization(self, value):
        cleaned = value.strip()
        if not cleaned:
            raise serializers.ValidationError('Specialization cannot be blank.')
        return cleaned

    def validate_email(self, value):
        if value is None or not value.strip():
            return None
        normalized = value.strip().lower()
        qs = Doctor.objects.filter(email__iexact=normalized)
        if self.instance is not None:
            qs = qs.exclude(pk=self.instance.pk)
        if qs.exists():
            raise serializers.ValidationError('A doctor with this email already exists.')
        return normalized
