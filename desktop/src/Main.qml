import QtQuick
import QtQuick.Controls.Basic
import "Palette.js" as P

ApplicationWindow {
    id: win

    width: 1200
    height: 800
    minimumWidth: 900
    minimumHeight: 600
    visible: true
    title: "Hugz"
    color: glass ? "transparent" : P.bg

    property real pointerX: 0
    property real pointerY: 0
    property bool pointerActive: false
    property bool splashDone: false

    Item {
        anchors.fill: parent
        HoverHandler {
            onPointChanged: {
                win.pointerX = point.position.x
                win.pointerY = point.position.y
            }
            onHoveredChanged: win.pointerActive = hovered
        }

        Loader {
            id: screen
            anchors.fill: parent
            active: win.splashDone && session.ready
            sourceComponent: session.signedIn ? appShell : authScreen
            opacity: status === Loader.Ready ? 1 : 0
            Behavior on opacity { NumberAnimation { duration: 420; easing.type: Easing.OutCubic } }
        }

        Splash {
            id: splash
            anchors.fill: parent
            leaving: win.splashDone && session.ready
            onFinished: win.splashDone = true
        }
    }

    Component { id: authScreen; AuthScreen {} }
    Component { id: appShell; AppShell {} }

    Shortcut {
        sequence: "Ctrl+Q"
        context: Qt.ApplicationShortcut
        onActivated: Qt.quit()
    }
}
