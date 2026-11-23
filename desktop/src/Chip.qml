import QtQuick
import "Palette.js" as P

Rectangle {
    id: chip
    property string text
    property bool on: false
    signal tapped()

    width: label.implicitWidth + 32
    height: 40
    radius: 20
    color: on ? "#f2f2f3" : hov.hovered ? P.surface2 : Qt.alpha(P.surface, 0.7)
    border.color: on ? "transparent" : P.line
    scale: tap.pressed ? 0.96 : 1
    Behavior on color { ColorAnimation { duration: 180 } }
    Behavior on scale { NumberAnimation { duration: 120 } }

    Text {
        id: label
        anchors.centerIn: parent
        text: chip.text
        color: chip.on ? P.ink : Qt.alpha(P.fg, 0.85)
        font.family: P.body
        font.pixelSize: 14
        font.weight: chip.on ? Font.DemiBold : Font.Normal
    }
    HoverHandler { id: hov; cursorShape: Qt.PointingHandCursor }
    TapHandler { id: tap; onTapped: chip.tapped() }
}
