#pragma once

#include <QObject>
#include <QStringList>
#include <QVariantMap>

class LocalFiles : public QObject {
    Q_OBJECT
    Q_PROPERTY(QStringList folders READ folders NOTIFY foldersChanged)
    Q_PROPERTY(QStringList trusted READ trusted NOTIFY foldersChanged)

public:
    explicit LocalFiles(QObject *parent = nullptr);

    QStringList folders() const { return m_folders; }
    QStringList trusted() const { return m_trusted; }

    Q_INVOKABLE QString addFolder(const QString &pathOrUrl);
    Q_INVOKABLE void removeFolder(const QString &path);
    Q_INVOKABLE void setTrusted(const QString &folder, bool on);
    Q_INVOKABLE bool trustedFor(const QVariantMap &args) const;
    Q_INVOKABLE QVariantMap run(const QString &tool, const QVariantMap &args);
    Q_INVOKABLE QString pretty(const QString &path) const;

    QString resolve(const QString &path, bool mustExist, QString *error) const;
    void setFolders(const QStringList &folders);

signals:
    void foldersChanged();

private:
    QString folderOf(const QString &absolute) const;
    void save();
    QVariantMap list(const QVariantMap &args);
    QVariantMap read(const QVariantMap &args);
    QVariantMap search(const QVariantMap &args);
    QVariantMap write(const QVariantMap &args);
    QVariantMap rename(const QVariantMap &args);
    QVariantMap remove(const QVariantMap &args);

    QStringList m_folders;
    QStringList m_trusted;
};
