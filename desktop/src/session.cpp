#include "session.h"

#include <QJsonDocument>
#include <QNetworkReply>
#include <QSettings>

Session::Session(const QString &supabaseUrl, const QString &publishableKey, QObject *parent)
    : QObject(parent), m_url(supabaseUrl), m_key(publishableKey) {
    m_refresh.setSingleShot(true);
    connect(&m_refresh, &QTimer::timeout, this, [this] {
        if (!m_refreshToken.isEmpty())
            request("/auth/v1/token?grant_type=refresh_token", {{"refresh_token", m_refreshToken}}, false);
    });
}

void Session::restore() {
    m_refreshToken = QSettings().value("session/refreshToken").toString();
    if (m_refreshToken.isEmpty() || !configured()) {
        m_ready = true;
        emit changed();
        return;
    }
    request("/auth/v1/token?grant_type=refresh_token", {{"refresh_token", m_refreshToken}}, false);
}

void Session::signIn(const QString &email, const QString &password) {
    request("/auth/v1/token?grant_type=password", {{"email", email.trimmed()}, {"password", password}}, true);
}

void Session::signUp(const QString &name, const QString &email, const QString &password) {
    request("/auth/v1/signup",
            {{"email", email.trimmed()}, {"password", password}, {"data", QJsonObject{{"name", name.trimmed()}}}},
            true);
}

void Session::signOut() {
    if (!m_accessToken.isEmpty() && configured()) {
        QNetworkRequest req(QUrl(m_url + "/auth/v1/logout"));
        req.setRawHeader("apikey", m_key.toUtf8());
        req.setRawHeader("Authorization", "Bearer " + m_accessToken.toUtf8());
        auto *reply = m_net.post(req, QByteArray());
        connect(reply, &QNetworkReply::finished, reply, &QObject::deleteLater);
    }
    forget();
}

void Session::clearMessages() {
    m_error.clear();
    m_notice.clear();
    emit changed();
}

void Session::setBusy(bool busy) {
    m_busy = busy;
    emit changed();
}

void Session::request(const QString &path, const QJsonObject &body, bool interactive) {
    if (!configured()) {
        m_error = tr("Sign-in isn't available in this build.");
        m_ready = true;
        emit changed();
        return;
    }
    if (interactive) {
        m_error.clear();
        m_notice.clear();
        setBusy(true);
    }
    QNetworkRequest req(QUrl(m_url + path));
    req.setRawHeader("apikey", m_key.toUtf8());
    req.setHeader(QNetworkRequest::ContentTypeHeader, "application/json");
    auto *reply = m_net.post(req, QJsonDocument(body).toJson(QJsonDocument::Compact));
    connect(reply, &QNetworkReply::finished, this, [this, reply, interactive, path] {
        reply->deleteLater();
        const int status = reply->attribute(QNetworkRequest::HttpStatusCodeAttribute).toInt();
        const auto json = QJsonDocument::fromJson(reply->readAll()).object();
        if (interactive)
            m_busy = false;
        if (status >= 200 && status < 300 && json.contains("access_token")) {
            adopt(json);
        } else if (status >= 200 && status < 300 && path.startsWith("/auth/v1/signup")) {
            m_notice = tr("Check your inbox and tap the link to finish signing up.");
        } else if (interactive) {
            m_error = friendlyError(json, status);
        } else if (status == 400 || status == 401 || status == 403) {
            forget();
        }
        m_ready = true;
        emit changed();
    });
}

void Session::adopt(const QJsonObject &session) {
    const bool wasSignedIn = signedIn();
    m_accessToken = session.value("access_token").toString();
    m_refreshToken = session.value("refresh_token").toString();
    const auto user = session.value("user").toObject();
    m_email = user.value("email").toString();
    m_name = user.value("user_metadata").toObject().value("name").toString();
    QSettings().setValue("session/refreshToken", m_refreshToken);
    const int expiresIn = session.value("expires_in").toInt(3600);
    m_refresh.start(qMax(30, expiresIn - 120) * 1000);
    if (!wasSignedIn)
        emit signedInNow();
}

void Session::forget() {
    m_refresh.stop();
    m_accessToken.clear();
    m_refreshToken.clear();
    m_email.clear();
    m_name.clear();
    QSettings().remove("session/refreshToken");
    emit changed();
}

QString Session::friendlyError(const QJsonObject &body, int status) {
    const QString code = body.value("error_code").toString(body.value("code").toVariant().toString());
    if (code == "invalid_credentials" || body.value("error").toString() == "invalid_grant")
        return tr("That email and password don't match. Try again.");
    if (code == "email_not_confirmed")
        return tr("Confirm your email first. The link is in your inbox.");
    if (code == "user_already_exists" || code == "email_exists")
        return tr("There's already an account with this email. Log in instead.");
    if (code == "weak_password")
        return tr("Pick a stronger password: at least 8 characters.");
    if (code.startsWith("over_") || status == 429)
        return tr("Too many tries. Wait a minute, then try again.");
    if (status == 0)
        return tr("Can't reach Hugz. Check your connection.");
    const QString message = body.value("msg").toString(body.value("error_description").toString());
    return message.isEmpty() ? tr("Something went wrong. Try again.") : message;
}
