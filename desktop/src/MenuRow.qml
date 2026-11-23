import QtQuick
import QtQuick.Controls.Basic
import "Palette.js" as P

AbstractButton {
    id: row

    property string iconName
    property string hint: ""
    property color tint: P.fg

    width: parent ? parent.width : 240
    implicitHeight: 42
    hoverEnabled: true

    background: Rectangle {
        radius: 12
        color: row.down ? P.surface3 : row.hovered || row.visualFocus ? Qt.alpha(P.surface3, 0.8) : "transparent"
        Behavior on color { ColorAnimation { duration: 100 } }
    }
    contentItem: Item {
        Icon { x: 12; anchors.verticalCenter: parent.verticalCenter; name: row.iconName; size: 18; color: row.tint === P.fg ? (row.hovered ? P.fg : P.muted) : row.tint }
        Text { x: 42; anchors.verticalCenter: parent.verticalCenter; text: row.text; color: row.tint; font.family: P.body; font.pixelSize: 14; font.weight: Font.Medium }
        Text { anchors.right: parent.right; anchors.rightMargin: 12; anchors.verticalCenter: parent.verticalCenter; text: row.hint; color: P.faint; font.family: P.mono; font.pixelSize: 11; visible: row.hint.length > 0 }
    }
}
