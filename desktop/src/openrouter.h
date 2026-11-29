#pragma once

#include <QObject>
#include <QPointer>
#include <QTimer>

class QTcpServer;
class QTcpSocket;

class OpenRouterConnect : public QObject {
    Q_OBJECT
    Q_PROPERTY(bool busy READ busy NOTIFY busyChanged)

public:
    explicit OpenRouterConnect(QObject *parent = nullptr);

    bool busy() const { return m_busy; }

    Q_INVOKABLE void start();
    Q_INVOKABLE void cancel();

    static QString challengeFor(const QString &verifier);
    static QString randomToken(int bytes);
    static QString authUrl(int port, const QString &challenge, const QString &state);

signals:
    void busyChanged();
    void codeReceived(const QString &code, const QString &verifier);
    void failed(const QString &message);

private:
    void handle(QTcpSocket *socket);
    void stop();
    void setBusy(bool busy);

    QList<QPointer<QTcpServer>> m_servers;
    QTimer m_timeout;
    QString m_verifier;
    QString m_state;
    bool m_busy = false;
};
