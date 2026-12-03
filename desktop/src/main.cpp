#include <QFontDatabase>
#include <QGuiApplication>
#include <QIcon>
#include <QQmlApplicationEngine>
#include <QQmlContext>
#include <QQuickStyle>
#include <QQuickWindow>
#include <QUrl>

#include "api.h"
#include "session.h"
#include "openrouter.h"
#include "theme.h"
#include "localfiles.h"
#include "claudecode.h"

static QString setting(const char *env, const char *builtIn, const QString &fallback = {}) {
    const QString fromEnv = qEnvironmentVariable(env);
    if (!fromEnv.isEmpty())
        return fromEnv;
    const QString compiled = QString::fromUtf8(builtIn);
    return compiled.isEmpty() ? fallback : compiled;
}

int main(int argc, char *argv[]) {
    QGuiApplication app(argc, argv);
    app.setOrganizationName("hugz");
    app.setApplicationName("hugz");
    app.setApplicationVersion("0.1.0");
    app.setDesktopFileName("hugz");
    app.setWindowIcon(QIcon(":/hugz.svg"));

    for (const auto *font : {":/fonts/figtree.ttf", ":/fonts/bricolage.ttf", ":/fonts/jetbrains.ttf"})
        QFontDatabase::addApplicationFont(font);
    QFont base("Figtree");
    base.setPixelSize(15);
    app.setFont(base);

    QQuickStyle::setStyle("Basic");

    const bool glass = qEnvironmentVariable("HUGZ_GLASS") == "1";
    if (glass)
        QQuickWindow::setDefaultAlphaBuffer(true);

    Session session(setting("HUGZ_SUPABASE_URL", HUGZ_SUPABASE_URL), setting("HUGZ_SUPABASE_KEY", HUGZ_SUPABASE_KEY));
    Api api(setting("HUGZ_URL", HUGZ_DEFAULT_URL, "http://localhost:3000"), &session);
    Theme theme;
    OpenRouterConnect openrouter;
    LocalFiles files;
    ClaudeCode claude(&api, &session);

    QQmlApplicationEngine engine;
    api.setEngine(&engine);
    claude.setEngine(&engine);
    engine.rootContext()->setContextProperty("glass", glass);
    engine.rootContext()->setContextProperty("session", &session);
    engine.rootContext()->setContextProperty("api", &api);
    engine.rootContext()->setContextProperty("theme", &theme);
    engine.rootContext()->setContextProperty("openrouter", &openrouter);
    engine.rootContext()->setContextProperty("files", &files);
    engine.rootContext()->setContextProperty("claude", &claude);
    engine.load(QUrl("qrc:/Main.qml"));
    if (engine.rootObjects().isEmpty())
        return 1;

    session.restore();
    return app.exec();
}
