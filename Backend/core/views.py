from __future__ import annotations

import json

from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_GET, require_http_methods

from .services import (
    append_chat_history_for_bot,
    authenticate_user,
    create_bot_for_user,
    delete_bot_for_user,
    duplicate_bot_for_user,
    extract_file_text,
    extract_site_text,
    generate_chat_answer,
    get_bot_for_user,
    get_request_user,
    get_site_content,
    issue_tokens_for_user,
    list_bots_for_user,
    refresh_access_token,
    register_user,
    serialize_bot_project,
    serialize_user,
    update_bot_for_user,
    verify_registration_code,
)


def unauthorized_response(message: str = "Для работы с ботами нужно войти в аккаунт.") -> JsonResponse:
    return JsonResponse({"error": message}, status=401)


def resolve_request_user(request):
    try:
        return get_request_user(request)
    except Exception as error:
        raise ValueError(str(error)) from error


@require_GET
def root_view(request):
    return JsonResponse(
        {
            "service": "botcare-backend",
            "status": "ok",
            "message": "BotCare MVP запущен",
            "endpoints": [
                "/api/health/",
                "/api/content/site/?lang=ru",
                "/api/auth/register/",
                "/api/auth/verify/",
                "/api/auth/login/",
                "/api/auth/refresh/",
                "/api/auth/me/",
                "/api/builder/ingest/",
                "/api/builder/chat/",
                "/api/builder/bots/",
                "/api/builder/bots/<id>/",
                "/api/builder/bots/<id>/duplicate/",
            ],
        }
    )


@require_GET
def health_view(request):
    return JsonResponse({"service": "botcare-backend", "status": "ok", "mode": "local-preview"})


@require_GET
def site_content_view(request):
    return JsonResponse(get_site_content(request.GET.get("lang")))


@csrf_exempt
@require_http_methods(["POST"])
def auth_register_view(request):
    try:
        payload = json.loads(request.body.decode("utf-8"))
        result = register_user(
            name=(payload.get("name") or "").strip(),
            email=(payload.get("email") or "").strip().lower(),
            password=(payload.get("password") or "").strip(),
        )
        return JsonResponse(result)
    except Exception as error:
        return JsonResponse({"error": str(error)}, status=400)


@csrf_exempt
@require_http_methods(["POST"])
def auth_verify_view(request):
    try:
        payload = json.loads(request.body.decode("utf-8"))
        user = verify_registration_code(
            email=(payload.get("email") or "").strip().lower(),
            code=(payload.get("code") or "").strip(),
        )
        return JsonResponse(
            {
                "message": "Аккаунт подтвержден и вход выполнен.",
                "tokens": issue_tokens_for_user(user),
                "user": serialize_user(user),
            }
        )
    except Exception as error:
        return JsonResponse({"error": str(error)}, status=400)


@csrf_exempt
@require_http_methods(["POST"])
def auth_login_view(request):
    try:
        payload = json.loads(request.body.decode("utf-8"))
        user = authenticate_user(
            email=(payload.get("email") or "").strip().lower(),
            password=(payload.get("password") or "").strip(),
        )
        return JsonResponse({"tokens": issue_tokens_for_user(user), "user": serialize_user(user)})
    except Exception as error:
        return JsonResponse({"error": str(error)}, status=400)


@csrf_exempt
@require_http_methods(["POST"])
def auth_refresh_view(request):
    try:
        payload = json.loads(request.body.decode("utf-8"))
        result = refresh_access_token((payload.get("refresh") or "").strip())
        return JsonResponse(result)
    except Exception as error:
        return JsonResponse({"error": str(error)}, status=401)


@require_GET
def auth_me_view(request):
    try:
        user = resolve_request_user(request)
        return JsonResponse({"user": serialize_user(user)})
    except Exception:
        return JsonResponse({"user": None}, status=401)


@csrf_exempt
@require_http_methods(["POST"])
def builder_ingest_view(request):
    try:
        resolve_request_user(request)
    except Exception as error:
        return unauthorized_response(str(error))

    try:
        site_url = (request.POST.get("site_url") or "").strip()
        uploaded_file = request.FILES.get("file")

        if site_url:
            source = extract_site_text(site_url)
        elif uploaded_file:
            source = extract_file_text(uploaded_file)
        else:
            return JsonResponse({"error": "Передайте ссылку на сайт или PDF/TXT файл."}, status=400)

        return JsonResponse({"source": source})
    except Exception as error:
        return JsonResponse({"error": str(error)}, status=400)


@csrf_exempt
@require_http_methods(["POST"])
def builder_chat_view(request):
    try:
        user = resolve_request_user(request)
    except Exception as error:
        return unauthorized_response(str(error))

    try:
        payload = json.loads(request.body.decode("utf-8"))
        prompt = (payload.get("prompt") or "").strip()
        message = (payload.get("message") or "").strip()
        knowledge_sources = payload.get("knowledge_sources") or []
        forbidden_topics = payload.get("forbidden_topics") or []
        bot_id = payload.get("bot_id")

        if not prompt:
            return JsonResponse({"error": "Добавьте инструкцию для бота."}, status=400)
        if not message:
            return JsonResponse({"error": "Введите сообщение для предпросмотра."}, status=400)

        result = generate_chat_answer(
            prompt=prompt,
            message=message,
            knowledge_sources=knowledge_sources,
            forbidden_topics=forbidden_topics,
        )

        if bot_id:
            history = append_chat_history_for_bot(
                user=user,
                bot_id=int(bot_id),
                user_message=message,
                assistant_message=result["answer"],
            )
            result["chat_history"] = history

        return JsonResponse(result)
    except Exception as error:
        return JsonResponse({"error": str(error)}, status=400)


@csrf_exempt
@require_http_methods(["GET", "POST"])
def builder_bots_view(request):
    try:
        user = resolve_request_user(request)
    except Exception as error:
        return unauthorized_response(str(error))

    if request.method == "GET":
        return JsonResponse({"items": list_bots_for_user(user)})

    try:
        payload = json.loads(request.body.decode("utf-8"))
        bot = create_bot_for_user(
            user=user,
            name=(payload.get("name") or "").strip(),
            prompt=(payload.get("prompt") or "").strip(),
            knowledge_sources=payload.get("knowledge_sources") or [],
            status=(payload.get("status") or "").strip(),
            forbidden_topics=payload.get("forbidden_topics") or [],
        )
        return JsonResponse({"bot": bot}, status=201)
    except Exception as error:
        return JsonResponse({"error": str(error)}, status=400)


@csrf_exempt
@require_http_methods(["GET", "PUT", "DELETE"])
def builder_bot_detail_view(request, bot_id: int):
    try:
        user = resolve_request_user(request)
    except Exception as error:
        return unauthorized_response(str(error))

    if request.method == "GET":
        try:
            bot = get_bot_for_user(user=user, bot_id=bot_id)
            return JsonResponse({"bot": serialize_bot_project(bot)})
        except Exception as error:
            return JsonResponse({"error": str(error)}, status=404)

    if request.method == "DELETE":
        try:
            delete_bot_for_user(user=user, bot_id=bot_id)
            return JsonResponse({"message": "Бот удален."})
        except Exception as error:
            return JsonResponse({"error": str(error)}, status=404)

    try:
        payload = json.loads(request.body.decode("utf-8"))
        bot = update_bot_for_user(
            user=user,
            bot_id=bot_id,
            name=(payload.get("name") or "").strip(),
            prompt=(payload.get("prompt") or "").strip(),
            knowledge_sources=payload.get("knowledge_sources") or [],
            status=(payload.get("status") or "").strip(),
            forbidden_topics=payload.get("forbidden_topics") or [],
        )
        return JsonResponse({"bot": bot})
    except Exception as error:
        return JsonResponse({"error": str(error)}, status=400)


@csrf_exempt
@require_http_methods(["POST"])
def builder_bot_duplicate_view(request, bot_id: int):
    try:
        user = resolve_request_user(request)
    except Exception as error:
        return unauthorized_response(str(error))

    try:
        bot = duplicate_bot_for_user(user=user, bot_id=bot_id)
        return JsonResponse({"bot": bot}, status=201)
    except Exception as error:
        return JsonResponse({"error": str(error)}, status=400)
