import time

import cloudinary.utils
from django.shortcuts import get_object_or_404
from rest_framework.decorators import api_view
from rest_framework.response import Response

from .cloud import active_storage, credentials_for, signed_url
from .models import Gallery, Photo, StorageAccount
from .photo_views import photo_json

ALLOWED_FORMATS = ["jpg", "jpeg", "png", "webp"]


def gallery_folder(gallery):
    return f"studioframe/gallery-{gallery.id}"


@api_view(["POST"])
def sign_upload(request, gallery_id):
    """
    Gives the browser a short-lived, signed permission slip to upload ONE photo
    straight to Cloudinary. The photo never passes through this server, so it
    does not use the server's bandwidth. The API secret stays on the server.
    """
    gallery = get_object_or_404(Gallery, pk=gallery_id)
    storage = active_storage()  # None = the first Cloudinary account
    creds = credentials_for(storage.id if storage else None)
    if not creds["cloud_name"]:
        return Response({"detail": "Cloudinary is not set up. Check the CLOUDINARY values in the server settings."}, status=500)

    params = {
        "allowed_formats": ",".join(ALLOWED_FORMATS),  # Cloudinary refuses other file types
        "folder": gallery_folder(gallery),
        "timestamp": int(time.time()),
        "type": "authenticated",  # private: no public link to the original
    }
    signature = cloudinary.utils.api_sign_request(params, creds["api_secret"])
    return Response({
        "upload_url": f"https://api.cloudinary.com/v1_1/{creds['cloud_name']}/image/upload",
        "storage_id": storage.id if storage else None,
        "fields": {**params, "api_key": creds["api_key"], "signature": signature},
    })


@api_view(["POST"])
def register_photo(request, gallery_id):
    """Saves the photo in the database after the browser has uploaded it to Cloudinary."""
    gallery = get_object_or_404(Gallery, pk=gallery_id)
    data = request.data
    public_id = str(data.get("public_id") or "")
    fmt = str(data.get("format") or "").lower()
    storage_id = data.get("storage_id")

    # The photo must sit in THIS gallery's folder and be an allowed image type
    if not public_id.startswith(gallery_folder(gallery) + "/") or fmt not in ALLOWED_FORMATS:
        return Response({"detail": "This upload could not be saved."}, status=400)

    existing = Photo.objects.filter(public_id=public_id).first()
    if existing:  # the same upload registered twice
        return Response(photo_json(existing))

    storage = get_object_or_404(StorageAccount, pk=storage_id) if storage_id not in (None, "") else None
    creds = credentials_for(storage.id if storage else None)
    photo = Photo.objects.create(
        gallery=gallery,
        storage=storage,
        public_id=public_id,
        image_url=str(data.get("secure_url") or "")[:500],
        thumbnail_url=signed_url(public_id, 600, creds=creds),
        filename=str(data.get("filename") or "photo")[:255],
    )
    return Response(photo_json(photo), status=201)
