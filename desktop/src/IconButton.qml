import QtQuick
import QtQuick.Controls.Basic
import "Palette.js" as P

AbstractButton {
    id: control

    property string iconName: "plus"
    property color iconColor: P.muted
    property color hoverColor: P.fg
    property real iconSize: 18
    property string tip: ""

    implicitWidth: 36
    implicitHeight: 36
    hoverEnabled: true
    focusPolicy: Qt.TabFocus

    ToolTip.visible: tip.length > 0 && hovered
    ToolTip.text: tip
    ToolTip.delay: 600

    contentItem: Item {
        Icon {
            anchors.centerIn: parent
            name: control.iconName
            size: control.iconSize
            color: control.hovered || control.checked ? control.hoverColor : control.iconColor
            Behavior on color { ColorAnimation { duration: 120 } }
        }
    }
    background: Rectangle {
        radius: height / 2
        color: control.down ? P.surface3 : control.hovered || control.checked ? P.surface2 : "transparent"
        border.width: control.visualFocus ? 2 : 0
        border.color: Qt.rgba(1, 1, 1, 0.4)
        Behavior on color { ColorAnimation { duration: 120 } }
    }
    scale: down ? 0.92 : 1
    Behavior on scale { NumberAnimation { duration: 120 } }
}
