# Operator

Operator собирает из Markdown и снимков экрана два руководства с одним содержанием. Автономный HTML можно открыть локально, листать стрелками и увеличивать иллюстрации. PDF формата A4 подходит для печати.

![Оглавление интерактивной инструкции BUNKER](examples/reader/Docs/screens/cover.png)

В этой версии доступна командная строка. Для сборки примеров исходный код BUNKER, Xcode и доступ к архиву ChatGPT не нужны.

## Быстрый старт

Понадобятся Node.js 22.12 или новее, npm и Chrome либо Chromium. Из корня репозитория выполните

```sh
npm ci
npx playwright install chromium
npm run build
```

Если уже установлен Google Chrome, после `npm ci` можно сразу запустить `npm run build -- --browser chrome`.

Откройте `dist/Operator.html` или `dist/Operator.pdf`. Команда `npm test` проверяет [пример reader](examples/reader/).

[Руководство BUNKER](https://github.com/SoundBlaster/BUNKER/tree/main/Docs) и учебные данные тренажёра поддерживаются в репозитории приложения. Для сборки при соседних checkout выполните `bash ../BUNKER/Docs/build.sh "$PWD"`.

## Инструкция для своего приложения

Скопируйте [минимальный проект](examples/reader/) и соберите его под новым именем.

```sh
cp -R examples/reader my-guide
node bin/operator.cjs --project my-guide --out dist/preview --html-only
node bin/operator.cjs --project my-guide --out dist/print --verify
```

1. В [guide.json](examples/reader/guide.json) укажите название, версию и платформу. В `tags` перечислите категории в порядке сценариев.
2. В [Docs/Runbook.md](examples/reader/Docs/Runbook.md) замените вступление, шаги и ожидаемый результат. Сохраните отдельную строку с якорем перед каждым заголовком и завершающий раздел `demo`.
3. В `Docs/screens/` положите снимки PNG и обновите относительные ссылки в Markdown. Подписи берутся из альтернативного текста изображений.
4. Повторите сборку и проверьте разрывы страниц в PDF. Вёрстка рассчитана на один короткий сценарий со снимком на страницу.

Используйте доверенные исходники. Сборка включает текст и изображения в распространяемый документ. Перед публикацией проверьте, что снимки и примеры не содержат личных данных.

## Как устроена сборка

Node.js и `marked` преобразуют разделы Markdown в HTML. CSS задаёт экранную и печатную вёрстку, а JavaScript отвечает за навигацию и просмотр изображений. Playwright открывает документ в браузере и печатает PDF с фоновыми цветами и закладками. Для режима `--html-only` установка браузера не требуется.

Лицензия проекта — [Apache 2.0](LICENSE).
