from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ("core", "0002_botproject"),
    ]

    operations = [
        migrations.AddField(
            model_name="botproject",
            name="chat_history",
            field=models.JSONField(default=list),
        ),
        migrations.AddField(
            model_name="botproject",
            name="deleted_at",
            field=models.DateTimeField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name="botproject",
            name="forbidden_topics",
            field=models.JSONField(default=list),
        ),
        migrations.AddField(
            model_name="botproject",
            name="status",
            field=models.CharField(
                choices=[("draft", "Draft"), ("ready", "Ready")],
                default="draft",
                max_length=20,
            ),
        ),
        migrations.AddField(
            model_name="botproject",
            name="version",
            field=models.PositiveIntegerField(default=1),
        ),
    ]
