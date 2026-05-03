from django.urls import path

from .views import (
    auth_login_view,
    auth_me_view,
    auth_refresh_view,
    auth_register_view,
    auth_verify_view,
    builder_bot_detail_view,
    builder_bot_duplicate_view,
    builder_bots_view,
    builder_chat_view,
    builder_ingest_view,
    health_view,
    root_view,
    site_content_view,
)

urlpatterns = [
    path("", root_view, name="api-root"),
    path("health/", health_view, name="health"),
    path("content/site/", site_content_view, name="site-content"),
    path("auth/register/", auth_register_view, name="auth-register"),
    path("auth/verify/", auth_verify_view, name="auth-verify"),
    path("auth/login/", auth_login_view, name="auth-login"),
    path("auth/refresh/", auth_refresh_view, name="auth-refresh"),
    path("auth/me/", auth_me_view, name="auth-me"),
    path("builder/ingest/", builder_ingest_view, name="builder-ingest"),
    path("builder/chat/", builder_chat_view, name="builder-chat"),
    path("builder/bots/", builder_bots_view, name="builder-bots"),
    path("builder/bots/<int:bot_id>/", builder_bot_detail_view, name="builder-bot-detail"),
    path("builder/bots/<int:bot_id>/duplicate/", builder_bot_duplicate_view, name="builder-bot-duplicate"),
]
