# Сайт сервера NIGHT

Вход по нику и паролю. Discord, бот и двухфакторка не нужны.

## 1. GitHub
1. Распакуйте night-site.zip.
2. В репозитории удалите старые файлы (старый архив, «Зимняя ночь.html», скриншоты, старую папку).
3. Add file -> Upload files. Перетащите СОДЕРЖИМОЕ распакованной папки (Ctrl+A внутри неё).
   В корне репозитория должны быть: index.html, shim.js, vercel.json, package.json, папки api и blobs.
4. Commit changes. Репозиторий лучше сделать приватным (Settings -> Danger Zone -> Change visibility).

## 2. Vercel
1. Откройте свой проект (или New Project -> Import этого репозитория). Framework Preset: Other.
2. Settings -> Build and Deployment -> Root Directory: оставьте ПУСТЫМ и нажмите Save.
3. Storage -> Create Database -> Upstash Redis (бесплатный тариф) -> Connect к проекту.
4. Settings -> Environment Variables, добавьте три переменные:
   - SESSION_SECRET: любая случайная строка от 16 символов
   - OWNER_NICK: ваш ник для входа
   - OWNER_PASSWORD: ваш пароль
5. Deployments -> верхняя запись -> три точки -> Redeploy.

## 3. Вход
- Откройте сайт, нажмите «Войти», введите OWNER_NICK и OWNER_PASSWORD. Кнопку «Создать аккаунт» вам нажимать не нужно.
  Появится раздел «Управление».
- Игроки нажимают «Создать аккаунт» и сами загружают аватарки.

## Если не работает
- Страница «404»: index.html лежит не в корне репозитория или заполнен Root Directory.
- Ошибка про SESSION_SECRET: переменной нет или она короче 16 символов.
- Данные пропадают или аккаунт «забывается»: не подключён Upstash Redis.
- После изменения переменных всегда нужен Redeploy.
- Chrome может переводить названия файлов на GitHub. Отключите перевод страницы.

## Вход через Discord (по желанию, Client Secret не нужен)
1. discord.com/developers/applications -> ваше приложение (или New Application).
2. OAuth2 -> Redirects -> Add: https://ВАШ-САЙТ.vercel.app/api/callback -> Save Changes.
3. Там же скопируйте Client ID.
4. Vercel -> Environment Variables: DISCORD_CLIENT_ID = Client ID. Затем Redeploy.
5. Чтобы сайт показывал, сколько людей в сети: Настройки сервера Discord -> Виджет -> включить.
Чтобы оставить свой баланс и права владельца: войдите по нику, откройте профиль и нажмите «Привязать Discord».
