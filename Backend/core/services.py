from __future__ import annotations

from copy import deepcopy
from datetime import datetime, timedelta, timezone as datetime_timezone
from io import BytesIO
from random import randint
from typing import Iterable
import re
import uuid

import jwt
import requests
from bs4 import BeautifulSoup
from django.conf import settings
from django.contrib.auth import authenticate, get_user_model
from django.utils import timezone
from pypdf import PdfReader

from .models import BotProject, EmailVerificationCode
from .site_content import get_site_content

User = get_user_model()

DEFAULT_PREVIEW_MESSAGE = "Я готов помочь. Задайте вопрос по вашей базе знаний, и я отвечу коротко и по делу."


def normalize_text(text: str) -> str:
    return re.sub(r"\s+", " ", text).strip()


def extract_site_text(site_url: str) -> dict:
    response = requests.get(site_url, timeout=15, headers={"User-Agent": "BotCareMVP/1.0"})
    response.raise_for_status()

    soup = BeautifulSoup(response.text, "html.parser")
    for tag in soup(["script", "style", "noscript"]):
        tag.decompose()

    title = soup.title.string.strip() if soup.title and soup.title.string else site_url
    text = normalize_text(soup.get_text(" "))
    if not text:
        raise ValueError("На странице не найден текст для индексации.")

    return build_source_payload(title=title, source_type="site", text=text)


def extract_file_text(uploaded_file) -> dict:
    filename = uploaded_file.name or "knowledge-file"
    extension = filename.rsplit(".", 1)[-1].lower() if "." in filename else ""
    raw_bytes = uploaded_file.read()

    if extension == "pdf":
        reader = PdfReader(BytesIO(raw_bytes))
        text = " ".join(page.extract_text() or "" for page in reader.pages)
        source_type = "pdf"
    elif extension == "txt":
        text = raw_bytes.decode("utf-8", errors="ignore")
        source_type = "txt"
    else:
        raise ValueError("Поддерживаются только PDF и TXT файлы.")

    normalized = normalize_text(text)
    if not normalized:
        raise ValueError("Файл не содержит читаемого текста.")

    return build_source_payload(title=filename, source_type=source_type, text=normalized)


def build_source_payload(*, title: str, source_type: str, text: str) -> dict:
    limited_text = text[:12000]
    preview = limited_text[:220] + ("..." if len(limited_text) > 220 else "")
    return {
        "id": str(uuid.uuid4()),
        "title": title,
        "type": source_type,
        "characters": len(limited_text),
        "preview": preview,
        "normalizedText": limited_text,
    }


def split_text(text: str, *, chunk_size: int = 900) -> list[str]:
    return [text[index : index + chunk_size] for index in range(0, len(text), chunk_size)]


def extract_terms(text: str) -> set[str]:
    return set(re.findall(r"[a-zA-Zа-яА-ЯёЁ0-9]{3,}", text.lower()))


def build_rag_context(message: str, knowledge_sources: Iterable[dict]) -> str:
    query_terms = extract_terms(message)
    chunks_with_score: list[tuple[int, str]] = []

    for source in knowledge_sources:
        text = normalize_text(str(source.get("normalizedText", "")))
        if not text:
            continue

        for chunk in split_text(text):
            chunk_terms = extract_terms(chunk)
            overlap = len(query_terms.intersection(chunk_terms))
            chunks_with_score.append((overlap, chunk))

    chunks_with_score.sort(key=lambda item: item[0], reverse=True)
    selected = [chunk for score, chunk in chunks_with_score[:3] if score > 0 and chunk]
    return "\n\n".join(selected)


def extract_relevant_lines(message: str, context: str) -> list[str]:
    query_terms = extract_terms(message)
    raw_lines = [
        normalize_text(part)
        for part in re.split(r"[\n\r]+|(?<=\.)\s+|(?<=:)\s+|-\s+", context)
        if normalize_text(part)
    ]
    scored_lines: list[tuple[int, str]] = []

    for line in raw_lines:
        line_terms = extract_terms(line)
        overlap = len(query_terms.intersection(line_terms))
        if overlap > 0:
            scored_lines.append((overlap, line))

    scored_lines.sort(key=lambda item: item[0], reverse=True)

    selected: list[str] = []
    for _, line in scored_lines:
        if line not in selected:
            selected.append(line)
        if len(selected) == 3:
            break

    return selected


def detect_forbidden_topic(message: str, forbidden_topics: Iterable[str]) -> str | None:
    lowered_message = message.lower()
    for topic in forbidden_topics:
        clean_topic = normalize_text(str(topic))
        if clean_topic and clean_topic.lower() in lowered_message:
            return clean_topic
    return None


def build_preview_answer(message: str, context: str) -> str:
    relevant_lines = extract_relevant_lines(message, context)
    if not relevant_lines:
        return "Не нашел точного ответа в базе знаний. Добавьте больше данных или уточните вопрос."

    lowered_message = message.lower()
    if "достав" in lowered_message:
        return "Условия доставки: " + " ".join(relevant_lines[:2])
    if "оплат" in lowered_message:
        return "По оплате: " + " ".join(relevant_lines[:2])
    if "гарант" in lowered_message:
        return "По гарантии: " + " ".join(relevant_lines[:2])
    if "возврат" in lowered_message:
        return "По возврату: " + " ".join(relevant_lines[:2])
    if "график" in lowered_message or "время" in lowered_message or "работ" in lowered_message:
        return "Режим работы: " + " ".join(relevant_lines[:2])

    return " ".join(relevant_lines[:2])


def generate_chat_answer(*, prompt: str, message: str, knowledge_sources: list[dict], forbidden_topics: Iterable[str] | None = None) -> dict:
    blocked_topic = detect_forbidden_topic(message, forbidden_topics or [])
    if blocked_topic:
        return {
            "answer": f"Я не могу отвечать на тему «{blocked_topic}». Задайте, пожалуйста, другой вопрос по базе знаний.",
            "mode": "local-preview",
            "context": "",
        }

    context = build_rag_context(message, knowledge_sources)

    if context:
        answer = build_preview_answer(message, context)
    else:
        answer = "В базе знаний пока нет подходящего контекста для этого вопроса. Добавьте сайт или файл и попробуйте снова."

    if prompt and len(answer) < 30 and "кратко" not in prompt.lower():
        answer = f"{answer} Если нужен более подробный ответ, уточните вопрос."

    return {"answer": answer, "mode": "local-preview", "context": context}


def register_user(*, name: str, email: str, password: str) -> dict:
    if not name or not email or not password:
        raise ValueError("Заполните имя, email и пароль.")

    existing_user = User.objects.filter(email__iexact=email).first()
    if existing_user and existing_user.is_active:
        raise ValueError("Пользователь с таким email уже зарегистрирован.")

    if existing_user:
        user = existing_user
        user.first_name = name
        user.username = email
        user.email = email
        user.is_active = False
        user.set_password(password)
        user.save()
    else:
        user = User.objects.create_user(username=email, email=email, first_name=name, password=password, is_active=False)

    EmailVerificationCode.objects.filter(user=user, is_used=False).update(is_used=True)
    code = f"{randint(0, 999999):06d}"
    expires_at = timezone.now() + timedelta(minutes=10)
    EmailVerificationCode.objects.create(user=user, email=email, code=code, expires_at=expires_at)

    print(f"[BotCare auth] Код подтверждения для {email}: {code}")
    return {"message": "Код подтверждения сгенерирован и выведен в терминал backend.", "email": email}


def verify_registration_code(*, email: str, code: str):
    verification = (
        EmailVerificationCode.objects.select_related("user")
        .filter(email__iexact=email, code=code, is_used=False)
        .order_by("-created_at")
        .first()
    )

    if not verification:
        raise ValueError("Код подтверждения не найден.")
    if verification.expires_at < timezone.now():
        raise ValueError("Срок действия кода истек. Зарегистрируйтесь заново.")

    verification.is_used = True
    verification.save(update_fields=["is_used"])
    user = verification.user
    user.is_active = True
    user.save(update_fields=["is_active"])
    return user


def authenticate_user(*, email: str, password: str):
    if not email or not password:
        raise ValueError("Введите email и пароль.")

    user = User.objects.filter(email__iexact=email).first()
    if not user:
        raise ValueError("Пользователь не найден.")
    if not user.is_active:
        raise ValueError("Сначала подтвердите регистрацию кодом из терминала backend.")

    authenticated = authenticate(username=user.username, password=password)
    if not authenticated:
        raise ValueError("Неверный пароль.")
    return authenticated


def serialize_user(user) -> dict:
    return {"id": user.id, "name": user.first_name or user.username, "email": user.email}


def _build_token(*, user, token_type: str, lifetime: timedelta) -> str:
    now = datetime.now(tz=datetime_timezone.utc)
    payload = {
        "sub": str(user.id),
        "email": user.email,
        "type": token_type,
        "iat": now,
        "exp": now + lifetime,
    }
    return jwt.encode(payload, settings.JWT_SECRET_KEY, algorithm="HS256")


def issue_tokens_for_user(user) -> dict:
    return {
        "access": _build_token(user=user, token_type="access", lifetime=timedelta(hours=12)),
        "refresh": _build_token(user=user, token_type="refresh", lifetime=timedelta(days=30)),
    }


def decode_token(token: str, *, expected_type: str) -> dict:
    try:
        payload = jwt.decode(token, settings.JWT_SECRET_KEY, algorithms=["HS256"])
    except jwt.PyJWTError as error:
        raise ValueError("Токен недействителен или истек.") from error

    if payload.get("type") != expected_type:
        raise ValueError("Передан токен неверного типа.")
    return payload


def get_user_from_access_token(token: str):
    payload = decode_token(token, expected_type="access")
    user = User.objects.filter(id=payload.get("sub"), is_active=True).first()
    if not user:
        raise ValueError("Пользователь по токену не найден.")
    return user


def refresh_access_token(refresh_token: str) -> dict:
    payload = decode_token(refresh_token, expected_type="refresh")
    user = User.objects.filter(id=payload.get("sub"), is_active=True).first()
    if not user:
        raise ValueError("Пользователь по refresh токену не найден.")

    return {
        "access": _build_token(user=user, token_type="access", lifetime=timedelta(hours=12)),
        "user": serialize_user(user),
    }


def get_request_user(request):
    auth_header = request.headers.get("Authorization", "")
    if not auth_header.startswith("Bearer "):
        raise ValueError("Требуется JWT авторизация.")

    token = auth_header.replace("Bearer ", "", 1).strip()
    if not token:
        raise ValueError("Требуется JWT авторизация.")
    return get_user_from_access_token(token)


def normalize_status(status: str | None) -> str:
    if status in {BotProject.Status.DRAFT, BotProject.Status.READY}:
        return status
    return BotProject.Status.DRAFT


def normalize_forbidden_topics(topics: Iterable[str] | None) -> list[str]:
    if not topics:
        return []

    normalized: list[str] = []
    for topic in topics:
        clean_topic = normalize_text(str(topic))
        if clean_topic and clean_topic not in normalized:
            normalized.append(clean_topic)
    return normalized


def serialize_chat_history(chat_history: Iterable[dict] | None) -> list[dict]:
    items: list[dict] = []
    for entry in chat_history or []:
        role = str(entry.get("role", "")).strip()
        content = normalize_text(str(entry.get("content", "")))
        entry_id = str(entry.get("id", "")).strip() or str(uuid.uuid4())
        if role in {"assistant", "user"} and content:
            items.append({"id": entry_id, "role": role, "content": content})
    return items


def serialize_bot_project(project: BotProject) -> dict:
    return {
        "id": project.id,
        "name": project.name,
        "prompt": project.prompt,
        "status": project.status,
        "forbidden_topics": normalize_forbidden_topics(project.forbidden_topics),
        "knowledge_sources": deepcopy(project.knowledge_sources or []),
        "chat_history": serialize_chat_history(project.chat_history),
        "version": project.version,
        "created_at": project.created_at.isoformat(),
        "updated_at": project.updated_at.isoformat(),
    }


def create_bot_for_user(*, user, name: str, prompt: str, knowledge_sources: list[dict], status: str | None = None, forbidden_topics: Iterable[str] | None = None) -> dict:
    clean_name = name.strip()
    clean_prompt = prompt.strip()

    if not clean_name:
        raise ValueError("Укажите название бота.")
    if not clean_prompt:
        raise ValueError("Добавьте инструкцию для бота.")
    if not knowledge_sources:
        raise ValueError("Добавьте хотя бы один источник знаний.")

    project = BotProject.objects.create(
        owner=user,
        name=clean_name,
        prompt=clean_prompt,
        status=normalize_status(status),
        forbidden_topics=normalize_forbidden_topics(forbidden_topics),
        knowledge_sources=knowledge_sources,
        chat_history=[{"id": "welcome", "role": "assistant", "content": DEFAULT_PREVIEW_MESSAGE}],
    )
    return serialize_bot_project(project)


def list_bots_for_user(user) -> list[dict]:
    projects = BotProject.objects.filter(owner=user, deleted_at__isnull=True)
    return [serialize_bot_project(project) for project in projects]


def get_bot_for_user(*, user, bot_id: int) -> BotProject:
    project = BotProject.objects.filter(id=bot_id, owner=user, deleted_at__isnull=True).first()
    if not project:
        raise ValueError("Бот не найден.")
    return project


def update_bot_for_user(*, user, bot_id: int, name: str, prompt: str, knowledge_sources: list[dict], status: str | None = None, forbidden_topics: Iterable[str] | None = None) -> dict:
    project = get_bot_for_user(user=user, bot_id=bot_id)
    clean_name = name.strip()
    clean_prompt = prompt.strip()

    if not clean_name:
        raise ValueError("Укажите название бота.")
    if not clean_prompt:
        raise ValueError("Добавьте инструкцию для бота.")
    if not knowledge_sources:
        raise ValueError("Добавьте хотя бы один источник знаний.")

    project.name = clean_name
    project.prompt = clean_prompt
    project.status = normalize_status(status)
    project.forbidden_topics = normalize_forbidden_topics(forbidden_topics)
    project.knowledge_sources = knowledge_sources
    project.version += 1
    project.save(
        update_fields=[
            "name",
            "prompt",
            "status",
            "forbidden_topics",
            "knowledge_sources",
            "version",
            "updated_at",
        ]
    )
    return serialize_bot_project(project)


def duplicate_bot_for_user(*, user, bot_id: int) -> dict:
    project = get_bot_for_user(user=user, bot_id=bot_id)
    duplicate = BotProject.objects.create(
        owner=user,
        name=f"{project.name} (копия)",
        prompt=project.prompt,
        status=BotProject.Status.DRAFT,
        forbidden_topics=deepcopy(project.forbidden_topics or []),
        knowledge_sources=deepcopy(project.knowledge_sources or []),
        chat_history=deepcopy(project.chat_history or []),
    )
    return serialize_bot_project(duplicate)


def delete_bot_for_user(*, user, bot_id: int) -> None:
    project = get_bot_for_user(user=user, bot_id=bot_id)
    project.deleted_at = timezone.now()
    project.save(update_fields=["deleted_at", "updated_at"])


def append_chat_history_for_bot(*, user, bot_id: int, user_message: str, assistant_message: str) -> list[dict]:
    project = get_bot_for_user(user=user, bot_id=bot_id)
    history = serialize_chat_history(project.chat_history)

    history.append({"id": f"{uuid.uuid4()}-user", "role": "user", "content": normalize_text(user_message)})
    history.append({"id": f"{uuid.uuid4()}-assistant", "role": "assistant", "content": normalize_text(assistant_message)})

    project.chat_history = history[-24:]
    project.save(update_fields=["chat_history", "updated_at"])
    return project.chat_history
