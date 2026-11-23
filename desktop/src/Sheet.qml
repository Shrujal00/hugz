import QtQuick
import QtQuick.Controls.Basic
import "Palette.js" as P

Popup {
    id: sheet

    property int sheetWidth: 560
    property Item initialFocus: null
    default property alias content: body.data

    parent: Overlay.overlay
    anchors.centerIn: parent
    width: Math.min(sheetWidth, parent ? parent.width - 32 : sheetWidth)
    height: Math.min(body.implicitHeight + 2, parent ? parent.height - 48 : 800)
    modal: true
    focus: true
    padding: 0
    closePolicy: Popup.CloseOnEscape | Popup.CloseOnPressOutside
    onOpened: (initialFocus || contentItem).forceActiveFocus()

    Overlay.modal: Rectangle {
        color: Qt.rgba(0, 0, 0, 0.7)
        Behavior on opacity { NumberAnimation { duration: 180 } }
    }

    enter: Transition {
        ParallelAnimation {
            NumberAnimation { property: "opacity"; from: 0; to: 1; duration: 200 }
            NumberAnimation { property: "y"; from: sheet.y + 40; duration: 420; easing.type: Easing.OutExpo }
            NumberAnimation { property: "scale"; from: 0.98; to: 1; duration: 420; easing.type: Easing.OutExpo }
        }
    }
    exit: Transition {
        ParallelAnimation {
            NumberAnimation { property: "opacity"; to: 0; duration: 160 }
            NumberAnimation { property: "scale"; to: 0.98; duration: 160 }
        }
    }

    background: Rectangle {
        color: P.surface
        radius: 30
        border.color: P.line
        border.width: 1
    }

    contentItem: Flickable {
        clip: true
        contentHeight: body.implicitHeight
        boundsBehavior: Flickable.StopAtBounds
        Column {
            id: body
            width: parent.width
        }
    }
}
