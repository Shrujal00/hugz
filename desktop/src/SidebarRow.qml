import QtQuick
import "Palette.js" as P

Rectangle {
    id: row

    property bool active: false
    property string title
    property string subtitle
    default property alias icon: iconSlot.data
    signal clicked()

    width: parent ? parent.width : 256
    height: 52
    radius: 12
    color: active ? P.surface2 : hover.hovered ? P.surface : "transparent"
    Behavior on color { ColorAnimation { duration: 120 } }

    HoverHandler { id: hover; cursorShape: Qt.PointingHandCursor }
    TapHandler { onTapped: row.clicked() }

    Item {
        id: iconSlot
        x: 12
        width: 34; height: 34
        anchors.verticalCenter: parent.verticalCenter
    }
    Column {
        x: 58
        width: parent.width - 70
        anchors.verticalCenter: parent.verticalCenter
        spacing: 1
        Text { text: row.title; color: P.fg; font.family: P.body; font.pixelSize: 14; font.weight: Font.DemiBold; elide: Text.ElideRight; width: parent.width }
        Text { text: row.subtitle; color: P.muted; font.family: P.body; font.pixelSize: 12; elide: Text.ElideRight; width: parent.width; visible: text.length > 0 }
    }
}
