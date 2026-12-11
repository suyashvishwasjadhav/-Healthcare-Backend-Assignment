from django.conf import settings
from django.core.validators import MaxValueValidator
from django.db import models


class Doctor(models.Model):
    """Doctor record managed by authenticated users."""

    name = models.CharField(max_length=150)
    specialization = models.CharField(max_length=150)
    email = models.EmailField(max_length=255, unique=True, null=True, blank=True)
    phone = models.CharField(max_length=20, blank=True, default='')
    experience_years = models.PositiveIntegerField(
        default=0,
        validators=[MaxValueValidator(80)],
    )
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='doctors',
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'doctors'
        ordering = ['-created_at']

    def __str__(self):
        return f'{self.name} ({self.specialization})'
