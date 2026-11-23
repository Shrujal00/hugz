#pragma once

#include <QJsonObject>
#include <QNetworkAccessManager>
#include <QObject>
#include <QTimer>

class Session : public QObject {
    Q_OBJECT
    Q_PROPERTY(bool ready READ ready NOTIFY changed)
    Q_PROPERTY(bool signedIn READ signedIn NOTIFY changed)
    Q_PROPERTY(bool busy READ busy NOTIFY changed)
    Q_PROPERTY(bool configured READ configured CONSTANT)
    Q_PROPERTY(QString email READ email NOTIFY changed)
    Q_PROPERTY(QString name READ name NOTIFY changed)
    Q_PROPERTY(QString error READ error NOTIFY changed)
    Q_PROPERTY(QString notice READ notice NOTIFY changed)

public:
    explicit Session(const QString &supabaseUrl, const QString &publishableKey, QObject *parent = nullptr);

    bool ready() const { return m_ready; }
    bool signedIn() const { return !m_accessToken.isEmpty(); }
    bool busy() const { return m_busy; }
    bool configured() const { return !m_url.isEmpty() && !m_key.isEmpty(); }
    QString email() const { return m_email; }
    QString name() const { return m_name; }
    QString error() const { return m_error; }
    QString notice() const { return m_notice; }
    QString accessToken() const { return m_accessToken; }

    Q_INVOKABLE void signIn(const QString &email, const QString &password);
    Q_INVOKABLE void signUp(const QString &name, const QString &email, const QString &password);
    Q_INVOKABLE void signOut();
    Q_INVOKABLE void clearMessages();
    void restore();

    static QString friendlyError(const QJsonObject &body, int status);

signals:
    void changed();
    void signedInNow();

private:
    void request(const QString &path, const QJsonObject &body, bool interactive);
    void adopt(const QJsonObject &session);
    void forget();
    void setBusy(bool busy);

    QString m_url;
    QString m_key;
    QNetworkAccessManager m_net;
    QTimer m_refresh;
    QString m_accessToken;
    QString m_refreshToken;
    QString m_email;
    QString m_name;
    QString m_error;
    QString m_notice;
    bool m_busy = false;
    bool m_ready = false;
};
