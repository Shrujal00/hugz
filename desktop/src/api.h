#pragma once

#include <QHash>
#include <QJSValue>
#include <QNetworkAccessManager>
#include <QObject>
#include <QPointer>

class QJSEngine;
class QNetworkReply;
class Session;

class Api : public QObject {
    Q_OBJECT
    Q_PROPERTY(QString baseUrl READ baseUrl CONSTANT)

public:
    Api(const QString &baseUrl, Session *session, QObject *parent = nullptr);

    void setEngine(QJSEngine *engine) { m_engine = engine; }
    QString baseUrl() const { return m_base; }

    Q_INVOKABLE void call(const QString &method, const QString &path, const QVariant &body, const QJSValue &callback);
    Q_INVOKABLE int stream(const QString &path, const QVariant &body, const QJSValue &onEvent, const QJSValue &onDone);
    Q_INVOKABLE void abort(int id);
    Q_INVOKABLE QString logoUrl(const QString &provider) const;

    static QList<QByteArray> takeEvents(QByteArray &buffer);

private:
    QNetworkRequest build(const QString &path) const;
    void invoke(QJSValue callback, const QJSValueList &args);

    QString m_base;
    Session *m_session;
    QNetworkAccessManager m_net;
    QJSEngine *m_engine = nullptr;
    QHash<int, QPointer<QNetworkReply>> m_streams;
    int m_nextId = 1;
};
