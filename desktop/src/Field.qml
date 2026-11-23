import QtQuick
import QtQuick.Controls.Basic
import "Palette.js" as P

TextField {
    id: control

    implicitHeight: 50
    leftPadding: 20
    rightPadding: 20
    font.family: P.body
    font.pixelSize: 15
    color: P.fg
    placeholderTextColor: P.faint
    selectionColor: Qt.rgba(1, 1, 1, 0.25)
    selectedTextColor: P.fg

    background: Rectangle {
        radius: height / 2
        color: Qt.rgba(0, 0, 0, 0.4)
        border.width: 1.5
        border.color: control.activeFocus ? Qt.rgba(0.96, 0.96, 0.97, 0.7) : P.line
        Behavior on border.color { ColorAnimation { duration: 150 } }
        Rectangle {
            anchors.fill: parent
            anchors.margins: -4
            radius: height / 2
            color: "transparent"
            border.width: 4
            border.color: Qt.rgba(1, 1, 1, 0.06)
            visible: control.activeFocus
        }
    }
}
