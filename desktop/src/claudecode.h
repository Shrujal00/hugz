#pragma once

#include <QHash>
#include <QJSEngine>
#include <QJSValue>
#include <QObject>
#include <QPointer>
#include <QProcess>

class Api;
class Session;

class ClaudeCode : public QObject {
    Q_OBJECT
    Q_PROPERTY(bool enabled READ enabled WRITE setEnabled NOTIFY changed)
    Q_PROPERTY(bool installed READ installed NOTIFY changed)
    Q_PROPERTY(bool loggedIn READ loggedIn NOTIFY changed)
    Q_PROPERTY(bool checking READ checking NOTIFY changed)
    Q_PROPERTY(bool signingIn READ signingIn NOTIFY changed)
    Q_PROPERTY(bool ready READ ready NOTIFY changed)
    Q_PROPERTY(QString version READ version NOTIFY changed)
    Q_PROPERTY(QString plan READ plan NOTIFY changed)
    Q_PROPERTY(QString error READ error NOTIFY changed)

public:
    ClaudeCode(Api *api, Session *session, QObject *parent = nullptr);

    void setEngine(QJSEngine *engine) { m_engine = engine; }

    bool enabled() const { return m_enabled; }
    void setEnabled(bool on);
    bool installed() const { return !m_path.isEmpty(); }
    bool loggedIn() const { return m_loggedIn; }
    bool checking() const { return m_checking; }
    bool signingIn() const { return m_signingIn; }
    bool ready() const { return m_enabled && installed() && m_loggedIn; }
    QString version() const { return m_version; }
    QString plan() const { return m_plan; }
    QString error() const { return m_error; }

    Q_INVOKABLE void refresh();
    Q_INVOKABLE void login();
    Q_INVOKABLE int run(const QString &chatId, const QString &system, const QString &prompt, const QString &model, const QJSValue &onLine, const QJSValue &onDone);
    Q_INVOKABLE void cancel(int id);

    static QString findClaude();
    static QStringList argsFor(const QString &mcpUrl, const QString &token, const QString &system, const QString &model);
    static QString friendlyError(const QString &raw);

signals:
    void changed();

private:
    QProcess *process(const QStringList &args);
    void invoke(QJSValue callback, const QJSValueList &args);

    Api *m_api;
    Session *m_session;
    QPointer<QJSEngine> m_engine;
    bool m_enabled = false;
    bool m_loggedIn = false;
    bool m_checking = false;
    bool m_signingIn = false;
    QString m_path;
    QString m_version;
    QString m_plan;
    QString m_error;
    int m_nextId = 1;
    QHash<int, QPointer<QProcess>> m_runs;
};
