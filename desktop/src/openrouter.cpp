#include "openrouter.h"

#include <QCryptographicHash>
#include <QDesktopServices>
#include <QRandomGenerator>
#include <QTcpServer>
#include <QTcpSocket>
#include <QUrl>
#include <QUrlQuery>

static const char *DONE_PAGE =
    "<!doctype html><html><head><meta charset=\"utf-8\"><title>Hugz</title><style>html,body{height:100%;margin:0;background:#000;color:#f6f5f8;"
    "font:16px/1.5 system-ui,sans-serif;display:grid;place-items:center;text-align:center}h1{font-size:30px;margin:18px 0 6px;letter-spacing:-.02em}"
    "p{color:#9b9aa5;margin:0}</style></head><body><div><svg width=\"88\" height=\"88\" viewBox=\"0 0 100 100\"><circle cx=\"50\" cy=\"50\" r=\"40\" fill=\"#f6f5f8\"/>"
    "<rect x=\"31\" y=\"44\" width=\"9\" height=\"7\" rx=\"3.5\" fill=\"#0a0a0a\"/><rect x=\"60\" y=\"44\" width=\"9\" height=\"7\" rx=\"3.5\" fill=\"#0a0a0a\"/></svg>"
    "<h1>%1</h1><p>%2</p></div></body></html>";

OpenRouterConnect::OpenRouterConnect(QObject *parent) : QObject(parent) {
    m_timeout.setSingleShot(true);
    m_timeout.setInterval(5 * 60 * 1000);
    connect(&m_timeout, &QTimer::timeout, this, [this] {
        stop();
        emit failed(tr("The OpenRouter sign-in took too long. Try again."));
    });
}

QString OpenRouterConnect::randomToken(int bytes) {
    QByteArray raw(bytes, Qt::Uninitialized);
    for (int i = 0; i < bytes; ++i)
        raw[i] = char(QRandomGenerator::system()->bounded(256));
    return QString::fromLatin1(raw.toBase64(QByteArray::Base64UrlEncoding | QByteArray::OmitTrailingEquals));
}

QString OpenRouterConnect::challengeFor(const QString &verifier) {
    const QByteArray hash = QCryptographicHash::hash(verifier.toLatin1(), QCryptographicHash::Sha256);
    return QString::fromLatin1(hash.toBase64(QByteArray::Base64UrlEncoding | QByteArray::OmitTrailingEquals));
}

QString OpenRouterConnect::authUrl(int port, const QString &challenge, const QString &state) {
    QUrl url("https://openrouter.ai/auth");
    QUrlQuery query;
    query.addQueryItem("callback_url", QString("http://localhost:%1/callback").arg(port));
    query.addQueryItem("code_challenge", challenge);
    query.addQueryItem("code_challenge_method", "S256");
    query.addQueryItem("key_label", "Hugz");
    query.addQueryItem("state", state);
    url.setQuery(query);
    return url.toString(QUrl::FullyEncoded);
}

void OpenRouterConnect::start() {
    stop();
    auto *v4 = new QTcpServer(this);
    if (!v4->listen(QHostAddress::LocalHost, 0)) {
        delete v4;
        emit failed(tr("Hugz couldn't open a sign-in window on this computer."));
        return;
    }
    const quint16 port = v4->serverPort();
    m_servers.append(v4);
    auto *v6 = new QTcpServer(this);
    if (v6->listen(QHostAddress::LocalHostIPv6, port))
        m_servers.append(v6);
    else
        delete v6;
    for (const auto &server : std::as_const(m_servers))
        connect(server, &QTcpServer::newConnection, this, [this, server] {
            while (server && server->hasPendingConnections())
                handle(server->nextPendingConnection());
        });

    m_verifier = randomToken(48);
    m_state = randomToken(16);
    m_timeout.start();
    setBusy(true);
    if (!QDesktopServices::openUrl(QUrl(authUrl(port, challengeFor(m_verifier), m_state)))) {
        stop();
        emit failed(tr("Hugz couldn't open your browser."));
    }
}

void OpenRouterConnect::handle(QTcpSocket *socket) {
    socket->setParent(this);
    connect(socket, &QTcpSocket::disconnected, socket, &QObject::deleteLater);
    connect(socket, &QTcpSocket::readyRead, this, [this, socket] {
        if (!socket->canReadLine())
            return;
        const QList<QByteArray> parts = socket->readLine().split(' ');
        const QUrl target(QString::fromLatin1(parts.value(1)));
        auto reply = [socket](const QByteArray &status, const QString &title, const QString &line) {
            const QByteArray body = QString::fromUtf8(DONE_PAGE).arg(title, line).toUtf8();
            socket->write("HTTP/1.1 " + status + "\r\nContent-Type: text/html; charset=utf-8\r\nContent-Length: " + QByteArray::number(body.size()) +
                          "\r\nConnection: close\r\n\r\n" + body);
            socket->disconnectFromHost();
        };
        if (target.path() != "/callback") {
            reply("404 Not Found", tr("Not here"), QString());
            return;
        }
        const QUrlQuery query(target);
        const QString code = query.queryItemValue("code");
        if (!m_busy || code.isEmpty() || query.queryItemValue("state") != m_state) {
            reply("400 Bad Request", tr("That didn't work"), tr("Go back to Hugz and try connecting again."));
            return;
        }
        reply("200 OK", tr("You're connected"), tr("You can close this tab and go back to Hugz."));
        const QString verifier = m_verifier;
        stop();
        emit codeReceived(code, verifier);
    });
}

void OpenRouterConnect::cancel() {
    stop();
}

void OpenRouterConnect::stop() {
    m_timeout.stop();
    for (const auto &server : std::as_const(m_servers))
        if (server) {
            server->close();
            server->deleteLater();
        }
    m_servers.clear();
    m_state.clear();
    setBusy(false);
}

void OpenRouterConnect::setBusy(bool busy) {
    if (m_busy == busy)
        return;
    m_busy = busy;
    emit busyChanged();
}
