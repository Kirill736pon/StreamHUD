# StreamHUD Backend — Деплой на виртуальную машину

## 1. Установить Python 3.11+

```bash
# Ubuntu/Debian
sudo apt update
sudo apt install python3 python3-pip python3-venv

# Проверить
python3 --version
```

## 2. Клонировать репозиторий

```bash
git clone git@gitlab.pg.innopolis.university:a.alpysov/streamhud.git
cd streamhud
```

Если нет SSH-ключа на ВМ, используйте HTTPS:
```bash
git clone https://gitlab.pg.innopolis.university/a.alpysov/streamhud.git
```

## 3. Создать и активировать виртуальное окружение

```bash
cd backend
python3 -m venv venv
source venv/bin/activate
```

## 4. Установить зависимости

```bash
pip install -r requirements.txt
```

## 5. Запустить сервер

```bash
uvicorn app.main:app --host 0.0.0.0 --port 8000
```

Для продакшена с автоперезапуском:
```bash
uvicorn app.main:app --host 0.0.0.0 --port 8000 --workers 4
```

## 6. Проверить

Откройте в браузере:
- http://<IP_ВМ>:8000/docs — Swagger UI (тестирование API)
- http://<IP_ВМ>:8000/api/health — health check

## 7. Запустить как systemd-сервис (автозапуск)

Создайте файл `/etc/systemd/system/streamhud.service`:

```ini
[Unit]
Description=StreamHUD Backend
After=network.target

[Service]
User=www-data
WorkingDirectory=/path/to/streamhud/backend
ExecStart=/path/to/streamhud/backend/venv/bin/uvicorn app.main:app --host 0.0.0.0 --port 8000 --workers 4
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
```

Замените `/path/to/streamhud/backend` на реальный путь на ВМ.

```bash
sudo systemctl daemon-reload
sudo systemctl enable streamhud
sudo systemctl start streamhud
sudo systemctl status streamhud
```

## 8. Данные

База данных SQLite создаётся автоматически при первом запуске.
Файл базы: `backend/data/streamhud.db`

Тестовый аккаунт: **admin / admin123** (создаётся автоматически при первом запуске)

## API-эндпоинты

| Метод | Эндпоинт | Описание |
|-------|----------|----------|
| POST | `/api/auth/login` | Вход |
| POST | `/api/auth/logout` | Выход |
| GET | `/api/auth/me` | Текущий пользователь |
| GET | `/api/matches` | Список матчей |
| POST | `/api/matches` | Создать матч |
| GET | `/api/matches/{id}` | Получить матч |
| PATCH | `/api/matches/{id}` | Обновить матч |
| DELETE | `/api/matches/{id}` | Удалить матч |
| PATCH | `/api/matches/{id}/game/score` | Обновить счёт |
| PATCH | `/api/matches/{id}/game/timer` | Управление таймером |
| GET | `/api/matches/{id}/players` | Статистика игроков |
| POST | `/api/matches/{id}/players` | Добавить игрока |
| PATCH | `/api/matches/{id}/players/{id}` | Обновить статистику |
| DELETE | `/api/matches/{id}/players/{id}` | Удалить игрока |
| GET | `/api/matches/{id}/overlay` | Данные для оверлея |
| PATCH | `/api/matches/{id}/overlay/config` | Настройки оверлея |
| GET | `/api/health` | Health check |