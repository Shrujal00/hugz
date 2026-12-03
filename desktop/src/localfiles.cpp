#include "localfiles.h"

#include <QDateTime>
#include <QDir>
#include <QDirIterator>
#include <QFile>
#include <QFileInfo>
#include <QSettings>
#include <QStandardPaths>
#include <QUrl>

static const qint64 kMaxRead = 200 * 1024;
static const int kMaxList = 300;
static const int kMaxHits = 50;
static const int kMaxWalk = 5000;

static QVariantMap fail(const QString &message) { return {{"error", message}}; }

static bool looksText(const QByteArray &head) {
    if (head.contains('\0'))
        return false;
    int odd = 0;
    for (char c : head)
        if (static_cast<unsigned char>(c) < 9)
            ++odd;
    return odd < head.size() / 50 + 1;
}

LocalFiles::LocalFiles(QObject *parent) : QObject(parent) {
    QSettings s;
    s.beginGroup("files");
    if (!s.contains("folders")) {
        const QString home = QDir::home().filePath("Hugz");
        QDir().mkpath(home);
        m_folders = {QFileInfo(home).canonicalFilePath()};
        s.setValue("folders", m_folders);
    } else {
        for (const QString &f : s.value("folders").toStringList()) {
            const QString c = QFileInfo(f).canonicalFilePath();
            const QString use = c.isEmpty() ? QDir::cleanPath(f) : c;
            if (!m_folders.contains(use))
                m_folders << use;
        }
    }
    for (const QString &f : s.value("trusted").toStringList()) {
        const QString c = QFileInfo(f).canonicalFilePath();
        m_trusted << (c.isEmpty() ? QDir::cleanPath(f) : c);
    }
}

void LocalFiles::setFolders(const QStringList &folders) {
    m_folders.clear();
    for (const QString &f : folders) {
        const QString c = QFileInfo(f).canonicalFilePath();
        if (!c.isEmpty() && !m_folders.contains(c))
            m_folders << c;
    }
    m_trusted.clear();
    save();
}

void LocalFiles::save() {
    QSettings s;
    s.beginGroup("files");
    s.setValue("folders", m_folders);
    s.setValue("trusted", m_trusted);
    emit foldersChanged();
}

QString LocalFiles::addFolder(const QString &pathOrUrl) {
    const QUrl url(pathOrUrl);
    const QString raw = url.isLocalFile() ? url.toLocalFile() : pathOrUrl;
    const QString c = QFileInfo(raw).canonicalFilePath();
    if (c.isEmpty() || !QFileInfo(c).isDir())
        return tr("That folder doesn't exist.");
    if (c == QDir::rootPath() || c == QDir::homePath())
        return tr("Pick a smaller folder than your whole home or disk.");
    if (!m_folders.contains(c)) {
        m_folders << c;
        save();
    }
    return {};
}

void LocalFiles::removeFolder(const QString &path) {
    m_folders.removeAll(path);
    m_trusted.removeAll(path);
    save();
}

void LocalFiles::setTrusted(const QString &folder, bool on) {
    m_trusted.removeAll(folder);
    if (on && m_folders.contains(folder))
        m_trusted << folder;
    save();
}

QString LocalFiles::pretty(const QString &path) const {
    const QString home = QDir::homePath();
    return path.startsWith(home + "/") ? "~" + path.mid(home.size()) : path;
}

QString LocalFiles::folderOf(const QString &absolute) const {
    for (const QString &f : m_folders)
        if (absolute == f || absolute.startsWith(f + "/"))
            return f;
    return {};
}

QString LocalFiles::resolve(const QString &path, bool mustExist, QString *error) const {
    if (m_folders.isEmpty()) {
        *error = tr("No folders are shared with Hugz. Add one in the Hugz app.");
        return {};
    }
    QString p = path.trimmed();
    if (p.startsWith("~/"))
        p = QDir::homePath() + p.mid(1);
    if (QDir::isRelativePath(p))
        p = QDir(m_folders.first()).filePath(p);
    p = QDir::cleanPath(p);

    QFileInfo info(p);
    QString canonical;
    if (info.exists()) {
        canonical = info.canonicalFilePath();
    } else if (mustExist) {
        *error = tr("%1 doesn't exist.").arg(pretty(p));
        return {};
    } else {
        QString parent = info.absolutePath();
        QStringList rest = {info.fileName()};
        while (!QFileInfo::exists(parent) && parent != QDir::rootPath()) {
            rest.prepend(QFileInfo(parent).fileName());
            parent = QFileInfo(parent).absolutePath();
        }
        const QString base = QFileInfo(parent).canonicalFilePath();
        canonical = QDir::cleanPath(base + "/" + rest.join("/"));
    }
    if (folderOf(canonical).isEmpty()) {
        *error = tr("%1 is outside the folders you shared with Hugz.").arg(pretty(p));
        return {};
    }
    return canonical;
}

bool LocalFiles::trustedFor(const QVariantMap &args) const {
    QString error;
    for (const char *key : {"path", "from", "to"}) {
        if (!args.contains(key))
            continue;
        const QString p = resolve(args.value(key).toString(), false, &error);
        if (p.isEmpty() || !m_trusted.contains(folderOf(p)))
            return false;
    }
    return true;
}

QVariantMap LocalFiles::run(const QString &tool, const QVariantMap &args) {
    if (tool == "filesList") return list(args);
    if (tool == "filesRead") return read(args);
    if (tool == "filesSearch") return search(args);
    if (tool == "filesWrite") return write(args);
    if (tool == "filesRename") return rename(args);
    if (tool == "filesDelete") return remove(args);
    return fail(tr("Unknown file action."));
}

QVariantMap LocalFiles::list(const QVariantMap &args) {
    if (!args.contains("path") || args.value("path").toString().isEmpty()) {
        QVariantList roots;
        for (const QString &f : m_folders)
            roots << QVariantMap{{"path", f}, {"name", pretty(f)}, {"kind", "folder"}};
        return {{"folders", roots}};
    }
    QString error;
    const QString p = resolve(args.value("path").toString(), true, &error);
    if (p.isEmpty())
        return fail(error);
    if (!QFileInfo(p).isDir())
        return fail(tr("%1 is a file, not a folder.").arg(pretty(p)));
    QVariantList entries;
    const auto infos = QDir(p).entryInfoList(QDir::AllEntries | QDir::NoDotAndDotDot, QDir::DirsFirst | QDir::Name | QDir::IgnoreCase);
    for (const QFileInfo &i : infos) {
        if (entries.size() >= kMaxList)
            break;
        entries << QVariantMap{{"name", i.fileName()}, {"kind", i.isDir() ? "folder" : "file"}, {"size", i.isDir() ? QVariant() : QVariant(i.size())}, {"modified", i.lastModified().toString(Qt::ISODate)}};
    }
    return {{"path", p}, {"entries", entries}, {"more", infos.size() > kMaxList}};
}

QVariantMap LocalFiles::read(const QVariantMap &args) {
    QString error;
    const QString p = resolve(args.value("path").toString(), true, &error);
    if (p.isEmpty())
        return fail(error);
    QFile f(p);
    if (QFileInfo(p).isDir())
        return fail(tr("%1 is a folder. Use filesList.").arg(pretty(p)));
    if (!f.open(QIODevice::ReadOnly))
        return fail(tr("Couldn't open %1.").arg(pretty(p)));
    const QByteArray data = f.read(kMaxRead);
    if (!looksText(data.left(4096)))
        return {{"path", p}, {"binary", true}, {"size", f.size()}, {"note", tr("This isn't a text file, so Hugz can't read it here.")}};
    return {{"path", p}, {"text", QString::fromUtf8(data)}, {"size", f.size()}, {"cut", f.size() > kMaxRead}};
}

QVariantMap LocalFiles::search(const QVariantMap &args) {
    const QString q = args.value("query").toString().trimmed();
    if (q.isEmpty())
        return fail(tr("Say what to look for."));
    QStringList roots = m_folders;
    if (args.contains("path") && !args.value("path").toString().isEmpty()) {
        QString error;
        const QString p = resolve(args.value("path").toString(), true, &error);
        if (p.isEmpty())
            return fail(error);
        roots = {p};
    }
    QVariantList hits;
    int walked = 0;
    for (const QString &root : roots) {
        QDirIterator it(root, QDir::Files | QDir::NoDotAndDotDot, QDirIterator::Subdirectories);
        while (it.hasNext() && hits.size() < kMaxHits && walked < kMaxWalk) {
            const QString file = it.next();
            ++walked;
            const QFileInfo info(file);
            if (info.fileName().contains(q, Qt::CaseInsensitive)) {
                hits << QVariantMap{{"path", file}, {"match", "name"}};
                continue;
            }
            if (info.size() > 1024 * 1024)
                continue;
            QFile f(file);
            if (!f.open(QIODevice::ReadOnly))
                continue;
            const QByteArray data = f.readAll();
            if (!looksText(data.left(4096)))
                continue;
            const QString text = QString::fromUtf8(data);
            const int at = text.indexOf(q, 0, Qt::CaseInsensitive);
            if (at >= 0) {
                const int start = qMax(0, at - 60);
                hits << QVariantMap{{"path", file}, {"match", "text"}, {"snippet", text.mid(start, 160).simplified()}};
            }
        }
    }
    return {{"query", q}, {"hits", hits}, {"more", hits.size() >= kMaxHits || walked >= kMaxWalk}};
}

QVariantMap LocalFiles::write(const QVariantMap &args) {
    QString error;
    const QString p = resolve(args.value("path").toString(), false, &error);
    if (p.isEmpty())
        return fail(error);
    if (QFileInfo(p).isDir())
        return fail(tr("%1 is a folder.").arg(pretty(p)));
    const bool existed = QFileInfo::exists(p);
    QDir().mkpath(QFileInfo(p).absolutePath());
    QFile f(p);
    if (!f.open(QIODevice::WriteOnly | QIODevice::Truncate))
        return fail(tr("Couldn't write %1.").arg(pretty(p)));
    const QByteArray data = args.value("content").toString().toUtf8();
    f.write(data);
    return {{"path", p}, {"written", data.size()}, {"created", !existed}};
}

QVariantMap LocalFiles::rename(const QVariantMap &args) {
    QString error;
    const QString from = resolve(args.value("from").toString(), true, &error);
    if (from.isEmpty())
        return fail(error);
    const QString to = resolve(args.value("to").toString(), false, &error);
    if (to.isEmpty())
        return fail(error);
    if (QFileInfo::exists(to))
        return fail(tr("%1 already exists.").arg(pretty(to)));
    QDir().mkpath(QFileInfo(to).absolutePath());
    if (!QFile::rename(from, to))
        return fail(tr("Couldn't rename %1.").arg(pretty(from)));
    return {{"from", from}, {"to", to}};
}

QVariantMap LocalFiles::remove(const QVariantMap &args) {
    QString error;
    const QString p = resolve(args.value("path").toString(), true, &error);
    if (p.isEmpty())
        return fail(error);
    if (m_folders.contains(p))
        return fail(tr("Hugz won't remove a whole shared folder."));
    QFile f(p);
    if (!f.moveToTrash())
        return fail(tr("Couldn't move %1 to the trash.").arg(pretty(p)));
    return {{"path", p}, {"trashed", true}};
}
