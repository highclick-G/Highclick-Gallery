from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [("gallery", "0003_client_portal_token")]

    operations = [
        # Allow more than one client record with the same email address
        migrations.AlterField(
            model_name="client",
            name="email",
            field=models.EmailField(db_index=True, max_length=254),
        ),
    ]
