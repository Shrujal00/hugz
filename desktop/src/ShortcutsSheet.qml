import QtQuick
import QtQuick.Controls.Basic
import "Palette.js" as P

Sheet {
    id: sheet
    sheetWidth: 460

    readonly property var shortcuts: [
        ["Ctrl N", qsTr("New Hugz")],
        ["Ctrl G", qsTr("New group")],
        ["Ctrl ,", qsTr("Models")],
        ["Enter", qsTr("Send")],
        ["Shift Enter", qsTr("New line")],
        ["@", qsTr("Tag a Hugz in a group")],
        ["Esc", qsTr("Close a sheet")],
        ["?", qsTr("Show shortcuts")],
        ["Ctrl Q", qsTr("Quit")]
    ]

    Column {
        x: 28
        width: parent.width - 56
        topPadding: 26
        bottomPadding: 24
        spacing: 4

        Item {
            width: parent.width; height: 50
            Row {
                spacing: 10
                anchors.verticalCenter: parent.verticalCenter
                Icon { name: "keyboard"; size: 22; color: P.muted; anchors.verticalCenter: parent.verticalCenter }
                Text { text: qsTr("Keyboard shortcuts"); color: P.fg; font.family: P.display; font.pixelSize: 24; font.weight: Font.ExtraBold }
            }
            CloseButton { anchors.right: parent.right; anchors.rightMargin: -10; anchors.verticalCenter: parent.verticalCenter; onClicked: sheet.close() }
        }
        Item { width: 1; height: 6 }
        Repeater {
            model: sheet.shortcuts
            Item {
                width: parent.width; height: 40
                Text { anchors.verticalCenter: parent.verticalCenter; text: modelData[1]; color: P.fg; font.family: P.body; font.pixelSize: 14 }
                Row {
                    anchors.right: parent.right
                    anchors.verticalCenter: parent.verticalCenter
                    spacing: 4
                    Repeater {
                        model: modelData[0].split(" ")
                        Rectangle {
                            height: 26; width: Math.max(26, keyText.implicitWidth + 14); radius: 7
                            color: P.surface3; border.color: P.line
                            Text { id: keyText; anchors.centerIn: parent; text: modelData; color: P.muted; font.family: P.mono; font.pixelSize: 12 }
                        }
                    }
                }
                Rectangle { anchors.bottom: parent.bottom; width: parent.width; height: 1; color: Qt.alpha(P.line, 0.6); visible: index < sheet.shortcuts.length - 1 }
            }
        }
    }
}
