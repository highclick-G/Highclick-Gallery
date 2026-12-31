from django.db.models import Count
from django.shortcuts import get_object_or_404
from rest_framework.decorators import api_view
from rest_framework.response import Response

from .models import Client


@api_view(["POST"])
def cleanup_clients(request):
    """Removes clients that have no galleries, so 'Total clients' is accurate again."""
    ids = list(Client.objects.annotate(total=Count("galleries")).filter(total=0).values_list("id", flat=True))
    Client.objects.filter(id__in=ids).delete()
    return Response({"removed": len(ids), "remaining": Client.objects.count()})


@api_view(["DELETE"])
def delete_client(request, client_id):
    """Deletes a client with all their galleries, selections and photos (files too)."""
    client = get_object_or_404(Client, pk=client_id)
    client.delete()  # signals.py removes each photo's file from Cloudinary
    return Response(status=204)
