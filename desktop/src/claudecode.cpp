#include "claudecode.h"

#include <QDir>
#include <QFileInfo>
#include <QJSEngine>
#include <QJsonDocument>
#include <QJsonObject>
#include <QProcessEnvironment>
#include <QRegularExpression>
#include <QSettings>
#include <QStandardPaths>
#include <QUrl>
#include <memory>

#include "api.h"
#include "session.h"

static const char *const DROPPED_ENV[] = {
    "ANTHROPIC_API_KEY", "ANTHROPIC_AUTH_TOKEN", "ANTHROPIC_BASE_URL", "ANTHROPIC_FOUNDRY_API_KEY",
    "CLAUDE_CODE_USE_BEDROCK", "CLAUDE_CODE_USE_VERTEX", "CLAUDE_CODE_USE_FOUNDRY",
};

ClaudeCode::ClaudeCode(Api *api, Session *session, QObject *parent) : QObject(parent), m_api(api), m_session(session) {
    m_enabled = QSettings().value("claude/enabled", false).toBool();
    m_path = findClaude();
}

void ClaudeCode::setEnabled(bool on) {
    if (m_enabled == on)
        return;
    m_enabled = on;
    QSettings().setValue("claude/enabled", on);
    emit changed();
}

QString ClaudeCode::findClaude() {
    const QString custom = qEnvironmentVariable("HUGZ_CLAUDE_PATH");
    if (!custom.isEmpty() && QFileInfo(custom).isFile())
        return custom;
    const QString onPath = QStandardPaths::findExecutable("claude");
    if (!onPath.isEmpty())
        return onPath;
    const QString home = QDir::homePath();
    QStringList dirs;
    for (const char *d : {".local/bin", ".claude/local", "bin", ".npm-global/bin", ".bun/bin", ".volta/bin", ".local/share/mise/shims"})
        dirs << QDir(home).filePath(d);
    dirs << "/usr/local/bin" << "/opt/homebrew/bin" << "/usr/bin";
#ifdef Q_OS_WIN
    const QStringList names = {"claude.exe", "claude.cmd"};
#else
    const QStringList names = {"claude"};
#endif
    for (const QString &d : dirs)
        for (const QString &n : names) {
            const QFileInfo f(QDir(d).filePath(n));
            if (f.isFile() && f.isExecutable())
                return f.absoluteFilePath();
        }
    return {};
}

QStringList ClaudeCode::argsFor(const QString &mcpUrl, const QString &token, const QString &system, const QString &model) {
    QJsonObject hugz{{"type", "http"}, {"url", mcpUrl}, {"headers", QJsonObject{{"Authorization", "Bearer " + token}}}};
    const QJsonObject mcp{{"mcpServers", QJsonObject{{"hugz", hugz}}}};
    QStringList args = {
        "-p", "--output-format", "stream-json", "--verbose", "--include-partial-messages",
        "--system-prompt", system,
        "--tools", "",
        "--mcp-config", QString::fromUtf8(QJsonDocument(mcp).toJson(QJsonDocument::Compact)),
        "--strict-mcp-config",
        "--allowedTools", "mcp__hugz",
        "--setting-sources", "project",
        "--no-session-persistence",
    };
    if (!model.isEmpty())
        args << "--model" << model;
    return args;
}

QString ClaudeCode::friendlyError(const QString &raw) {
    if (raw.contains(QRegularExpression("log(ged)? ?in|authenticat|401|oauth", QRegularExpression::CaseInsensitiveOption)))
        return tr("Claude Code isn't signed in. Open Models and sign in to Claude.");
    if (raw.contains(QRegularExpression("rate.?limit|usage limit|limit reached", QRegularExpression::CaseInsensitiveOption)))
        return tr("Your Claude plan has hit its usage limit for now. Try again later, or turn Claude Code off in Models.");
    const QStringList lines = raw.trimmed().split('\n', Qt::SkipEmptyParts);
    return lines.isEmpty() ? tr("Claude Code stopped unexpectedly. Try again.") : lines.last().trimmed();
}

QProcess *ClaudeCode::process(const QStringList &args) {
    auto *p = new QProcess(this);
    QProcessEnvironment env = QProcessEnvironment::systemEnvironment();
    for (const char *key : DROPPED_ENV)
        env.remove(key);
    env.insert("DISABLE_AUTOUPDATER", "1");
    env.insert("DISABLE_TELEMETRY", "1");
    env.insert("DISABLE_ERROR_REPORTING", "1");
    env.insert("MCP_TOOL_TIMEOUT", "900000");
    env.insert("MCP_TIMEOUT", "30000");
    p->setProcessEnvironment(env);
    const QString cwd = QDir(QStandardPaths::writableLocation(QStandardPaths::AppDataLocation)).filePath("claude-code");
    QDir().mkpath(cwd);
    p->setWorkingDirectory(cwd);
    p->setProgram(m_path);
    p->setArguments(args);
    return p;
}

void ClaudeCode::invoke(QJSValue callback, const QJSValueList &args) {
    if (m_engine && callback.isCallable())
        callback.call(args);
}

void ClaudeCode::refresh() {
    m_path = findClaude();
    m_error.clear();
    if (m_path.isEmpty()) {
        m_version.clear();
        m_loggedIn = false;
        emit changed();
        return;
    }
    m_checking = true;
    emit changed();
    auto *v = process({"--version"});
    connect(v, &QProcess::finished, this, [this, v] {
        v->deleteLater();
        m_version = QString::fromUtf8(v->readAllStandardOutput()).split(' ', Qt::SkipEmptyParts).value(0).trimmed();
        auto *a = process({"auth", "status"});
        connect(a, &QProcess::finished, this, [this, a] {
            a->deleteLater();
            const QJsonObject o = QJsonDocument::fromJson(a->readAllStandardOutput()).object();
            m_loggedIn = o.value("loggedIn").toBool();
            const QString method = o.value("authMethod").toString();
            m_plan = method == "claude.ai" ? tr("your Claude plan") : method.isEmpty() ? QString() : method;
            m_checking = false;
            emit changed();
        });
        connect(a, &QProcess::errorOccurred, this, [this, a](QProcess::ProcessError) {
            a->deleteLater();
            m_checking = false;
            emit changed();
        });
        a->start();
    });
    connect(v, &QProcess::errorOccurred, this, [this, v](QProcess::ProcessError) {
        v->deleteLater();
        m_checking = false;
        m_path.clear();
        emit changed();
    });
    v->start();
}

void ClaudeCode::login() {
    if (m_path.isEmpty() || m_signingIn)
        return;
    m_signingIn = true;
    m_error.clear();
    emit changed();
    auto *p = process({"auth", "login"});
    p->setStandardInputFile(QProcess::nullDevice());
    connect(p, &QProcess::finished, this, [this, p](int code) {
        p->deleteLater();
        m_signingIn = false;
        if (code != 0)
            m_error = tr("Claude didn't finish signing in. Try again.");
        refresh();
    });
    connect(p, &QProcess::errorOccurred, this, [this, p](QProcess::ProcessError) {
        p->deleteLater();
        m_signingIn = false;
        m_error = tr("Couldn't start Claude Code.");
        emit changed();
    });
    p->start();
}

int ClaudeCode::run(const QString &chatId, const QString &system, const QString &prompt, const QString &model, const QJSValue &onLine, const QJSValue &onDone) {
    const int id = m_nextId++;
    if (m_path.isEmpty()) {
        invoke(onDone, {QJSValue(tr("Claude Code isn't installed on this computer."))});
        return -1;
    }
    const QString url = m_api->baseUrl() + "/api/mcp?chat=" + QString::fromUtf8(QUrl::toPercentEncoding(chatId));
    auto *p = process(argsFor(url, m_session->accessToken(), system, model));
    m_runs.insert(id, p);
    auto buffer = std::make_shared<QByteArray>();
    auto stderrText = std::make_shared<QByteArray>();
    auto resultError = std::make_shared<QString>();

    connect(p, &QProcess::readyReadStandardOutput, this, [this, p, buffer, onLine, resultError] {
        buffer->append(p->readAllStandardOutput());
        int nl;
        while ((nl = buffer->indexOf('\n')) >= 0) {
            const QByteArray line = buffer->left(nl).trimmed();
            buffer->remove(0, nl + 1);
            if (line.isEmpty())
                continue;
            const QJsonObject ev = QJsonDocument::fromJson(line).object();
            if (ev.value("type").toString() == "result" && (ev.value("is_error").toBool() || ev.value("subtype").toString() != "success"))
                *resultError = friendlyError(ev.value("result").toString(ev.value("subtype").toString()));
            invoke(onLine, {QJSValue(QString::fromUtf8(line))});
        }
    });
    connect(p, &QProcess::readyReadStandardError, this, [p, stderrText] { stderrText->append(p->readAllStandardError()); });
    connect(p, &QProcess::finished, this, [this, id, p, onDone, stderrText, resultError](int code, QProcess::ExitStatus status) {
        p->deleteLater();
        stderrText->append(p->readAllStandardError());
        const bool cancelled = !m_runs.contains(id);
        m_runs.remove(id);
        QString error;
        if (!cancelled && !resultError->isEmpty())
            error = *resultError;
        else if (!cancelled && (code != 0 || status != QProcess::NormalExit))
            error = friendlyError(QString::fromUtf8(*stderrText));
        invoke(onDone, {QJSValue(error)});
    });
    connect(p, &QProcess::errorOccurred, this, [this, id, p, onDone](QProcess::ProcessError e) {
        if (e != QProcess::FailedToStart)
            return;
        p->deleteLater();
        m_runs.remove(id);
        invoke(onDone, {QJSValue(tr("Couldn't start Claude Code."))});
    });
    p->start();
    p->write(prompt.toUtf8());
    p->closeWriteChannel();
    return id;
}

void ClaudeCode::cancel(int id) {
    QPointer<QProcess> p = m_runs.take(id);
    if (p)
        p->kill();
}
