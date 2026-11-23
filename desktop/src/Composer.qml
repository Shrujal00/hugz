import QtQuick
import QtQuick.Controls.Basic
import "Palette.js" as P

Rectangle {
    id: root

    property alias text: area.text
    property alias area: area
    property string placeholder: qsTr("Message…")
    property bool busy: false
    property var keyFilter: null
    signal send(string text)
    signal stop()

    height: Math.min(200, area.implicitHeight + 16)
    radius: 26
    color: P.surface2
    border.color: area.activeFocus ? "#4a4a55" : P.line
    Behavior on border.color { ColorAnimation { duration: 150 } }

    ScrollView {
        anchors.left: parent.left
        anchors.right: sendButton.left
        anchors.leftMargin: 10
        anchors.rightMargin: 6
        anchors.verticalCenter: parent.verticalCenter
        height: Math.min(184, area.implicitHeight)
        TextArea {
            id: area
            placeholderText: root.placeholder
            placeholderTextColor: P.faint
            color: P.fg
            font.family: P.body
            font.pixelSize: 15
            wrapMode: TextEdit.Wrap
            selectByMouse: true
            selectionColor: Qt.rgba(1, 1, 1, 0.25)
            background: null
            topPadding: 10
            bottomPadding: 10
            Keys.onPressed: event => {
                if (root.keyFilter && root.keyFilter(event)) {
                    event.accepted = true
                    return
                }
                if ((event.key === Qt.Key_Return || event.key === Qt.Key_Enter) && !(event.modifiers & Qt.ShiftModifier)) {
                    event.accepted = true
                    if (!root.busy && area.text.trim().length) root.send(area.text.trim())
                }
            }
        }
    }

    AbstractButton {
        id: sendButton
        anchors.right: parent.right
        anchors.rightMargin: 8
        anchors.bottom: parent.bottom
        anchors.bottomMargin: 8
        width: 40
        height: 40
        hoverEnabled: true
        enabled: root.busy || area.text.trim().length > 0
        onClicked: root.busy ? root.stop() : root.send(area.text.trim())
        ToolTip.visible: hovered
        ToolTip.text: root.busy ? qsTr("Stop") : qsTr("Send (Enter)")
        ToolTip.delay: 700
        background: Rectangle {
            radius: 20
            color: root.busy ? P.surface3 : sendButton.enabled ? (sendButton.hovered ? "#ffffff" : "#f2f2f3") : P.surface3
            Behavior on color { ColorAnimation { duration: 150 } }
        }
        contentItem: Item {
            Icon {
                anchors.centerIn: parent
                name: root.busy ? "stop" : "send"
                size: root.busy ? 16 : 18
                stroke: 2.4
                color: root.busy ? P.fg : sendButton.enabled ? P.ink : P.faint
            }
        }
        scale: down ? 0.9 : 1
        Behavior on scale { NumberAnimation { duration: 120 } }
    }
}
