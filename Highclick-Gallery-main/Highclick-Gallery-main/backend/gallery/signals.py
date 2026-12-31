import logging
from concurrent.futures import ThreadPoolExecutor

import cloudinary.uploader
from django.db import transaction
from django.db.models.signals import post_delete
from django.dispatch import receiver

from .cloud import credentials_for
from .models import Photo

logger = logging.getLogger(__name__)

# A few background workers remove files from Cloudinary, so deleting a gallery
# with many photos finishes at once and never waits for Cloudinary.
_cleanup = ThreadPoolExecutor(max_workers=4)


def _destroy(public_id, creds):
    try:
        cloudinary.uploader.destroy(public_id, type="authenticated", invalidate=True, **creds)
    except Exception:
        logger.exception("Could not delete %s from Cloudinary", public_id)


@receiver(post_delete, sender=Photo)
def delete_file_from_cloudinary(sender, instance, **kwargs):
    # Runs whenever a photo row is deleted, including when its whole gallery is deleted.
    if not instance.public_id:
        return
    try:
        creds = credentials_for(instance.storage_id)
    except Exception:
        logger.exception("Could not read the Cloudinary account for %s", instance.public_id)
        return
    public_id = instance.public_id
    # Only start the cleanup once the database delete has really been saved,
    # so a failed delete can never leave a gallery whose files are already gone.
    transaction.on_commit(lambda: _cleanup.submit(_destroy, public_id, creds))
