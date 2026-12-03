import QtQuick
import QtQuick.Controls.Basic
import QtQuick.Dialogs
import "Palette.js" as P

Sheet {
    id: sheet
    sheetWidth: 520

    property string error: ""

    FolderDialog {
        id: picker
        title: qsTr("Share a folder with your Hugz")
        onAccepted: sheet.error = files.addFolder(picker.selectedFolder.toString())
    }

    Column {
        x: 28
        width: parent.width - 56
        topPadding: 26
        bottomPadding: 24
        spacing: 12

        Item {
            width: parent.width; height: 50
            Row {
                spacing: 10
                anchors.verticalCenter: parent.verticalCenter
                Icon { name: "folder"; size: 22; color: P.muted; anchors.verticalCenter: parent.verticalCenter }
                Text { text: qsTr("Your folders"); color: P.fg; font.family: P.display; font.pixelSize: 24; font.weight: Font.ExtraBold }
            }
            CloseButton { anchors.right: parent.right; anchors.rightMargin: -10; anchors.verticalCenter: parent.verticalCenter; onClicked: sheet.close() }
        }

        Text {
            width: parent.width
            wrapMode: Text.WordWrap
            text: qsTr("Your Hugz can only see the folders listed here. Reading just happens. Saving, renaming or moving something to the trash asks you first, unless you trust that folder.")
            color: P.muted; font.family: P.body; font.pixelSize: 14; lineHeight: 1.3
        }

        Repeater {
            model: files.folders
            Rectangle {
                id: folderRow
                readonly property bool trusted: files.trusted.indexOf(modelData) >= 0
                width: parent.width
                height: 74
                radius: 18
                color: P.surface2
                border.color: P.line
                Icon { x: 16; name: "folder"; size: 20; color: P.mint; anchors.verticalCenter: parent.verticalCenter }
                Column {
                    x: 48
                    width: parent.width - 48 - 150
                    anchors.verticalCenter: parent.verticalCenter
                    spacing: 3
                    Text { width: parent.width; text: files.pretty(modelData); elide: Text.ElideMiddle; color: P.fg; font.family: P.body; font.pixelSize: 14.5; font.weight: Font.DemiBold }
                    Text { text: folderRow.trusted ? qsTr("Edits without asking") : qsTr("Asks before every change"); color: folderRow.trusted ? P.sun : P.muted; font.family: P.body; font.pixelSize: 12.5 }
                }
                Row {
                    anchors.right: parent.right
                    anchors.rightMargin: 10
                    anchors.verticalCenter: parent.verticalCenter
                    spacing: 4
                    PillButton {
                        tone: "soft"; implicitHeight: 32; leftPadding: 12; rightPadding: 12; font.pixelSize: 12.5
                        text: folderRow.trusted ? qsTr("Ask first") : qsTr("Trust")
                        onClicked: files.setTrusted(modelData, !folderRow.trusted)
                    }
                    IconButton { iconName: "close"; tip: qsTr("Stop sharing this folder"); hoverColor: P.coral; onClicked: files.removeFolder(modelData) }
                }
            }
        }

        Text {
            visible: files.folders.length === 0
            text: qsTr("No folders shared. Your Hugz can't see any of your files.")
            color: P.muted; font.family: P.body; font.pixelSize: 14
        }

        Text { visible: sheet.error.length > 0; text: sheet.error; color: P.coral; font.family: P.body; font.pixelSize: 13 }

        PillButton {
            text: qsTr("+  Add a folder")
            implicitHeight: 42
            onClicked: { sheet.error = ""; picker.open() }
        }
    }
}
