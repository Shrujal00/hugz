#include <QDesktopServices>
#include <QElapsedTimer>
#include <QRegularExpression>
#include <QSignalSpy>
#include <QTcpSocket>
#include <QTest>
#include <QUrlQuery>

#include <QSettings>
#include <QTemporaryDir>
#include <QFile>

#include "api.h"
#include "localfiles.h"
#include "openrouter.h"

class UrlCatcher : public QObject {
    Q_OBJECT
public:
    QUrl last;
public slots:
    void open(const QUrl &url) { last = url; }
};

class HugzTests : public QObject {
    Q_OBJECT

private:
    UrlCatcher catcher;

    QByteArray callback(quint16 port, const QByteArray &target) {
        QTcpSocket socket;
        socket.connectToHost(QHostAddress::LocalHost, port);
        if (!socket.waitForConnected(2000))
            return {};
        socket.write("GET " + target + " HTTP/1.1\r\nHost: localhost\r\n\r\n");
        socket.flush();
        QByteArray reply;
        QElapsedTimer timer;
        timer.start();
        while (timer.elapsed() < 3000 && socket.state() != QAbstractSocket::UnconnectedState) {
            QTest::qWait(20);
            reply += socket.readAll();
        }
        return reply + socket.readAll();
    }

private slots:
    void initTestCase() { QDesktopServices::setUrlHandler("https", &catcher, "open"); }
    void cleanupTestCase() { QDesktopServices::unsetUrlHandler("https"); }

    void pkceMatchesOpenSsl() {
        QCOMPARE(OpenRouterConnect::challengeFor("dBjftJeZ4CVP-mJ92K9qkd2rPr8V2HRWh-y5i1xqDPY"), QString("kK-JAOxkI1oAuGKNRKVbyA4IokR2E3tIFx54R9F-Z48"));
    }

    void tokensAreUrlSafe() {
        const QString t = OpenRouterConnect::randomToken(48);
        QCOMPARE(t.size(), 64);
        QVERIFY(QRegularExpression("^[A-Za-z0-9_-]+$").match(t).hasMatch());
        QVERIFY(t != OpenRouterConnect::randomToken(48));
    }

    void authUrlHasEverything() {
        const QUrlQuery q(QUrl(OpenRouterConnect::authUrl(4567, "abc", "xyz")));
        QCOMPARE(q.queryItemValue("callback_url", QUrl::FullyDecoded), QString("http://localhost:4567/callback"));
        QCOMPARE(q.queryItemValue("code_challenge"), QString("abc"));
        QCOMPARE(q.queryItemValue("code_challenge_method"), QString("S256"));
        QCOMPARE(q.queryItemValue("state"), QString("xyz"));
    }

    void browserRoundTrip() {
        OpenRouterConnect c;
        QSignalSpy got(&c, &OpenRouterConnect::codeReceived);
        c.start();
        QVERIFY(c.busy());
        const QUrlQuery q(catcher.last);
        const quint16 port = QUrl(q.queryItemValue("callback_url", QUrl::FullyDecoded)).port();
        QVERIFY(port > 0);

        const QByteArray wrong = callback(port, "/callback?code=abc123&state=not-it");
        QVERIFY(wrong.startsWith("HTTP/1.1 400"));
        QCOMPARE(got.count(), 0);
        QVERIFY(c.busy());

        QVERIFY(callback(port, "/elsewhere").startsWith("HTTP/1.1 404"));

        const QByteArray ok = callback(port, "/callback?code=abc123&state=" + q.queryItemValue("state").toLatin1());
        QVERIFY(ok.startsWith("HTTP/1.1 200"));
        QVERIFY(ok.contains("You're connected"));
        QTRY_COMPARE(got.count(), 1);
        QCOMPARE(got.at(0).at(0).toString(), QString("abc123"));
        QCOMPARE(OpenRouterConnect::challengeFor(got.at(0).at(1).toString()), q.queryItemValue("code_challenge"));
        QVERIFY(!c.busy());

        QTcpSocket late;
        late.connectToHost(QHostAddress::LocalHost, port);
        QVERIFY(!late.waitForConnected(500));
    }

    void cancelStopsListening() {
        OpenRouterConnect c;
        c.start();
        const quint16 port = QUrl(QUrlQuery(catcher.last).queryItemValue("callback_url", QUrl::FullyDecoded)).port();
        c.cancel();
        QVERIFY(!c.busy());
        QTest::qWait(50);
        QTcpSocket s;
        s.connectToHost(QHostAddress::LocalHost, port);
        QVERIFY(!s.waitForConnected(500));
    }

    void localFilesStayInsideSharedFolders() {
        QCoreApplication::setOrganizationName("hugz-tests");
        QTemporaryDir shared, outside;
        QSettings().remove("files");
        QSettings().setValue("files/folders", QStringList{shared.path()});
        LocalFiles files;
        QCOMPARE(files.folders().size(), 1);

        QVariantMap w = files.run("filesWrite", {{"path", "notes/todo.md"}, {"content", "buy milk\npay rent"}});
        QVERIFY2(!w.contains("error"), qPrintable(w.value("error").toString()));
        QVERIFY(w.value("created").toBool());

        QVariantMap r = files.run("filesRead", {{"path", "notes/todo.md"}});
        QCOMPARE(r.value("text").toString(), QString("buy milk\npay rent"));

        QVariantMap l = files.run("filesList", {{"path", "notes"}});
        QCOMPARE(l.value("entries").toList().size(), 1);

        QVariantMap hit = files.run("filesSearch", {{"query", "RENT"}});
        QCOMPARE(hit.value("hits").toList().size(), 1);
        QCOMPARE(hit.value("hits").toList().first().toMap().value("match").toString(), QString("text"));

        QVERIFY(files.run("filesRead", {{"path", "../../etc/passwd"}}).contains("error"));
        QVERIFY(files.run("filesRead", {{"path", outside.filePath("x")}}).contains("error"));
        QVERIFY(files.run("filesWrite", {{"path", outside.filePath("evil.txt")}, {"content", "x"}}).contains("error"));
        QVERIFY(!QFile::exists(outside.filePath("evil.txt")));
#ifndef Q_OS_WIN
        QVERIFY(QFile::link(outside.path(), shared.filePath("sneaky")));
        QVERIFY(files.run("filesWrite", {{"path", "sneaky/evil.txt"}, {"content", "x"}}).contains("error"));
        QVERIFY(!QFile::exists(outside.filePath("evil.txt")));
#endif
        QVERIFY(files.run("filesDelete", {{"path", shared.path()}}).contains("error"));

        QVariantMap mv = files.run("filesRename", {{"from", "notes/todo.md"}, {"to", "done/todo.md"}});
        QVERIFY2(!mv.contains("error"), qPrintable(mv.value("error").toString()));
        QVERIFY(QFile::exists(shared.filePath("done/todo.md")));

        QVERIFY(!files.trustedFor({{"path", "done/todo.md"}}));
        files.setTrusted(files.folders().first(), true);
        QVERIFY(files.trustedFor({{"path", "done/todo.md"}}));
        QVERIFY(!files.trustedFor({{"path", outside.filePath("y")}}));

        QVERIFY(!files.addFolder(QDir::homePath()).isEmpty());
        QVERIFY(files.addFolder(outside.path()).isEmpty());
        QCOMPARE(files.folders().size(), 2);
        files.removeFolder(files.folders().last());
        QCOMPARE(files.folders().size(), 1);
        QSettings().remove("files");
    }

    void streamEventsSplit() {
        QByteArray buf = "data: {\"a\":1}\n\ndata: {\"b\":2}\r\n\r\ndata: [DONE]\n\ndata: {\"c\"";
        const auto events = Api::takeEvents(buf);
        QCOMPARE(events.size(), 2);
        QCOMPARE(events.at(0), QByteArray("{\"a\":1}"));
        QCOMPARE(events.at(1), QByteArray("{\"b\":2}"));
        QCOMPARE(buf, QByteArray("data: {\"c\""));
        buf += ":3}\n\n";
        QCOMPARE(Api::takeEvents(buf).value(0), QByteArray("{\"c\":3}"));
    }
};

QTEST_MAIN(HugzTests)
#include "hugz_tests.moc"
