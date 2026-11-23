#pragma once

#include <QObject>
#include <QProcess>
#include <QTimer>

class Theme : public QObject {
    Q_OBJECT
    Q_PROPERTY(int radius READ radius NOTIFY changed)

public:
    explicit Theme(QObject *parent = nullptr, const QString &hyprctl = {});
    ~Theme() override;

    int radius() const { return m_radius; }

signals:
    void changed();

private:
    void refresh();

    QString m_hyprctl;
    int m_radius = 0;
    QProcess m_process;
    QTimer m_poll;
    QTimer m_timeout;
};
