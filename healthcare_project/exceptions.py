import logging
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import IntegrityError
from django.http import Http404
from rest_framework import status
from rest_framework.exceptions import APIException
from rest_framework.response import Response
from rest_framework.views import exception_handler

logger = logging.getLogger(__name__)


def custom_exception_handler(exc, context):
    """Return consistent JSON error responses across all API views."""
    if isinstance(exc, DjangoValidationError):
        detail = exc.message_dict if hasattr(exc, 'message_dict') else exc.messages
        return Response(
            {'error': 'Validation error', 'details': detail},
            status=status.HTTP_400_BAD_REQUEST,
        )

    if isinstance(exc, IntegrityError):
        logger.warning('Database integrity error: %s', exc)
        return Response(
            {
                'error': 'Database integrity error',
                'details': 'The request conflicts with an existing record or constraint.',
            },
            status=status.HTTP_400_BAD_REQUEST,
        )

    response = exception_handler(exc, context)
    if response is None:
        logger.exception('Unhandled server exception: %s', exc)
        return Response(
            {
                'error': 'Internal server error',
                'details': 'An unexpected error occurred.',
            },
            status=status.HTTP_500_INTERNAL_SERVER_ERROR,
        )

    if isinstance(exc, Http404):
        response.data = {
            'error': 'Not found',
            'details': 'The requested resource was not found.',
        }
    elif isinstance(exc, APIException):
        # Preserve DRF's field-level errors or detail message cleanly
        if isinstance(response.data, dict) and 'detail' in response.data and len(response.data) == 1:
            response.data = {
                'error': str(exc.default_detail),
                'details': response.data['detail'],
            }
        else:
            response.data = {
                'error': str(exc.default_detail),
                'details': response.data,
            }

    return response
