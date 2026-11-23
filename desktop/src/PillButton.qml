import QtQuick
import QtQuick.Controls.Basic
import "Palette.js" as P

Button {
    id: control

    property string tone: "solid"
    property bool loading: false

    implicitHeight: 48
    leftPadding: 22
    rightPadding: 22
    font.family: P.body
    font.pixelSize: 15
    font.weight: Font.DemiBold
    hoverEnabled: true
    focusPolicy: Qt.StrongFocus

    contentItem: Item {
        implicitWidth: contentRow.implicitWidth
        implicitHeight: contentRow.implicitHeight
    Row {
        id: contentRow
        anchors.centerIn: parent
        spacing: 9
        Item {
            width: control.loading ? 16 : 0
            height: 16
            anchors.verticalCenter: parent.verticalCenter
            visible: control.loading
            Rectangle {
                anchors.fill: parent
                radius: 8
                color: "transparent"
                border.width: 2
                border.color: label.color
                opacity: 0.9
                RotationAnimator on rotation { running: control.loading; from: 0; to: 360; duration: 700; loops: Animation.Infinite }
                Rectangle { width: 6; height: 6; color: control.background.color; x: 10; y: 0 }
            }
        }
        Text {
            id: label
            text: control.text
            font: control.font
            color: control.tone === "solid" ? P.ink : control.tone === "danger" ? P.coral : P.fg
            anchors.verticalCenter: parent.verticalCenter
        }
    }
    }

    background: Rectangle {
        radius: height / 2
        color: control.tone === "solid" ? (control.hovered ? "#ffffff" : "#f2f2f3")
             : control.tone === "ghost" ? (control.hovered ? P.surface3 : "transparent")
             : control.tone === "danger" ? (control.hovered ? "#2a1514" : "transparent")
             : (control.hovered ? "#2a2a30" : P.surface3)
        opacity: control.enabled ? 1 : 0.5
        border.width: control.visualFocus ? 2 : 0
        border.color: Qt.rgba(1, 1, 1, 0.4)
        Behavior on color { ColorAnimation { duration: 150 } }
    }

    scale: down ? 0.97 : 1
    Behavior on scale { NumberAnimation { duration: 120 } }
}
