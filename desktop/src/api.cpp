#include "api.h"

#include <QJSEngine>
#include <QJsonDocument>
#include <QNetworkReply>

#include "session.h"

Api::Api(const QString &baseUrl, Session *session, QObject *parent)
    : QObject(parent), m_base(baseUrl.endsWith('/') ? baseUrl.chopped(1) : baseUrl), m_session(session) {}

QNetworkRequest Api::build(const QString &path) const {
    QNetworkRequest req(QUrl(m_base + path));
    req.setHeader(QNetworkRequest::ContentTypeHeader, "application/json");
    if (!m_session->accessToken().isEmpty())
        req.setRawHeader("Authorization", "Bearer " + m_session->accessToken().toUtf8());
    return req;
}

void Api::invoke(QJSValue callback, const QJSValueList &args) {
    if (callback.isCallable())
        callback.call(args);
}

void Api::call(const QString &method, const QString &path, const QVariant &body, const QJSValue &callback) {
    const QByteArray payload = body.isValid() && !body.isNull() ? QJsonDocument::fromVariant(body).toJson(QJsonDocument::Compact) : QByteArray();
    auto *reply = m_net.sendCustomRequest(build(path), method.toUtf8(), payload);
    connect(reply, &QNetworkReply::finished, this, [this, reply, callback] {
        reply->deleteLater();
        const int status = reply->attribute(QNetworkRequest::HttpStatusCodeAttribute).toInt();
        const QVariant data = QJsonDocument::fromJson(reply->readAll()).toVariant();
        if (!m_engine)
            return;
        invoke(callback, {QJSValue(status), m_engine->toScriptValue(data)});
    });
}

QList<QByteArray> Api::takeEvents(QByteArray &buffer) {
    QList<QByteArray> events;
    buffer.replace("\r\n", "\n");
    qsizetype end;
    while ((end = buffer.indexOf("\n\n")) >= 0) {
        const QByteArray block = buffer.left(end);
        buffer.remove(0, end + 2);
        for (const QByteArray &line : block.split('\n')) {
            if (line.startsWith("data: ")) {
                const QByteArray data = line.mid(6).trimmed();
                if (!data.isEmpty() && data != "[DONE]")
                    events.append(data);
            }
        }
    }
    return events;
}

int Api::stream(const QString &path, const QVariant &body, const QJSValue &onEvent, const QJSValue &onDone) {
    const int id = m_nextId++;
    QNetworkRequest req = build(path);
    req.setRawHeader("Accept", "text/event-stream");
    req.setTransferTimeout(0);
    auto *reply = m_net.post(req, QJsonDocument::fromVariant(body).toJson(QJsonDocument::Compact));
    m_streams.insert(id, reply);
    auto buffer = std::make_shared<QByteArray>();

    connect(reply, &QNetworkReply::readyRead, this, [this, reply, buffer, onEvent] {
        const int status = reply->attribute(QNetworkRequest::HttpStatusCodeAttribute).toInt();
        if (status >= 400)
            return;
        buffer->append(reply->readAll());
        for (const QByteArray &event : takeEvents(*buffer)) {
            const auto doc = QJsonDocument::fromJson(event);
            if (!doc.isNull() && m_engine)
                invoke(onEvent, {m_engine->toScriptValue(doc.toVariant())});
        }
    });
    connect(reply, &QNetworkReply::finished, this, [this, id, reply, onDone] {
        reply->deleteLater();
        m_streams.remove(id);
        const int status = reply->attribute(QNetworkRequest::HttpStatusCodeAttribute).toInt();
        QString error;
        if (status >= 400) {
            const auto json = QJsonDocument::fromJson(reply->readAll()).object();
            error = json.value("error").toString(tr("Something went wrong. Try again."));
        } else if (reply->error() == QNetworkReply::OperationCanceledError) {
            error = QString();
        } else if (reply->error() != QNetworkReply::NoError) {
            error = tr("Can't reach Hugz. Check your connection.");
        }
        if (m_engine)
            invoke(onDone, {QJSValue(error)});
    });
    return id;
}

void Api::abort(int id) {
    if (auto reply = m_streams.value(id))
        reply->abort();
}

QString Api::logoUrl(const QString &provider) const {
    return QStringLiteral("qrc:/logos/%1.svg").arg(provider);
}
