#include "theme.h"

#include <QJsonDocument>
#include <QJsonObject>
#include <QStandardPaths>

Theme::Theme(QObject *parent, const QString &hyprctl) : QObject(parent) {
    m_hyprctl = !hyprctl.isEmpty() ? hyprctl
              : !qEnvironmentVariableIsEmpty("HYPRLAND_INSTANCE_SIGNATURE") ? QStandardPaths::findExecutable("hyprctl")
                                                                             : QString();
    m_timeout.setSingleShot(true);
    m_timeout.setInterval(500);
    connect(&m_timeout, &QTimer::timeout, &m_process, &QProcess::kill);
    connect(&m_process, &QProcess::errorOccurred, this, [this] { m_timeout.stop(); });
    connect(&m_process, &QProcess::finished, this, [this](int code, QProcess::ExitStatus status) {
        m_timeout.stop();
        const auto value = QJsonDocument::fromJson(m_process.readAllStandardOutput()).object().value("int");
        if (code != 0 || status != QProcess::NormalExit || !value.isDouble() || value.toInt(-1) < 0)
            return;
        if (value.toInt() != m_radius) {
            m_radius = value.toInt();
            emit changed();
        }
    });
    m_poll.setInterval(2000);
    connect(&m_poll, &QTimer::timeout, this, &Theme::refresh);
    if (!m_hyprctl.isEmpty()) {
        m_poll.start();
        refresh();
    }
}

Theme::~Theme() {
    if (m_process.state() != QProcess::NotRunning) {
        m_process.kill();
        m_process.waitForFinished(1000);
    }
}

void Theme::refresh() {
    if (m_hyprctl.isEmpty() || m_process.state() != QProcess::NotRunning)
        return;
    m_process.start(m_hyprctl, {"-j", "getoption", "decoration:rounding"});
    m_timeout.start();
}
